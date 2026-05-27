const { DateTime } = require("luxon");
const userRepo = require("./repos/userRepo");
const auditRepo = require("./repos/auditRepo");
const periods = require("./periods");
const log = require("./logger");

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

function nowMinutes(now) {
  return now.hour * 60 + now.minute;
}

class Scheduler {
  constructor({ portfolio, telegram, schedule, jitterMaxSec = 30 }) {
    this.portfolio = portfolio;
    this.telegram = telegram;
    this.schedule = {
      frequencyMinutes: Math.max(1, Number(schedule?.frequencyMinutes) || 60),
      startMin: periods.hhmmToMinutes(periods.parseHHMM(schedule?.start) || "00:00"),
      endMin: periods.hhmmToMinutes(periods.parseHHMM(schedule?.end) || "21:00"),
    };
    this.jitterMaxSec = jitterMaxSec;
    this.timer = null;
    this.busy = new Set();
  }

  isFetchTick(now) {
    const m = nowMinutes(now);
    if (m < this.schedule.startMin || m > this.schedule.endMin) return false;
    const offset = m - this.schedule.startMin;
    return offset % this.schedule.frequencyMinutes === 0;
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
          await auditRepo.log(userId, "notify_ok", { mode: user.notifyMode });
        }
      } catch (e) {
        log.error("sched", "notify failed", { userId, message: e.message });
        await auditRepo.log(userId, "notify_failed", { message: e.message });
      }
    }
  }
}

module.exports = { Scheduler };
