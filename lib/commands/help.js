module.exports = {
  command: "help",
  requiresUser: false,
  async handle({ chatId, telegram }) {
    const lines = [
      "<b>Commands</b>",
      "",
      "/register &lt;API_KEY&gt; &lt;SECRET_KEY&gt; — link your T212 account",
      "/now — fetch and show current portfolio",
      "/history &lt;DD-MM-YYYY | wNN | Month YYYY&gt; — past report",
      "",
      "/notify daily|weekly|monthly|stop — notification cadence",
      "/fetchtime HH:MM — daily fetch time (UTC)",
      "/notifytime HH:MM — notification time (UTC)",
      "/basecurrency EUR — convert portfolio to this currency",
      "",
      "/export — download all your data as CSV",
      "/test — check T212 / FX / DB connectivity",
      "/stop — pause both fetching and notifications",
      "/delete — permanently remove all your data (asks twice)",
    ];
    await telegram.sendMessage(chatId, lines.join("\n"));
  },
};
