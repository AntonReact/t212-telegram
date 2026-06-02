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
      "/markets — list your markets with open/closed status",
      "",
      "/notify daily|weekly|monthly|stop — notification cadence",
      "/notifytime HH:MM | auto — fixed time, or after all your markets close",
      "/timezone — set timezone manually, or share location",
      "/currency EUR — convert portfolio to this currency",
      "/myname Your Name — set how I refer to you",
      "",
      "/export — download all your data as CSV",
      "/stop — pause both fetching and notifications",
      "/delete — permanently remove all your data (asks twice)",
    ];
    await telegram.sendMessage(chatId, lines.join("\n"));
  },
};
