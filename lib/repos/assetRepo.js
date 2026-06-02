const db = require("../db");

async function get(key) {
  const { rows } = await db.query(
    `SELECT file_id, source_mtime_ms FROM bot_assets WHERE key = $1`,
    [key],
  );
  if (!rows.length) return null;
  return {
    fileId: rows[0].file_id,
    sourceMtimeMs: rows[0].source_mtime_ms != null ? Number(rows[0].source_mtime_ms) : null,
  };
}

async function put(key, fileId, sourceMtimeMs) {
  await db.query(
    `INSERT INTO bot_assets (key, file_id, source_mtime_ms, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (key) DO UPDATE SET
       file_id = EXCLUDED.file_id,
       source_mtime_ms = EXCLUDED.source_mtime_ms,
       updated_at = now()`,
    [key, fileId, sourceMtimeMs ?? null],
  );
}

module.exports = { get, put };
