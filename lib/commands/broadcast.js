const userRepo = require("../repos/userRepo");
const auditRepo = require("../repos/auditRepo");
const config = require("../../config");
const log = require("../logger");

const pending = new Map();
const PENDING_TTL_MS = 5 * 60 * 1000;
const SEND_DELAY_MS = 50;

function adminId() {
  return Number(config?.admin?.telegramId) || null;
}

function isAdmin(telegramId) {
  const a = adminId();
  return a != null && telegramId === a;
}

async function sendToAll(telegram, text) {
  const users = await userRepo.listAll();
  let sent = 0;
  let failed = 0;
  for (const u of users) {
    try {
      await telegram.sendMessage(u.chatId, text);
      sent += 1;
    } catch (e) {
      failed += 1;
      log.warn("broadcast", `send failed for user ${u.id}`, { message: e.message });
    }
    await new Promise((r) => setTimeout(r, SEND_DELAY_MS));
  }
  return { sent, failed, total: users.length };
}

module.exports = {
  command: "broadcast",
  requiresUser: false,
  async handle({ msg, chatId, args, telegram }) {
    const telegramId = msg?.from?.id;
    if (!isAdmin(telegramId)) return;

    const arg = String(args || "").trim();

    if (arg.toLowerCase() === "confirm") {
      const p = pending.get(telegramId);
      if (!p || Date.now() > p.expiresAt) {
        await telegram.sendMessage(chatId, "Nothing to confirm.");
        return;
      }
      pending.delete(telegramId);
      await telegram.sendMessage(chatId, `📢 Broadcasting to ${p.count} users…`);
      const result = await sendToAll(telegram, p.text);
      await telegram.sendMessage(
        chatId,
        `✅ Done. Sent ${result.sent}/${result.total}, failed ${result.failed}.`,
      );
      await auditRepo.log(null, "broadcast", {
        sent: result.sent,
        failed: result.failed,
        total: result.total,
        preview: p.text.slice(0, 200),
      });
      return;
    }

    if (arg.toLowerCase() === "cancel") {
      const had = pending.delete(telegramId);
      await telegram.sendMessage(chatId, had ? "Broadcast cancelled." : "Nothing to cancel.");
      return;
    }

    if (!arg) {
      await telegram.sendMessage(
        chatId,
        [
          "Usage:",
          "<code>/broadcast YOUR MESSAGE</code> — prepare a broadcast (HTML allowed)",
          "<code>/broadcast confirm</code> — send to every registered user",
          "<code>/broadcast cancel</code> — discard the prepared message",
        ].join("\n"),
      );
      return;
    }

    const users = await userRepo.listAll();
    pending.set(telegramId, {
      text: arg,
      count: users.length,
      expiresAt: Date.now() + PENDING_TTL_MS,
    });
    await telegram.sendMessage(
      chatId,
      [
        `<b>Preview</b> (to ${users.length} users):`,
        "",
        arg,
        "",
        "Send <code>/broadcast confirm</code> within 5 min, or <code>/broadcast cancel</code>.",
      ].join("\n"),
    );
  },
};
