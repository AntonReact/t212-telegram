const db = require("../db");

async function upsertSchedule(id, exchangeName, events) {
  await db.query(
    `INSERT INTO market_schedules (id, exchange_name, events, refreshed_at)
     VALUES ($1, $2, $3::jsonb, now())
     ON CONFLICT (id) DO UPDATE SET
       exchange_name = EXCLUDED.exchange_name,
       events = EXCLUDED.events,
       refreshed_at = now()`,
    [id, exchangeName, JSON.stringify(events)],
  );
}

async function upsertInstrument(ticker, workingScheduleId) {
  await db.query(
    `INSERT INTO instruments (ticker, working_schedule_id, refreshed_at)
     VALUES ($1, $2, now())
     ON CONFLICT (ticker) DO UPDATE SET
       working_schedule_id = EXCLUDED.working_schedule_id,
       refreshed_at = now()`,
    [ticker, workingScheduleId],
  );
}

async function bulkUpsertInstruments(rows) {
  if (!rows.length) return;
  await db.withClient(async (c) => {
    await c.query("BEGIN");
    try {
      for (const r of rows) {
        await c.query(
          `INSERT INTO instruments (ticker, working_schedule_id, refreshed_at)
           VALUES ($1, $2, now())
           ON CONFLICT (ticker) DO UPDATE SET
             working_schedule_id = EXCLUDED.working_schedule_id,
             refreshed_at = now()`,
          [r.ticker, r.workingScheduleId],
        );
      }
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    }
  });
}

async function getSchedulesForTickers(tickers) {
  if (!tickers?.length) return new Map();
  const { rows } = await db.query(
    `SELECT i.ticker, i.working_schedule_id, m.exchange_name, m.events
     FROM instruments i
     LEFT JOIN market_schedules m ON m.id = i.working_schedule_id
     WHERE i.ticker = ANY($1::text[])`,
    [tickers],
  );
  const out = new Map();
  for (const r of rows) {
    out.set(r.ticker, {
      scheduleId: r.working_schedule_id,
      exchangeName: r.exchange_name,
      events: r.events,
    });
  }
  return out;
}

async function oldestRefresh() {
  const { rows } = await db.query(
    `SELECT MIN(refreshed_at) AS t FROM market_schedules`,
  );
  return rows[0]?.t || null;
}

module.exports = {
  upsertSchedule,
  upsertInstrument,
  bulkUpsertInstruments,
  getSchedulesForTickers,
  oldestRefresh,
};
