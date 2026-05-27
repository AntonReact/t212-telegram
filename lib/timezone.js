const { DateTime } = require("luxon");

let tzLookup;
try {
  tzLookup = require("tz-lookup");
} catch (_) {
  tzLookup = null;
}

function isValid(tz) {
  if (!tz) return false;
  return DateTime.local().setZone(tz).isValid;
}

function fromCoords(lat, lon) {
  if (!tzLookup) return null;
  try {
    const tz = tzLookup(Number(lat), Number(lon));
    return isValid(tz) ? tz : null;
  } catch {
    return null;
  }
}

function userNow(tz) {
  return DateTime.utc().setZone(tz || "UTC");
}

function sameLocalDay(jsDate, tz) {
  if (!jsDate) return false;
  const a = DateTime.fromJSDate(jsDate).setZone(tz || "UTC");
  const b = userNow(tz);
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

module.exports = { isValid, fromCoords, userNow, sameLocalDay };
