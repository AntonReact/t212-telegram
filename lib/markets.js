const { DateTime } = require("luxon");
const marketRepo = require("./repos/marketRepo");
const userRepo = require("./repos/userRepo");
const log = require("./logger");

const REFRESH_AFTER_HOURS = 24;

class MarketsService {
  constructor({ trading212 }) {
    this.trading212 = trading212;
    this.refreshing = null;
  }

  async ensureFresh() {
    if (this.refreshing) return this.refreshing;
    const oldest = await marketRepo.oldestRefresh();
    const stale =
      !oldest ||
      DateTime.utc().diff(DateTime.fromJSDate(oldest), "hours").hours >=
        REFRESH_AFTER_HOURS;
    if (!stale) return;

    this.refreshing = this.refresh().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  async refresh() {
    const user = (await userRepo.listAll()).find((u) => u.tokenEnc);
    if (!user) {
      log.warn("markets", "no user with token available; skipping refresh");
      return;
    }
    const token = userRepo.decryptToken(user);

    try {
      const exchanges = await this.trading212.fetchExchanges(token);
      let scheduleCount = 0;
      for (const ex of exchanges) {
        for (const sched of ex.workingSchedules || []) {
          await marketRepo.upsertSchedule(sched.id, ex.name, sched.timeEvents || []);
          scheduleCount += 1;
        }
      }
      log.info("markets", `refreshed ${scheduleCount} schedules from ${exchanges.length} exchanges`);
    } catch (e) {
      log.error("markets", "fetchExchanges failed", { message: e.message });
      throw e;
    }

    try {
      const instruments = await this.trading212.fetchInstruments(token);
      const rows = [];
      for (const ins of instruments) {
        if (!ins?.ticker) continue;
        rows.push({
          ticker: ins.ticker,
          workingScheduleId: ins.workingScheduleId ?? null,
        });
      }
      await marketRepo.bulkUpsertInstruments(rows);
      log.info("markets", `refreshed ${rows.length} instruments`);
    } catch (e) {
      log.error("markets", "fetchInstruments failed", { message: e.message });
      throw e;
    }
  }

  // Returns the latest UTC CLOSE among the user's markets today.
  // Markets that don't trade today (weekend, holiday, unknown ticker) are
  // treated as "already closed" and don't contribute to the max.
  // Returns null if no market traded today (full closed day) — caller should
  // skip notification.
  async closeByForTickers(tickers) {
    if (!tickers?.length) return null;
    const map = await marketRepo.getSchedulesForTickers(tickers);
    const todayKey = DateTime.utc().toISODate();

    let latestClose = null;
    let anyClosedToday = false;
    for (const ticker of tickers) {
      const entry = map.get(ticker);
      if (!entry || !Array.isArray(entry.events)) continue;

      const closeToday = entry.events
        .filter((ev) => ev?.type === "CLOSE")
        .map((ev) => DateTime.fromISO(ev.date, { zone: "utc" }))
        .filter((dt) => dt.isValid && dt.toISODate() === todayKey)
        .sort((a, b) => a.toMillis() - b.toMillis())
        .pop();

      if (!closeToday) continue;
      anyClosedToday = true;
      if (!latestClose || closeToday > latestClose) latestClose = closeToday;
    }

    return anyClosedToday ? latestClose : null;
  }

  // True if at least one of the supplied tickers had any market session today.
  // Fails open: when the cache has no data for any ticker, returns true to
  // avoid silencing the bot during a cold cache.
  async hadSessionToday(tickers) {
    if (!tickers?.length) return false;
    const map = await marketRepo.getSchedulesForTickers(tickers);
    if (!map.size) return true;

    const todayKey = DateTime.utc().toISODate();
    let knownCount = 0;
    for (const ticker of tickers) {
      const entry = map.get(ticker);
      if (!entry || !Array.isArray(entry.events) || !entry.events.length) continue;
      knownCount += 1;
      const hasToday = entry.events.some((ev) => {
        const dt = DateTime.fromISO(ev?.date, { zone: "utc" });
        return dt.isValid && dt.toISODate() === todayKey;
      });
      if (hasToday) return true;
    }
    return knownCount === 0;
  }
}

module.exports = { MarketsService };
