
function startOfPeriod(dtNow, period) {
  if (period === "daily") return dtNow.startOf("day");

  if (period === "weekly") {
    // Force Monday as week start regardless of locale:
    // Luxon weekday: Monday=1 ... Sunday=7
    const daysToSubtract = dtNow.weekday - 1;
    return dtNow.minus({ days: daysToSubtract }).startOf("day");
  }

  if (period === "monthly") return dtNow.startOf("month").startOf("day");
  if (period === "year") return dtNow.startOf("year").startOf("day");

  throw new Error(`Unknown period: ${period}`);
}

function dateToStr(dt) {
  return dt.toFormat("yyyy-MM-dd");
}

function* iterateDates(fromDt, toDt) {
  for (let d = fromDt.startOf("day"); d <= toDt.startOf("day"); d = d.plus({ days: 1 })) {
    yield d;
  }
}

function findBaselineSnapshot({ csvStore, periodStart, today }) {
  for (const d of iterateDates(periodStart, today)) {
    const dateStr = dateToStr(d);
    const snap = csvStore.loadSnapshot({ date: dateStr, phase: "start" });
    if (snap) return { dateStr, snap };
  }
  return null;
}

async function getCurrentSnapshot({ csvStore, dtNow, fetchPositions }) {
  const todayStr = dateToStr(dtNow);

  const endSnap = csvStore.loadSnapshot({ date: todayStr, phase: "end" });
  if (endSnap) return { kind: "file-end", dateStr: todayStr, snap: endSnap };

  const positions = await fetchPositions();
  const liveNorm = csvStore.normalizePositions(positions);

  const liveSnap = new Map();
  for (const [key, v] of liveNorm.entries()) {
    liveSnap.set(key, { ts: dtNow.toISO(), ...v });
  }

  return { kind: "live", dateStr: todayStr, snap: liveSnap };
}

module.exports = {
  startOfPeriod,
  dateToStr,
  findBaselineSnapshot,
  getCurrentSnapshot
};
