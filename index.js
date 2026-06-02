require('dotenv').config()
const path = require("path");
const config = require("./config");
const db = require("./lib/db");
const crypto = require("./lib/crypto");
const { Trading212Client } = require("./lib/trading212");
const { FxService } = require("./lib/fx");
const { MarketsService } = require("./lib/markets");
const { PortfolioService } = require("./lib/portfolio");
const { Scheduler } = require("./lib/scheduler");
const { TelegramService } = require("./lib/telegram");
const { ApiGuideService } = require("./lib/apiGuide");

async function main() {
  crypto.init(config.encryptionKey);
  db.init(config.postgres);
  await db.migrate(path.join(__dirname, "migrations"));

  const trading212 = new Trading212Client(config.trading212);
  const fx = new FxService(config.fx || {});
  const markets = new MarketsService({ trading212 });
  const portfolio = new PortfolioService({ trading212, fx });
  const telegram = new TelegramService(config.telegram);

  const apiGuide = new ApiGuideService({ telegram });
  telegram.attachDeps({ trading212, fx, portfolio, markets, apiGuide });

  const scheduler = new Scheduler({
    portfolio,
    telegram,
    markets,
    schedule: config.fetchSchedule,
  });

  telegram.start();
  scheduler.start();

  console.log("[t212-bot] ready");

  const shutdown = async (sig) => {
    console.log(`[t212-bot] ${sig} received, shutting down`);
    scheduler.stop();
    await telegram.stop();
    await db.close();
    process.exit(0);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((e) => {
  console.error("[t212-bot] fatal:", e?.stack || e?.message || e);
  process.exit(1);
});
