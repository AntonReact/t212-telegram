const userRepo = require("../repos/userRepo");

module.exports = {
  command: "stop",
  requiresUser: true,
  async handle({ chatId, user, telegram }) {
    await userRepo.stopAll(user.id);
    await telegram.sendMessage(
      chatId,
      [
        "⏸ Stopped. Fetching is paused and you won't receive notifications.",
        "",
        "Run <code>/notify daily</code> (or weekly/monthly) to resume both.",
      ].join("\n"),
    );
  },
};
