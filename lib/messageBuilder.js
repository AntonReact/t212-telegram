const CURRENCY_SYMBOLS = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  GBX: "GBX",
  CHF: "CHF",
  PLN: "zł",
  CZK: "Kč",
  SEK: "kr",
  NOK: "kr",
  DKK: "kr",
  JPY: "¥",
  CNY: "¥",
  CAD: "C$",
  AUD: "A$",
  BGN: "лв",
  RON: "lei",
  HUF: "Ft",
};

const EPS = 0.005;

function symbol(ccy) {
  return CURRENCY_SYMBOLS[ccy?.toUpperCase()] || ccy || "";
}

function emoji(diff) {
  if (diff > EPS) return "🟢";
  if (diff < -EPS) return "🔴";
  return "⚪";
}

function fmtAmount(n) {
  const abs = Math.abs(n);
  return `${abs.toFixed(2)}`;
}

function fmtPlain(n) {
  return Math.abs(n).toFixed(2);
}

function fmtPct(pct) {
  if (!Number.isFinite(pct)) return "";
  return `${Math.abs(pct).toFixed(2)}%`;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function indexByTicker(rows) {
  const m = new Map();
  for (const r of rows || []) m.set(r.ticker, r);
  return m;
}

function compose({ title, baseCurrency, currentRows, baselineRows }) {
  const cur = currentRows || [];
  const base = indexByTicker(baselineRows);
  const sym = symbol(baseCurrency);

  let totalCur = 0;
  let totalBase = 0;
  const enriched = cur.map((r) => {
    const b = base.get(r.ticker);
    const baseVal = b ? Number(b.valueBase) : 0;
    const diff = r.valueBase - baseVal;
    totalCur += r.valueBase;
    totalBase += baseVal;
    return { ...r, baseVal, diff };
  });

  const share = (v) => (totalCur > 0 ? Math.round((v / totalCur) * 100) : 0);

  const overallDiff = totalCur - totalBase;
  const overallPct = totalBase > 0 ? (overallDiff / totalBase) * 100 : 0;

  let msg = "";
  if (title) msg += `<b>${escapeHtml(title)}</b>\n\n`;

  msg += `${emoji(overallDiff)} ${sym}${fmtAmount(overallDiff)}`;
  if (totalBase > 0) msg += ` (${fmtPct(overallPct)})`;
  msg += "\n__________________________________";
  msg += "\n\n";

  for (const r of enriched) {
    const pct = r.baseVal > 0 ? (r.diff / r.baseVal) * 100 : null;
    const sharePct = share(r.valueBase);
    msg += `${emoji(r.diff)} <b>${escapeHtml(r.name)} (${sharePct}%)</b>\n`;
    msg += `Curr: ${sym}${fmtPlain(r.valueBase)}\n`;
    msg += `Diff: ${sym}${fmtAmount(r.diff)}`;
    if (pct != null) msg += ` (${fmtPct(pct)})`;
    msg += `\n\n`;
  }

  msg += `${emoji(overallDiff)} <b>Total</b>\n`;
  msg += `Curr: ${sym}${fmtPlain(totalCur)}\n`;
  msg += `Diff: ${sym}${fmtAmount(overallDiff)}`;
  if (totalBase > 0) msg += ` (${fmtPct(overallPct)})`;
  msg += `\n`;

  return msg.trim();
}

module.exports = { compose, symbol, emoji };
