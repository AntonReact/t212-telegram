const { DateTime } = require("luxon");
const positionRepo = require("../repos/positionRepo");
const marketRepo = require("../repos/marketRepo");
const tzHelpers = require("../timezone");

const OPEN_TYPES = new Set(["OPEN", "BREAK_END"]);

function evaluateSchedule(events, nowUtc) {
  if (!Array.isArray(events) || !events.length) return { known: false };
  const dated = events
    .map((ev) => ({ type: ev?.type, dt: DateTime.fromISO(ev?.date, { zone: "utc" }) }))
    .filter((ev) => ev.dt.isValid)
    .sort((a, b) => a.dt.toMillis() - b.dt.toMillis());

  let last = null;
  let next = null;
  for (const ev of dated) {
    if (ev.dt.toMillis() <= nowUtc.toMillis()) last = ev;
    else {
      next = ev;
      break;
    }
  }
  const isOpen = !!last && OPEN_TYPES.has(last.type);
  return { known: true, isOpen, last, next };
}

function formatEvent(ev, userTz) {
  if (!ev) return null;
  const localStr = ev.dt.setZone(userTz).toFormat("HH:mm");
  const today = tzHelpers.userNow(userTz).startOf("day");
  const sameDay = ev.dt.setZone(userTz).startOf("day").equals(today);
  return sameDay ? localStr : `${ev.dt.setZone(userTz).toFormat("dd LLL")} ${localStr}`;
}

module.exports = {
  command: "markets",
  requiresUser: true,
  async handle({ chatId, user, telegram }) {
    const latest = await positionRepo.latestSnapshot(user.id);
    const positions = latest?.rows || [];
    if (!positions.length) {
      await telegram.sendMessage(
        chatId,
        "No positions yet. Run /now or wait for the next scheduled fetch.",
      );
      return;
    }

    const nameByTicker = new Map();
    for (const p of positions) {
      if (!nameByTicker.has(p.ticker)) nameByTicker.set(p.ticker, p.name || p.ticker);
    }
    const tickers = [...nameByTicker.keys()];
    const map = await marketRepo.getSchedulesForTickers(tickers);
    const nowUtc = DateTime.utc();

    const groups = new Map();
    for (const ticker of tickers) {
      const entry = map.get(ticker);
      const key = entry?.scheduleId ?? `__unknown__${ticker}`;
      const g = groups.get(key) || {
        name: entry?.exchangeName || (entry?.scheduleId ? `Schedule ${entry.scheduleId}` : "Unknown"),
        events: entry?.events,
        instruments: [],
      };
      g.instruments.push(nameByTicker.get(ticker));
      groups.set(key, g);
    }

    const lines = ["<b>📊 Your markets</b>", ""];
    const sorted = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
    for (const g of sorted) {
      const status = evaluateSchedule(g.events, nowUtc);
      if (!status.known) {
        lines.push(`❓ <b>${g.name}</b> — schedule unknown (cache may be stale)`);
      } else if (status.isOpen) {
        const nextStr = formatEvent(status.next, user.timezone);
        const tail = nextStr ? `closes ${nextStr}` : "closes (no data)";
        lines.push(`🟢 <b>${g.name}</b> — open, ${tail}`);
      } else {
        const nextStr = formatEvent(status.next, user.timezone);
        const tail = nextStr ? `next open ${nextStr}` : "next open unknown";
        lines.push(`🔴 <b>${g.name}</b> — closed, ${tail}`);
      }
      lines.push(`   <i>${g.instruments.join(", ")}</i>`);
      lines.push("");
    }
    lines.push(`<i>Times shown in your timezone: ${user.timezone}.</i>`);

    await telegram.sendMessage(chatId, lines.join("\n"));
  },
};
