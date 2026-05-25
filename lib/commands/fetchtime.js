const userRepo = require("../repos/userRepo");

function parseHHMM(raw) {
  const m = String(raw || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

module.exports = {
  command: "fetchtime",
  requiresUser: true,
  async handle({ chatId, args, user, telegram }) {
    const t = parseHHMM(args);
    if (!t) {
      await telegram.sendMessage(chatId, "Usage: <code>/fetchtime HH:MM</code> (UTC)");
      return;
    }
    await userRepo.setFetchTime(user.id, t);
    await telegram.sendMessage(chatId, `⏱ Fetch time set to ${t} UTC.`);
  },
  parseHHMM,
};
