const userRepo = require("../repos/userRepo");
const { parseHHMM } = require("./fetchtime");

module.exports = {
  command: "notifytime",
  requiresUser: true,
  async handle({ chatId, args, user, telegram }) {
    const t = parseHHMM(args);
    if (!t) {
      await telegram.sendMessage(chatId, "Usage: <code>/notifytime HH:MM</code> (UTC)");
      return;
    }
    await userRepo.setNotifyTime(user.id, t);
    await telegram.sendMessage(chatId, `🔔 Notify time set to ${t} UTC.`);
  },
};
