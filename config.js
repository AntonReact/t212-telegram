// Local config — gitignored. Real secrets go here or via env vars.
// Generate APP_ENCRYPTION_KEY once with:
//   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

module.exports = {
  encryptionKey: process.env.APP_ENCRYPTION_KEY,

  postgres: {
    host: process.env.PGHOST || "localhost",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "t212",
    password: process.env.PGPASSWORD || "t212",
    database: process.env.PGDATABASE || "t212",
    max: 10,
  },

  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    parseMode: "HTML",
  },

  admin: {
    telegramId: process.env.ADMIN_TELEGRAM_ID
      ? Number(process.env.ADMIN_TELEGRAM_ID)
      : null,
  },

  trading212: {
    baseUrl: process.env.T212_BASE_URL || "https://live.trading212.com",
    timeoutMs: 15000,
  },

  // Global fetch schedule (UTC). Applies to every user.
  // The bot will fetch each user's portfolio every `frequencyMinutes` within
  // the window [start, end], inclusive of start.
  fetchSchedule: {
    frequencyMinutes: Number(process.env.FETCH_FREQUENCY_MINUTES || 60),
    start: process.env.FETCH_WINDOW_START || "00:00",
    end: process.env.FETCH_WINDOW_END || "21:00",
  },

  fx: {
    apiKey: process.env.FX_API_KEY || null,
  },
};
