const db = require("../db");
const crypto = require("../crypto");

function rowToUser(r) {
  if (!r) return null;
  return {
    id: Number(r.id),
    telegramId: Number(r.telegram_id),
    chatId: Number(r.telegram_chat_id),
    name: r.name,
    tokenEnc: r.t212_token_enc,
    baseCurrency: r.base_currency,
    timezone: r.timezone || "UTC",
    notifyTime: r.notify_time,
    notifyMode: r.notify_mode,
    fetchEnabled: r.fetch_enabled,
    pendingDelete: r.pending_delete,
    lastFetchAt: r.last_fetch_at,
    lastNotifyAt: r.last_notify_at,
  };
}

async function findByTelegramId(telegramId) {
  const { rows } = await db.query(
    "SELECT * FROM users WHERE telegram_id = $1",
    [telegramId],
  );
  return rowToUser(rows[0]);
}

async function findById(id) {
  const { rows } = await db.query("SELECT * FROM users WHERE id = $1", [id]);
  return rowToUser(rows[0]);
}

async function listAll() {
  const { rows } = await db.query("SELECT * FROM users ORDER BY id");
  return rows.map(rowToUser);
}

async function upsert({ telegramId, chatId, name, token }) {
  const tokenEnc = crypto.encrypt(token);
  const { rows } = await db.query(
    `INSERT INTO users (telegram_id, telegram_chat_id, name, t212_token_enc)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (telegram_id) DO UPDATE SET
       telegram_chat_id = EXCLUDED.telegram_chat_id,
       name = COALESCE(EXCLUDED.name, users.name),
       t212_token_enc = EXCLUDED.t212_token_enc,
       fetch_enabled = true,
       pending_delete = false,
       updated_at = now()
     RETURNING *`,
    [telegramId, chatId, name || null, tokenEnc],
  );
  return rowToUser(rows[0]);
}

async function updateFields(id, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) return findById(id);
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(", ");
  const values = keys.map((k) => fields[k]);
  const { rows } = await db.query(
    `UPDATE users SET ${sets}, updated_at = now() WHERE id = $1 RETURNING *`,
    [id, ...values],
  );
  return rowToUser(rows[0]);
}

async function setNotifyMode(id, mode) {
  return updateFields(id, { notify_mode: mode });
}

async function setNotifyTime(id, notifyTime) {
  return updateFields(id, { notify_time: notifyTime });
}

async function setBaseCurrency(id, ccy) {
  return updateFields(id, { base_currency: ccy });
}

async function setName(id, name) {
  return updateFields(id, { name });
}

async function setTimezone(id, tz) {
  return updateFields(id, { timezone: tz });
}

async function setPendingDelete(id, value) {
  return updateFields(id, { pending_delete: value });
}

async function setFetchEnabled(id, enabled) {
  return updateFields(id, { fetch_enabled: enabled });
}

async function markFetched(id, at) {
  return updateFields(id, { last_fetch_at: at });
}

async function markNotified(id, at) {
  return updateFields(id, { last_notify_at: at });
}

async function stopAll(id) {
  return updateFields(id, {
    fetch_enabled: false,
    notify_mode: "stopped",
  });
}

async function deleteUser(id) {
  await db.query("DELETE FROM users WHERE id = $1", [id]);
}

function decryptToken(user) {
  return crypto.decrypt(user.tokenEnc);
}

module.exports = {
  findByTelegramId,
  findById,
  listAll,
  upsert,
  updateFields,
  setNotifyMode,
  setNotifyTime,
  setBaseCurrency,
  setName,
  setTimezone,
  setPendingDelete,
  setFetchEnabled,
  markFetched,
  markNotified,
  stopAll,
  deleteUser,
  decryptToken,
};
