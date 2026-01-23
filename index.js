const express = require("express");
const cron = require("node-cron");
const { DateTime } = require("luxon");

const config = require("./config");
const { getAdvice } = require("./lib/openai");

const { createTrading212Client } = require("./lib/trading212");
const { createCsvStore } = require("./lib/csvStore");
const { createTelegram } = require("./lib/telegram");
const { startOfPeriod, findBaselineSnapshot, getCurrentSnapshot } = require("./lib/periods");
const { composePerformanceMessageHTML } = require("./lib/report");

async function main() {
  const app = express();
  app.get("/", (req, res) => res.status(200).send("OK"));

  app.listen(config.server.port, () => {
    console.log(`Server running on http://localhost:${config.server.port}`);
  });

  const tz = config.timezone;

  const trading = createTrading212Client(config.trading212);
  const csvStore = createCsvStore({ baseDir: config.storage.baseDir });

  const { bot } = createTelegram({ botToken: config.telegram.botToken });

  async function takeSnapshot(phase) {
    const now = DateTime.now().setZone(tz);
    console.log(`[${now.toISO()}] snapshot ${phase}...`);

    const positions = await trading.fetchPositions();
    csvStore.appendSnapshot({ dt: now, phase, positions });

    console.log(`[${now.toISO()}] snapshot ${phase} saved (${positions.length} positions)`);
    return positions;
  }

  async function buildReport(period) {
    const now = DateTime.now().setZone(tz);

    const current = await getCurrentSnapshot({
      csvStore,
      dtNow: now,
      fetchPositions: trading.fetchPositions,
    });

    const periodStart = startOfPeriod(now, period);
    const baseline = findBaselineSnapshot({
      csvStore,
      periodStart,
      today: now,
    });

    const titleMap = { daily: "Today", weekly: "Week", monthly: "Month", year: "Year" };
    const title = titleMap[period] || period;

    return composePerformanceMessageHTML({
      title,
      baselineSnap: baseline?.snap ?? null,
      currentSnap: current.snap,
    });
  }

  // ---- Cron jobs ----
  cron.schedule(
    config.cron.startSnapshot,
    async () => {
      try {
        await takeSnapshot("start");
      } catch (e) {
        console.error("start snapshot cron error:", e?.message || e);
      }
    },
    { timezone: tz },
  );

  cron.schedule(
    config.cron.endSnapshot,
    async () => {
      try {
        await takeSnapshot("end");

        // Send daily report at end time
        const msg = await buildReport("daily");
        await bot.sendMessage(config.telegram.chatId, msg, { parse_mode: config.telegram.parseMode });
      } catch (e) {
        console.error("end snapshot/report cron error:", e?.message || e);
      }
    },
    { timezone: tz },
  );

  // ---- Telegram commands ----
  bot.on("message", async (msg) => {
    try {
      const userId = msg?.from?.id;
      const chatId = msg?.chat?.id;
      const text = String(msg?.text || "")
        .trim()
        .toLowerCase()
        .slice(1); // remove leading '/'

      if (!chatId) return;

      // auth gate
      if (userId !== config.telegram.allowedUserId) {
        return; // silently ignore
      }

      if (text === "snapshotstart") {
        await takeSnapshot("start");
        await bot.sendMessage(chatId, "Start-of-day snapshot taken.", { parse_mode: config.telegram.parseMode });
        return;
      }

      if (text === "snapshotend") {
        await takeSnapshot("end");
        await bot.sendMessage(chatId, "End-of-day snapshot taken.", { parse_mode: config.telegram.parseMode });
        return;
      }

      if (text.startsWith("gpt " || text === "gpt")) {
        const currentPositions = await trading.fetchPositions();
        const gptCommand = text.replace("gpt ", "") || '';
        const portfolioValue = currentPositions.reduce((acc, c) => {
          const value = Number(p?.walletImpact?.currentValue || 0);
          return acc + value;
        }, 0)
        const tickers = currentPositions.map((p) => {
          const name = p.instrument?.name || "";
          const ticker = p.instrument?.ticker || "";
          const value = Number(p?.walletImpact?.currentValue || 0);
          const part = portfolioValue && value ? ((value / portfolioValue * 100).toFixed()) : 0;
          let tickerLabel = [
            `Ticker: ${ticker}`,
            `ISIN: ${p.instrument?.isin || ""}`,
            part && `Portfolio share: ${part}%`,
          ]
          return `${name} (${tickerLabel.join('; ')})`;
        });
        const advice = await getAdvice(tickers, gptCommand);
        if (advice) {
          await bot.sendMessage(chatId, `<b>GPT:</b>\n\n${advice}`, { parse_mode: config.telegram.parseMode });
        }
        return;
      }

      const map = {
        today: "daily",
        day: "daily",
        week: "weekly",
        month: "monthly",
        year: "year",
      };

      const period = map[text];
      if (!period) return;

      const msgText = await buildReport(period);
      await bot.sendMessage(chatId, msgText, { parse_mode: config.telegram.parseMode });
    } catch (e) {
      console.error("telegram handler error:", e?.message || e);
    }
  });

  console.log("Bot + cron initialized.");
}

main().catch((e) => {
  console.error("Fatal:", e?.message || e);
  process.exit(1);
});
