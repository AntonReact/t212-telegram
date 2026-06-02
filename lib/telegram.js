const TelegramBot = require("node-telegram-bot-api");
const userRepo = require("./repos/userRepo");
const tz = require("./timezone");
const log = require("./logger");

const COMMANDS = [
  require("./commands/start"),
  require("./commands/help"),
  require("./commands/register"),
  require("./commands/notify"),
  require("./commands/notifytime"),
  require("./commands/currency"),
  require("./commands/myname"),
  require("./commands/timezone"),
  require("./commands/now"),
  require("./commands/history"),
  require("./commands/markets"),
  require("./commands/export"),
  require("./commands/test"),
  require("./commands/stop"),
  require("./commands/delete"),
  require("./commands/broadcast"),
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
      log.error("tg", "polling error", { message: e?.message || String(e) });
    });
    console.log("[tg] polling started");
  }

  async stop() {
    try {
      await this.bot.stopPolling();
    } catch (e) {
      log.error("tg", "stop error", { message: e.message });
    }
  }

  buildSendOpts({ replyMarkup, removeKeyboard, parseMode } = {}) {
    const opts = {
      parse_mode: parseMode || this.parseMode,
      disable_web_page_preview: true,
    };
    if (replyMarkup) opts.reply_markup = replyMarkup;
    else if (removeKeyboard) opts.reply_markup = { remove_keyboard: true };
    return opts;
  }

  sendMessage(chatId, text, options = {}) {
    return this.bot.sendMessage(chatId, text, this.buildSendOpts(options));
  }

  sendPlain(chatId, text, options = {}) {
    const opts = this.buildSendOpts(options);
    delete opts.parse_mode;
    return this.bot.sendMessage(chatId, text, opts);
  }

  sendDocument(chatId, buffer, { filename, contentType }) {
    return this.bot.sendDocument(
      chatId,
      buffer,
      {},
      { filename, contentType },
    );
  }

  sendPhoto(chatId, photo, options = {}) {
    return this.bot.sendPhoto(chatId, photo, options);
  }

  sendMediaGroup(chatId, media, options = {}) {
    return this.bot.sendMediaGroup(chatId, media, options);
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

      if (msg.location) {
        await this.handleLocation(msg);
        return;
      }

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
          "You're not registered. Send <code>/register API_KEY SECRET_KEY</code> to begin (see /start).",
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
      log.error("tg", "handler error", { message: e?.message, stack: e?.stack });
      try {
        await this.sendPlain(
          msg?.chat?.id,
          "Something went wrong handling that. Try again, or /help.",
        );
      } catch (_) {}
    }
  }

  async handleLocation(msg) {
    const chatId = msg.chat.id;
    const user = await userRepo.findByTelegramId(msg.from.id);
    if (!user) {
      await this.sendMessage(
        chatId,
        "Register first with <code>/register API_KEY SECRET_KEY</code>, then share your location to set timezone.",
        { removeKeyboard: true },
      );
      return;
    }
    const detected = tz.fromCoords(msg.location.latitude, msg.location.longitude);
    if (!detected) {
      await this.sendMessage(
        chatId,
        "❌ Could not resolve a timezone from those coordinates. Set manually: <code>/timezone Europe/Sofia</code>.",
        { removeKeyboard: true },
      );
      return;
    }
    await userRepo.setTimezone(user.id, detected);
    const now = tz.userNow(detected).toFormat("HH:mm");
    await this.sendMessage(
      chatId,
      `🌍 Timezone set to <b>${detected}</b> (now ${now}).\n\nYour <code>/notifytime</code> is interpreted in this timezone.`,
      { removeKeyboard: true },
    );
  }
}

module.exports = { TelegramService };
