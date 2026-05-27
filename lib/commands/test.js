const db = require("../db");
const userRepo = require("../repos/userRepo");

module.exports = {
  command: "test",
  requiresUser: true,
  async handle({ chatId, user, telegram, deps }) {
    const results = [];

    try {
      await db.query("SELECT 1");
      results.push("✅ Database");
    } catch (e) {
      results.push(`❌ Database: ${e.message}`);
    }

    try {
      const token = userRepo.decryptToken(user);
      const v = await deps.trading212.verifyToken(token);
      if (v.ok) results.push("✅ Trading 212 API");
      else results.push(`❌ Trading 212 API: ${v.status || ""} ${v.message || ""}`.trim());
    } catch (e) {
      results.push(`❌ Trading 212 API: ${e.message}`);
    }

    try {
      const h = await deps.fx.health();
      for (const p of h.providers || []) {
        results.push(
          p.ok ? `✅ FX (${p.name})` : `❌ FX (${p.name}): ${p.message || "unreachable"}`,
        );
      }
    } catch (e) {
      results.push(`❌ FX: ${e.message}`);
    }

    await telegram.sendMessage(chatId, `<b>Health check</b>\n\n${results.join("\n")}`);
  },
};
