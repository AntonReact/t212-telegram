const userRepo = require("../repos/userRepo");

const VALID = new Set(["daily", "weekly", "monthly", "stop", "stopped"]);

module.exports = {
  command: "notify",
  requiresUser: true,
  async handle({ chatId, args, user, telegram }) {
    const mode = String(args || "").trim().toLowerCase();
    if (!VALID.has(mode)) {
      await telegram.sendMessage(
        chatId,
        "Usage: <code>/notify daily|weekly|monthly|stop</code>",
      );
      return;
    }
    const stored = mode === "stop" ? "stopped" : mode;
    await userRepo.updateFields(user.id, {
      notify_mode: stored,
      fetch_enabled: stored !== "stopped" ? true : user.fetchEnabled,
    });

    const human = {
      daily: "every day",
      weekly: "every Sunday",
      monthly: "the last day of each month",
      stopped: "never (fetching continues, no notifications)",
    }[stored];

    await telegram.sendMessage(chatId, `🔔 Notifications: ${human}.`);
  },
};
