function normalizePositions(positions) {
  const map = {};

  for (const p of positions) {
    const key = p.instrument.ticker || p.instrument.isin;
    const name = p.instrument.name || key;

    const quantity = Number(p.quantity);
    const price = Number(p.currentPrice);

    const value = quantity * price;

    map[key] = {
      key,
      name,
      quantity,
      price,
      value
    };
  }

  return map;
}

function composePerformanceMessage(currentPositions, baselinePositions, title = '') {
  if (!baselinePositions) {
    return '❗ No baseline data available for this period.';
  }

  const currentMap = normalizePositions(currentPositions);
  const baselineMap = normalizePositions(baselinePositions);

  let message = '';
  if (title) {
    message += `📊 *${title}*\n\n`;
  }

  let totalCurrent = 0;
  let totalBaseline = 0;

  for (const key of Object.keys(currentMap)) {
    const curr = currentMap[key];
    const base = baselineMap[key];

    const currentValue = curr.value;
    const baselineValue = base ? base.value : 0;

    const diffValue = currentValue - baselineValue;
    const diffPercent = baselineValue > 0
      ? (diffValue / baselineValue) * 100
      : 100;

    totalCurrent += currentValue;
    totalBaseline += baselineValue;

    const sign = diffValue >= 0 ? '+' : '';
    const signPct = diffPercent >= 0 ? '+' : '';

    message += `*${curr.name}*\n`;
    message += `Curr: €${currentValue.toFixed(2)}\n`;
    message += `Diff: €${sign}${diffValue.toFixed(2)} (${signPct}${diffPercent.toFixed(2)}%)\n\n`;
  }

  const totalDiff = totalCurrent - totalBaseline;
  const totalPercent = totalBaseline > 0
    ? (totalDiff / totalBaseline) * 100
    : 0;

  const signTotal = totalDiff >= 0 ? '+' : '';
  const signTotalPct = totalPercent >= 0 ? '+' : '';

  message += `*TOTAL*\n`;
  message += `Curr: €${totalCurrent.toFixed(2)}\n`;
  message += `Diff: €${signTotal}${totalDiff.toFixed(2)} (${signTotalPct}${totalPercent.toFixed(2)}%)\n`;

  return message;
}

module.exports = {
    composePerformanceMessage
}