const db = require("../db");

async function log(userId, kind, payload = {}) {
  try {
    await db.query(
      `INSERT INTO audit_log (user_id, kind, payload) VALUES ($1, $2, $3)`,
      [userId, kind, payload],
    );
  } catch (e) {
    console.error("[audit] failed to insert:", e.message);
  }
}

module.exports = { log };
