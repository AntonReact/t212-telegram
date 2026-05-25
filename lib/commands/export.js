const positionRepo = require("../repos/positionRepo");

function csvEscape(v) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

module.exports = {
  command: "export",
  requiresUser: true,
  async handle({ chatId, user, telegram }) {
    const rows = await positionRepo.allSnapshots(user.id);
    if (!rows.length) {
      await telegram.sendMessage(chatId, "No data to export yet.");
      return;
    }

    const header = "fetched_at,ticker,name,currency,value\n";
    const lines = rows.map((r) =>
      [
        new Date(r.fetchedAt).toISOString(),
        r.ticker,
        r.name,
        r.currency,
        r.value.toFixed(8),
      ].map(csvEscape).join(","),
    );
    const buf = Buffer.from(header + lines.join("\n") + "\n", "utf8");

    await telegram.sendDocument(chatId, buf, {
      filename: `t212-export-${user.id}-${Date.now()}.csv`,
      contentType: "text/csv",
    });
  },
};
