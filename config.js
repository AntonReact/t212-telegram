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

  trading212: {
    baseUrl: process.env.T212_BASE_URL || "https://live.trading212.com",
    timeoutMs: 15000,
  },

  fx: {
    apiKey: process.env.FX_API_KEY || null,
  },
};
