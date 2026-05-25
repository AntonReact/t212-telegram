module.exports = {
  command: "start",
  requiresUser: false,
  async handle({ chatId, telegram }) {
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
      "• /fetchtime HH:MM — when to pull data from T212 (UTC)",
      "• /notifytime HH:MM — when to send the report (UTC)",
      "• /notify daily|weekly|monthly|stop — cadence",
      "• /basecurrency EUR — convert all positions to this currency",
      "",
      "Run /help to see every command.",
    ].join("\n");
    await telegram.sendMessage(chatId, text);
  },
};
