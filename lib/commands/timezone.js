const userRepo = require("../repos/userRepo");
const tz = require("../timezone");
const { userNow } = require("../timezone");

const SHARE_KEYBOARD = {
  keyboard: [[{ text: "📍 Share location", request_location: true }]],
  one_time_keyboard: true,
  resize_keyboard: true,
};

module.exports = {
  command: "timezone",
  requiresUser: true,
  async handle({ chatId, args, user, telegram }) {
    const arg = String(args || "").trim();

    if (!arg) {
      const now = userNow(user.timezone).toFormat("HH:mm");
      await telegram.sendMessage(
        chatId,
        [
          `Your timezone: <b>${user.timezone}</b> (now ${now}).`,
          "",
          "Send <code>/timezone</code> <code>Europe/Sofia | +02:00 | UTC+3</code> to set manually, or tap the button below to auto-detect from your location.",
        ].join("\n"),
        { replyMarkup: SHARE_KEYBOARD },
      );
      return;
    }

    if (!tz.isValid(arg)) {
      await telegram.sendMessage(
        chatId,
        "❌ Unknown timezone. Use an IANA name like <code>Europe/Sofia</code> or <code>+02:00</code> or <code>UTC+3</code>.",
      );
      return;
    }

    await userRepo.setTimezone(user.id, arg);
    const now = userNow(arg).toFormat("HH:mm");
    await telegram.sendMessage(
      chatId,
      `🌍 Timezone set to <b>${arg}</b> (now ${now}).\n\nYour <code>/notifytime</code> is interpreted in this timezone.`,
    );
  },
};
