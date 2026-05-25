const periods = require("../periods");

module.exports = {
  command: "history",
  requiresUser: true,
  async handle({ chatId, args, user, telegram, deps }) {
    const target = periods.parseHistoryArg(args);
    if (!target) {
      await telegram.sendMessage(
        chatId,
        [
          "Usage:",
          "<code>/history 15-03-2026</code> — that day",
          "<code>/history w12</code> — ISO week 12 of current year",
          "<code>/history March 2026</code> — that month (year optional)",
        ].join("\n"),
      );
      return;
    }
    try {
      const msg = await deps.portfolio.buildHistoryReport(user, target);
      await telegram.sendMessage(chatId, msg);
    } catch (e) {
      console.error("[/history] failed:", e.message);
      await telegram.sendMessage(chatId, "❌ Could not build history report.");
    }
  },
};
