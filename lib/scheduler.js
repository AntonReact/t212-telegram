const { DateTime } = require("luxon");
const userRepo = require("./repos/userRepo");
const auditRepo = require("./repos/auditRepo");
const periods = require("./periods");

const TICK_MS = 60_000;

function timeMatches(hhmmStr, now) {
  if (!hhmmStr) return false;
  const [hh, mm] = String(hhmmStr).split(":").map(Number);
  return now.hour === hh && now.minute === mm;
}

function isSameDayUtc(a, b) {
  if (!a || !b) return false;
  const da = DateTime.fromJSDate(a, { zone: "utc" });
  const db = DateTime.fromJSDate(b, { zone: "utc" });
  return da.year === db.year && da.month === db.month && da.day === db.day;
}

class Scheduler {
  constructor({ portfolio, telegram, jitterMaxSec = 30 }) {
    this.portfolio = portfolio;
    this.telegram = telegram;
    this.jitterMaxSec = jitterMaxSec;
    this.timer = null;
    this.busy = new Set();
  }

  start() {
    if (this.timer) return;
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async tick() {
    const now = periods.nowUtc().startOf("minute");
    let users;
    try {
      users = await userRepo.listAll();
    } catch (e) {
      console.error("[sched] listAll failed:", e.message);
      return;
    }

    for (const user of users) {
      if (this.busy.has(user.id)) continue;
      const shouldFetch =
        user.fetchEnabled &&
        timeMatches(user.fetchTime, now) &&
        !isSameDayUtc(user.lastFetchAt, now.toJSDate());
      const shouldNotify =
        timeMatches(user.notifyTime, now) &&
        periods.shouldNotifyToday(user.notifyMode, now) &&
        !isSameDayUtc(user.lastNotifyAt, now.toJSDate());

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

  async run(userId, doFetch, doNotify) {
    let user = await userRepo.findById(userId);
    if (!user) return;

    if (doFetch) {
      try {
        await this.portfolio.fetchAndPersist(user);
        user = await userRepo.findById(userId);
        await auditRepo.log(userId, "fetch_ok");
      } catch (e) {
        console.error(`[sched] fetch failed for user ${userId}:`, e.message);
        await auditRepo.log(userId, "fetch_failed", {
          status: e?.response?.status,
          message: e.message,
        });
        if (e?.response?.status === 401 || e?.response?.status === 403) {
          await this.telegram
            .sendPlain(
              user.chatId,
              "⚠ Your Trading 212 token was rejected. Please /register again with a fresh API key.",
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
          await auditRepo.log(userId, "notify_ok", { mode: user.notifyMode });
        }
      } catch (e) {
        console.error(`[sched] notify failed for user ${userId}:`, e.message);
        await auditRepo.log(userId, "notify_failed", { message: e.message });
      }
    }
  }
}

module.exports = { Scheduler };
