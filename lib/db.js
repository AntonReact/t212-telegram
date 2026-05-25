const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

let pool;

function init(config) {
  if (pool) return pool;
  pool = new Pool(config);
  pool.on("error", (err) => console.error("[pg] idle client error:", err.message));
  return pool;
}

function getPool() {
  if (!pool) throw new Error("DB pool not initialized. Call init(config) first.");
  return pool;
}

function query(text, params) {
  return getPool().query(text, params);
}

async function withClient(fn) {
  const client = await getPool().connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

async function migrate(migrationsDir) {
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const files = fs.readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const { rows } = await query(
      "SELECT 1 FROM schema_migrations WHERE name = $1",
      [file],
    );
    if (rows.length) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    console.log(`[migrate] applying ${file}`);
    await withClient(async (c) => {
      await c.query("BEGIN");
      try {
        await c.query(sql);
        await c.query("INSERT INTO schema_migrations(name) VALUES($1)", [file]);
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      }
    });
  }
}

async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { init, getPool, query, withClient, migrate, close };
