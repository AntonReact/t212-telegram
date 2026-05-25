const userRepo = require("../repos/userRepo");
const auditRepo = require("../repos/auditRepo");

module.exports = {
  command: "delete",
  requiresUser: true,
  async handle({ chatId, user, telegram }) {
    if (!user.pendingDelete) {
      await userRepo.setPendingDelete(user.id, true);
      await telegram.sendMessage(
        chatId,
        [
          "⚠ This will <b>permanently delete</b> your account, encrypted token, and all stored snapshots.",
          "",
          "Send <code>/delete</code> again within 5 minutes to confirm, or any other command to cancel.",
        ].join("\n"),
      );
      setTimeout(async () => {
        const u = await userRepo.findById(user.id).catch(() => null);
        if (u?.pendingDelete) {
          await userRepo.setPendingDelete(u.id, false).catch(() => {});
        }
      }, 5 * 60 * 1000);
      return;
    }

    await auditRepo.log(user.id, "delete");
    await userRepo.deleteUser(user.id);
    await telegram.sendMessage(
      chatId,
      "🗑 All your data is gone. /register to start over anytime.",
    );
  },
};
