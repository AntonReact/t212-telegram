const { DateTime } = require("luxon");

function nowUtc() {
  return DateTime.utc();
}

function startOfDayUtc(dt = nowUtc()) {
  return dt.startOf("day");
}

function startOfWeekUtc(dt = nowUtc()) {
  const daysBack = dt.weekday - 1;
  return dt.minus({ days: daysBack }).startOf("day");
}

function startOfMonthUtc(dt = nowUtc()) {
  return dt.startOf("month");
}

function endOfWeekUtc(dt = nowUtc()) {
  return startOfWeekUtc(dt).plus({ days: 7 });
}

function endOfMonthUtc(dt = nowUtc()) {
  return startOfMonthUtc(dt).plus({ months: 1 });
}

function isLastDayOfMonthUtc(dt = nowUtc()) {
  return dt.day === dt.daysInMonth;
}

function isSundayUtc(dt = nowUtc()) {
  return dt.weekday === 7;
}

function periodStart(mode, dt = nowUtc()) {
  if (mode === "daily") return startOfDayUtc(dt);
  if (mode === "weekly") return startOfWeekUtc(dt);
  if (mode === "monthly") return startOfMonthUtc(dt);
  throw new Error(`unknown period: ${mode}`);
}

function titleFor(mode) {
  if (mode === "daily") return "Today";
  if (mode === "weekly") return "This week";
  if (mode === "monthly") return "This month";
  return "";
}

function shouldNotifyToday(mode, dt = nowUtc()) {
  if (mode === "stopped") return false;
  if (mode === "daily") return true;
  if (mode === "weekly") return isSundayUtc(dt);
  if (mode === "monthly") return isLastDayOfMonthUtc(dt);
  return false;
}

function parseHHMM(raw) {
  const m = String(raw || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function hhmmToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

function parseHistoryArg(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;

  const dayMatch = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dayMatch) {
    const [, dd, mm, yyyy] = dayMatch;
    const dt = DateTime.utc(Number(yyyy), Number(mm), Number(dd));
    if (!dt.isValid) return null;
    return {
      kind: "day",
      label: dt.toFormat("dd LLL yyyy"),
      from: dt,
      to: dt.plus({ days: 1 }),
    };
  }

  const weekMatch = s.match(/^w(\d{1,2})$/i);
  if (weekMatch) {
    const week = Number(weekMatch[1]);
    if (week < 1 || week > 53) return null;
    const year = nowUtc().year;
    const dt = DateTime.utc().set({ weekYear: year, weekNumber: week, weekday: 1 });
    if (!dt.isValid) return null;
    return {
      kind: "week",
      label: `Week ${week}, ${year}`,
      from: dt.startOf("day"),
      to: dt.plus({ days: 7 }).startOf("day"),
    };
  }

  const monthMatch = s.match(/^([A-Za-z]+)\s*(\d{4})?$/);
  if (monthMatch) {
    const monthName = monthMatch[1];
    const year = Number(monthMatch[2]) || nowUtc().year;
    const monthNum = parseMonthName(monthName);
    if (!monthNum) return null;
    const dt = DateTime.utc(year, monthNum, 1);
    if (!dt.isValid) return null;
    return {
      kind: "month",
      label: dt.toFormat("LLLL yyyy"),
      from: dt,
      to: dt.plus({ months: 1 }),
    };
  }

  return null;
}

function parseMonthName(name) {
  const map = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
  };
  return map[name.toLowerCase()] || null;
}

module.exports = {
  nowUtc,
  startOfDayUtc,
  startOfWeekUtc,
  startOfMonthUtc,
  endOfWeekUtc,
  endOfMonthUtc,
  isLastDayOfMonthUtc,
  isSundayUtc,
  periodStart,
  titleFor,
  shouldNotifyToday,
  parseHistoryArg,
  parseHHMM,
  hhmmToMinutes,
};
