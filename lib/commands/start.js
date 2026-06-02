module.exports = {
  command: "start",
  requiresUser: false,
  async handle({ chatId, telegram, deps }) {
    const text = [
      "<b>Trading 212 portfolio bot</b>",
      "",
      "I'll fetch your T212 positions every day and send you a portfolio update on your schedule.",
      "",
      "<b>To get started:</b>",
      "1) In the Trading 212 app open Settings → API and generate an <b>API Key</b> + <b>Secret Key</b>.",
      "2) Send <code>/register API_KEY SECRET_KEY</code> here. I'll verify them, base64-encode the pair, encrypt at rest, and delete your message.",
      "",
      "<b>Then customize:</b>",
      "• /timezone — set your timezone (manual or via location share)",
      "• /notifytime HH:MM — fixed time in your timezone, or <code>/notifytime auto</code> to send after all your markets close",
      "• /notify daily|weekly|monthly|stop — cadence",
      "• /currency EUR — convert all positions to this currency",
      "• /myname Your Name — set how I refer to you",
      "",
      "Run /help to see every command.",
    ].join("\n");
    await telegram.sendMessage(chatId, text);
    if (deps?.apiGuide) {
      await deps.apiGuide.sendGuide(chatId).catch(() => {});
    }
  },
};
