const userRepo = require("../repos/userRepo");
const { parseHHMM } = require("../periods");

module.exports = {
  command: "notifytime",
  requiresUser: true,
  async handle({ chatId, args, user, telegram, deps }) {
    const raw = String(args || "").trim().toLowerCase();

    if (raw === "auto") {
      await userRepo.updateFields(user.id, { notify_time: null });
      if (deps?.markets) {
        deps.markets.ensureFresh().catch(() => {});
      }
      await telegram.sendMessage(
        chatId,
        [
          "🤖 Notify time set to <b>auto</b>.",
          "",
          "I'll send your report after the last market among your positions closes for the day.",
        ].join("\n"),
      );
      return;
    }

    const t = parseHHMM(raw);
    if (!t) {
      await telegram.sendMessage(
        chatId,
        [
          `Usage:`,
          `<code>/notifytime HH:MM</code> — fixed time in your timezone (<b>${user.timezone}</b>)`,
          `<code>/notifytime auto</code> — when all your positions' markets are closed`,
        ].join("\n"),
      );
      return;
    }

    await userRepo.setNotifyTime(user.id, t);
    await telegram.sendMessage(
      chatId,
      `🔔 Notify time set to ${t} ${user.timezone}.`,
    );
  },
};
