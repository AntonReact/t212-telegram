const userRepo = require("../repos/userRepo");

const MAX_NAME = 64;

module.exports = {
  command: "myname",
  requiresUser: true,
  async handle({ chatId, args, user, telegram }) {
    const name = String(args || "").trim().slice(0, MAX_NAME);
    if (!name) {
      const current = user.name ? `Current name: <b>${user.name}</b>.` : "No name set.";
      await telegram.sendMessage(
        chatId,
        `${current}\n\nUsage: <code>/myname Your Name</code>`,
      );
      return;
    }
    await userRepo.setName(user.id, name);
    await telegram.sendMessage(chatId, `👤 Name set to <b>${name}</b>.`);
  },
};
