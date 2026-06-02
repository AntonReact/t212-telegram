const { DateTime } = require("luxon");
const cron = require("node-cron");
const userRepo = require("./repos/userRepo");
const positionRepo = require("./repos/positionRepo");
const auditRepo = require("./repos/auditRepo");
const periods = require("./periods");
const tzHelpers = require("./timezone");
const log = require("./logger");

function timeMatches(hhmmStr, now) {
  if (!hhmmStr) return false;
  const [hh, mm] = String(hhmmStr).split(":").map(Number);
  return now.hour === hh && now.minute === mm;
}

class Scheduler {
  constructor({ portfolio, telegram, markets, schedule, jitterMaxSec = 30 }) {
    this.portfolio = portfolio;
    this.telegram = telegram;
    this.markets = markets;
    this.schedule = {
      frequencyMinutes: Math.max(1, Number(schedule?.frequencyMinutes) || 60),
      startMin: periods.hhmmToMinutes(periods.parseHHMM(schedule?.start) || "00:00"),
      endMin: periods.hhmmToMinutes(periods.parseHHMM(schedule?.end) || "21:00"),
    };
    this.jitterMaxSec = jitterMaxSec;
    this.tasks = [];
    this.busy = new Set();
  }

  start() {
    if (this.tasks.length) return;
    // Every minute, UTC.
    const task = cron.schedule(
      "* * * * *",
      () => this.tick().catch((e) => log.error("sched", "tick threw", { message: e.message })),
      { timezone: "UTC" },
    );
    this.tasks.push(task);

    // Daily refresh of the market metadata cache (03:30 UTC).
    if (this.markets) {
      const refreshTask = cron.schedule(
        "30 3 * * *",
        () =>
          this.markets
            .ensureFresh()
            .catch((e) => log.error("sched", "markets refresh failed", { message: e.message })),
        { timezone: "UTC" },
      );
      this.tasks.push(refreshTask);
    }
  }

  stop() {
    for (const t of this.tasks) {
      try { t.stop(); } catch (_) {}
    }
    this.tasks = [];
  }

  isFetchTick(now) {
    const m = now.hour * 60 + now.minute;
    if (m < this.schedule.startMin || m > this.schedule.endMin) return false;
    const offset = m - this.schedule.startMin;
    return offset % this.schedule.frequencyMinutes === 0;
  }

  async tick() {
    const now = periods.nowUtc().startOf("minute");
    let users;
    try {
      users = await userRepo.listAll();
    } catch (e) {
      log.error("sched", "listAll failed", { message: e.message });
      return;
    }

    const fetchTick = this.isFetchTick(now);
    const minSinceLastFetch = this.schedule.frequencyMinutes - 1;

    for (const user of users) {
      if (this.busy.has(user.id)) continue;

      const shouldFetch =
        user.fetchEnabled &&
        fetchTick &&
        (!user.lastFetchAt ||
          now.toMillis() - DateTime.fromJSDate(user.lastFetchAt).toMillis() >=
            minSinceLastFetch * 60_000);

      const shouldNotify = await this.shouldNotify(user, now);

      if (!shouldFetch && !shouldNotify) continue;

      this.busy.add(user.id);
      const jitter = Math.floor(Math.random() * this.jitterMaxSec * 1000);
      setTimeout(() => {
        this.run(user.id, shouldFetch, shouldNotify).finally(() => {
          this.busy.delete(user.id);
        });
      }, jitter);
    }
  }

  async shouldNotify(user, nowUtc) {
    if (user.notifyMode === "stopped") return false;
    if (tzHelpers.sameLocalDay(user.lastNotifyAt, user.timezone)) return false;

    const userLocalNow = tzHelpers.userNow(user.timezone);
    if (!periods.shouldNotifyToday(user.notifyMode, userLocalNow)) return false;

    // Daily mode: skip on days when all the user's markets are closed
    // (weekend, holiday). Weekly/monthly are recap messages and fire regardless.
    if (user.notifyMode === "daily") {
      if (!(await this.userHasActiveMarketToday(user))) return false;
    }

    if (user.notifyTime) {
      return timeMatches(user.notifyTime, userLocalNow);
    }

    // notify_time IS NULL → auto: after all the user's markets have closed today.
    return this.shouldAutoNotify(user, nowUtc);
  }

  async userHasActiveMarketToday(user) {
    if (!this.markets) return true;
    try {
      const latest = await positionRepo.latestSnapshot(user.id);
      const tickers = latest?.rows?.map((r) => r.ticker) || [];
      if (!tickers.length) return false;
      return await this.markets.hadSessionToday(tickers);
    } catch (e) {
      log.error("sched", "market activity check failed", {
        userId: user.id,
        message: e.message,
      });
      return true;
    }
  }

  async shouldAutoNotify(user, nowUtc) {
    if (!this.markets) return false;
    try {
      const latest = await positionRepo.latestSnapshot(user.id);
      const tickers = latest?.rows?.map((r) => r.ticker) || [];
      if (!tickers.length) return false;

      const closeBy = await this.markets.closeByForTickers(tickers);
      if (!closeBy) return false;

      return nowUtc.toMillis() >= closeBy.toMillis();
    } catch (e) {
      log.error("sched", "shouldAutoNotify failed", {
        userId: user.id,
        message: e.message,
      });
      return false;
    }
  }

  async run(userId, doFetch, doNotify) {
    let user = await userRepo.findById(userId);
    if (!user) return;

    if (doFetch) {
      try {
        await this.portfolio.fetchAndPersist(user);
        user = await userRepo.findById(userId);
        await auditRepo.log(userId, "fetch_ok");
      } catch (e) {
        log.error("sched", "fetch failed", {
          userId,
          status: e?.response?.status,
          message: e.message,
        });
        await auditRepo.log(userId, "fetch_failed", {
          status: e?.response?.status,
          message: e.message,
        });
        if (e?.response?.status === 401 || e?.response?.status === 403) {
          await this.telegram
            .sendPlain(
              user.chatId,
              "⚠ Your Trading 212 keys were rejected. Please /register again with a fresh API key + secret.",
            )
            .catch(() => {});
        }
      }
    }

    if (doNotify) {
      try {
        const msg = await this.portfolio.buildScheduledReport(user);
        if (msg) {
          await this.telegram.sendMessage(user.chatId, msg);
          await userRepo.markNotified(userId, new Date());
          await auditRepo.log(userId, "notify_ok", {
            mode: user.notifyMode,
            auto: user.notifyTime === null,
          });
        }
      } catch (e) {
        log.error("sched", "notify failed", { userId, message: e.message });
        await auditRepo.log(userId, "notify_failed", { message: e.message });
      }
    }
  }
}

module.exports = { Scheduler };
