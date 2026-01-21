module.exports = {
  timezone: "Europe/Sofia",

  trading212: {
    baseUrl: "https://live.trading212.com",
    "apiKey": "<YOUR_API_KEY>",
    "apiSecret": "<YOUR_API_SECRET>",
    positionsPath: "/api/v0/equity/positions",
    timeoutMs: 15000
  },

  telegram: {
    "botToken": "<YOUR_BOT_TOKEN>",
    "chatId": "<YOUR_CHAT_ID>",
    "allowedUserId": "<YOUR_USER_ID>",
    parseMode: "HTML"
  },

  openai: {
    apiKey: "<YOUR_OPENAI_API_KEY>"
  },

  storage: {
    baseDir: "./data"
  },

  cron: {
    // Start snapshot at 00:00 local time
    startSnapshot: "0 0 * * *",

    // End snapshot at 18:31 local time
    endSnapshot: "31 18 * * *"
  },

  server: {
    port: 8080
  }
};
