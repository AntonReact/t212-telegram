const TelegramBot = require("node-telegram-bot-api");

function createTelegram({ botToken }) {
  const token = String(botToken || "").trim();
  if (!token) throw new Error("Telegram botToken is empty");

  const bot = new TelegramBot(token, { polling: true });
  return { bot };
}

module.exports = { createTelegram };
