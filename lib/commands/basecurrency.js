const userRepo = require("../repos/userRepo");

module.exports = {
  command: "basecurrency",
  requiresUser: true,
  async handle({ chatId, args, user, telegram }) {
    const ccy = String(args || "").trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(ccy)) {
      await telegram.sendMessage(
        chatId,
        "Usage: <code>/basecurrency EUR</code> (3-letter ISO code)",
      );
      return;
    }
    await userRepo.setBaseCurrency(user.id, ccy);
    await telegram.sendMessage(chatId, `💱 Base currency set to ${ccy}.`);
  },
};
