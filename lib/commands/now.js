module.exports = {
  command: "now",
  requiresUser: true,
  async handle({ chatId, user, telegram, deps }) {
    await telegram.sendPlain(chatId, "Fetching live portfolio…");
    try {
      const msg = await deps.portfolio.buildNowReport(user);
      await telegram.sendMessage(chatId, msg);
    } catch (e) {
      console.error("[/now] failed:", e.message);
      const status = e?.response?.status;
      const why =
        status === 401 || status === 403
          ? "Trading 212 rejected your token. Please /register again."
          : "Could not fetch from Trading 212 right now. Try again in a minute.";
      await telegram.sendMessage(chatId, `❌ ${why}`);
    }
  },
};
