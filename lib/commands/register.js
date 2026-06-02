const userRepo = require("../repos/userRepo");
const auditRepo = require("../repos/auditRepo");

module.exports = {
  command: "register",
  requiresUser: false,
  async handle({ msg, chatId, args, telegram, deps }) {
    const parts = String(args || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length !== 2) {
      await telegram.sendMessage(
        chatId,
        [
          "Usage: <code>/register API_KEY SECRET_KEY</code>",
          "",
          "Get both in the T212 app under Settings → API. I'll combine them, encode as base64, and delete your message.",
        ].join("\n"),
      );
      if (deps?.apiGuide) {
        await deps.apiGuide.sendGuide(chatId).catch(() => {});
      }
      return;
    }

    await telegram.deleteMessage(chatId, msg.message_id).catch(() => {});

    const [apiKey, secretKey] = parts;
    const token = Buffer.from(`${apiKey}:${secretKey}`, "utf8").toString("base64");

    const verify = await deps.trading212.verifyToken(token);
    if (!verify.ok) {
      const reason =
        verify.status === 401 || verify.status === 403
          ? "Token rejected by Trading 212 (invalid or insufficient scope)."
          : `Could not reach Trading 212 (${verify.message}).`;
      await telegram.sendMessage(chatId, `❌ ${reason}`);
      return;
    }

    const telegramId = msg.from.id;
    const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" ");
    const user = await userRepo.upsert({
      telegramId,
      chatId,
      name,
      token,
    });
    await auditRepo.log(user.id, "register");

    await telegram.sendMessage(
      chatId,
      [
        "✅ Registered. Your token is encrypted at rest and your message was deleted.",
        "",
        `Default: notify ${user.notifyTime} ${user.timezone} (${user.notifyMode}), base currency ${user.baseCurrency}.`,
        "Fetching runs on a global schedule — see /test if you suspect issues.",
        "",
        "Tap below to set your timezone, or send <code>/timezone Europe/Sofia</code>.",
        "Then try /now for an instant report.",
      ].join("\n"),
      {
        replyMarkup: {
          keyboard: [[{ text: "📍 Share location", request_location: true }]],
          one_time_keyboard: true,
          resize_keyboard: true,
        },
      },
    );
  },
};
