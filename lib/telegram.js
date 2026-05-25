const TelegramBot = require("node-telegram-bot-api");
const userRepo = require("./repos/userRepo");

const COMMANDS = [
  require("./commands/start"),
  require("./commands/help"),
  require("./commands/register"),
  require("./commands/notify"),
  require("./commands/fetchtime"),
  require("./commands/notifytime"),
  require("./commands/basecurrency"),
  require("./commands/now"),
  require("./commands/history"),
  require("./commands/export"),
  require("./commands/test"),
  require("./commands/stop"),
  require("./commands/delete"),
];

const COMMAND_MAP = Object.fromEntries(COMMANDS.map((c) => [c.command, c]));

class TelegramService {
  constructor({ botToken, parseMode = "HTML" }) {
    if (!botToken) throw new Error("Telegram botToken is empty");
    this.bot = new TelegramBot(botToken, { polling: true });
    this.parseMode = parseMode;
    this.deps = null;
  }

  attachDeps(deps) {
    this.deps = deps;
  }

  start() {
    this.bot.on("message", (msg) => this.onMessage(msg));
    this.bot.on("polling_error", (e) => {
      console.error("[tg] polling error:", e?.message || e);
    });
    console.log("[tg] polling started");
  }

  async stop() {
    try {
      await this.bot.stopPolling();
    } catch (e) {
      console.error("[tg] stop error:", e.message);
    }
  }

  sendMessage(chatId, text) {
    return this.bot.sendMessage(chatId, text, {
      parse_mode: this.parseMode,
      disable_web_page_preview: true,
    });
  }

  sendPlain(chatId, text) {
    return this.bot.sendMessage(chatId, text, { disable_web_page_preview: true });
  }

  sendDocument(chatId, buffer, { filename, contentType }) {
    return this.bot.sendDocument(
      chatId,
      buffer,
      {},
      { filename, contentType },
    );
  }

  deleteMessage(chatId, messageId) {
    return this.bot.deleteMessage(chatId, messageId);
  }

  parse(text) {
    const raw = String(text || "").trim();
    if (!raw.startsWith("/")) return null;
    const space = raw.indexOf(" ");
    const head = space === -1 ? raw.slice(1) : raw.slice(1, space);
    const args = space === -1 ? "" : raw.slice(space + 1).trim();
    const name = head.split("@")[0].toLowerCase();
    return { name, args };
  }

  async onMessage(msg) {
    try {
      const chatId = msg?.chat?.id;
      const telegramId = msg?.from?.id;
      if (!chatId || !telegramId) return;

      const parsed = this.parse(msg.text);
      if (!parsed) return;

      const cmd = COMMAND_MAP[parsed.name];
      if (!cmd) return;

      const user = await userRepo.findByTelegramId(telegramId);

      if (user && user.pendingDelete && parsed.name !== "delete") {
        await userRepo.setPendingDelete(user.id, false);
        await this.sendMessage(chatId, "Delete cancelled.");
      }

      if (cmd.requiresUser && !user) {
        await this.sendMessage(
          chatId,
          "You're not registered. Send <code>/register YOUR_T212_TOKEN</code> to begin (see /start).",
        );
        return;
      }

      if (user && user.chatId !== chatId) {
        await userRepo.updateFields(user.id, { telegram_chat_id: chatId });
      }

      await cmd.handle({
        msg,
        chatId,
        args: parsed.args,
        user,
        telegram: this,
        deps: this.deps,
      });
    } catch (e) {
      console.error("[tg] handler error:", e?.stack || e?.message || e);
      try {
        await this.sendPlain(
          msg?.chat?.id,
          "Something went wrong handling that. Try again, or /help.",
        );
      } catch (_) {}
    }
  }
}

module.exports = { TelegramService };
