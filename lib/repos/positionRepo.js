const db = require("../db");
const crypto = require("../crypto");

function rowToPosition(r) {
  return {
    id: Number(r.id),
    userId: Number(r.user_id),
    fetchedAt: r.fetched_at,
    ticker: r.ticker,
    name: r.name,
    currency: r.currency,
    value: crypto.decryptNumber(r.price_enc),
  };
}

async function insertSnapshot(userId, fetchedAt, positions) {
  if (!positions?.length) return;

  await db.withClient(async (client) => {
    await client.query("BEGIN");
    try {
      for (const p of positions) {
        const enc = crypto.encryptNumber(p.value);
        await client.query(
          `INSERT INTO positions (user_id, fetched_at, ticker, name, currency, price_enc)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (user_id, fetched_at, ticker) DO NOTHING`,
          [userId, fetchedAt, p.ticker, p.name, p.currency, enc],
        );
      }
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    }
  });
}

async function latestFetchTime(userId, beforeOrAt = null) {
  const params = [userId];
  let sql = "SELECT MAX(fetched_at) AS t FROM positions WHERE user_id = $1";
  if (beforeOrAt) {
    sql += " AND fetched_at <= $2";
    params.push(beforeOrAt);
  }
  const { rows } = await db.query(sql, params);
  return rows[0]?.t || null;
}

async function snapshotAt(userId, fetchedAt) {
  const { rows } = await db.query(
    `SELECT * FROM positions WHERE user_id = $1 AND fetched_at = $2`,
    [userId, fetchedAt],
  );
  return rows.map(rowToPosition);
}

async function snapshotOnOrBefore(userId, ts) {
  const t = await latestFetchTime(userId, ts);
  if (!t) return null;
  return { fetchedAt: t, rows: await snapshotAt(userId, t) };
}

async function firstSnapshotOnOrAfter(userId, ts) {
  const { rows } = await db.query(
    `SELECT MIN(fetched_at) AS t FROM positions
     WHERE user_id = $1 AND fetched_at >= $2`,
    [userId, ts],
  );
  const t = rows[0]?.t;
  if (!t) return null;
  return { fetchedAt: t, rows: await snapshotAt(userId, t) };
}

async function latestSnapshot(userId) {
  const t = await latestFetchTime(userId);
  if (!t) return null;
  return { fetchedAt: t, rows: await snapshotAt(userId, t) };
}

async function snapshotForDay(userId, dayStartUtc, dayEndUtc) {
  const { rows } = await db.query(
    `SELECT MAX(fetched_at) AS t FROM positions
     WHERE user_id = $1 AND fetched_at >= $2 AND fetched_at < $3`,
    [userId, dayStartUtc, dayEndUtc],
  );
  const t = rows[0]?.t;
  if (!t) return null;
  return { fetchedAt: t, rows: await snapshotAt(userId, t) };
}

async function allSnapshots(userId) {
  const { rows } = await db.query(
    `SELECT * FROM positions WHERE user_id = $1 ORDER BY fetched_at ASC, ticker ASC`,
    [userId],
  );
  return rows.map(rowToPosition);
}

module.exports = {
  insertSnapshot,
  latestFetchTime,
  snapshotAt,
  snapshotOnOrBefore,
  firstSnapshotOnOrAfter,
  latestSnapshot,
  snapshotForDay,
  allSnapshots,
};
