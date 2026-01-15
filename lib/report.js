function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function composePerformanceMessageHTML({ title, baselineSnap, currentSnap }) {
  const EPS = 0.0001;

  const rows = [];
  for (const [key, curr] of currentSnap.entries()) {
    const base = baselineSnap?.get(key);
    const baseVal = base ? base.value : 0;

    const diff = curr.value - baseVal;
    const pct = baseVal > 0 ? (diff / baseVal) * 100 : 100;

    let emoji = "⚪";
    if (diff > EPS) emoji = "🟢";
    else if (diff < -EPS) emoji = "🔴";

    rows.push({
      name: curr.name,
      currency: curr.currency,
      curr: curr.value,
      diff,
      pct,
      emoji
    });
  }

  // Sort by Curr desc
  rows.sort((a, b) => b.curr - a.curr);

  // Totals by currency
  const totals = new Map(); // currency -> { curr, base }
  for (const r of rows) {
    const t = totals.get(r.currency) ?? { curr: 0, base: 0 };
    t.curr += r.curr;
    const baseVal = r.curr - r.diff;
    t.base += baseVal;
    totals.set(r.currency, t);
  }

  let msg = `📊 <b>${escapeHtml(title)}</b>\n\n`;

  for (const r of rows) {
    const currency = ''; // escapeHtml(r.currency);
    msg += `${r.emoji} <b>${escapeHtml(r.name)}</b>\n`;
    msg += `Curr: ${r.curr.toFixed(2)} ${currency}\n`;
    msg += `Diff: ${r.diff.toFixed(2)} ${currency} (${r.pct.toFixed(2)}%)\n\n`;
  }

  for (const [ccy, t] of totals.entries()) {
    const diff = t.curr - t.base;
    const pct = t.base > 0 ? (diff / t.base) * 100 : 0;
    const currency = ''; // escapeHtml(ccy);

    let emoji = "⚪";
    if (diff > EPS) emoji = "🟢";
    else if (diff < -EPS) emoji = "🔴";

    msg += `${emoji} <b>TOTAL</b>\n`;
    msg += `Curr: ${t.curr.toFixed(2)} ${currency}\n`;
    msg += `Diff: ${diff.toFixed(2)} ${currency} (${pct.toFixed(2)}%)\n`;
  }

  return msg.trim();
}

module.exports = { composePerformanceMessageHTML };
