const fs = require("fs");
const path = require("path");

function csvEscape(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvLine(fields) {
  return fields.map(csvEscape).join(",") + "\n";
}

// small CSV parser for our single-line format
function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
  }
  out.push(cur.replace(/\r?\n$/, ""));
  return out;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function snapshotFilePath(baseDir, year) {
  return path.join(baseDir, `snapshots-${year}.csv`);
}

function ensureFileWithHeader(filePath) {
  ensureDir(path.dirname(filePath));
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, "ts,date,phase,symbol,name,currency,value\n", "utf8");
  }
}

function normalizePositions(positions) {
  const map = new Map();

  for (const p of positions) {
    const symbol = p?.instrument?.ticker;
    const name = p?.instrument?.name ?? symbol;

    const currency = p?.walletImpact?.currency ?? p?.instrument?.currency ?? "UNKNOWN";
    const value = Number(p?.walletImpact?.currentValue);

    if (!symbol || !Number.isFinite(value)) continue;

    const key = `${symbol}|${currency}`;
    map.set(key, { symbol, name, currency, value });
  }

  return map;
}

function createCsvStore({ baseDir }) {
  function appendSnapshot({ dt, phase, positions }) {
    const year = dt.toFormat("yyyy");
    const filePath = snapshotFilePath(baseDir, year);
    ensureFileWithHeader(filePath);

    const ts = dt.toISO(); // includes offset
    const date = dt.toFormat("yyyy-MM-dd");
    const map = normalizePositions(positions);

    let buf = "";
    for (const { symbol, name, currency, value } of map.values()) {
      buf += csvLine([ts, date, phase, symbol, name, currency, value.toFixed(8)]);
    }
    fs.appendFileSync(filePath, buf, "utf8");
  }

  function loadSnapshot({ date, phase }) {
    const year = date.slice(0, 4);
    const filePath = snapshotFilePath(baseDir, year);
    if (!fs.existsSync(filePath)) return null;

    const lines = fs.readFileSync(filePath, "utf8").split("\n");
    if (lines.length <= 1) return null;

    const latest = new Map();

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;

      const [ts, d, ph, symbol, name, currency, valueStr] = parseCsvLine(line);
      if (d !== date || ph !== phase) continue;

      const value = Number(valueStr);
      if (!symbol || !currency || !Number.isFinite(value)) continue;

      const key = `${symbol}|${currency}`;
      const prev = latest.get(key);
      if (!prev || ts > prev.ts) {
        latest.set(key, { ts, symbol, name, currency, value });
      }
    }

    return latest.size ? latest : null;
  }

  return { appendSnapshot, loadSnapshot, normalizePositions };
}

module.exports = { createCsvStore };
