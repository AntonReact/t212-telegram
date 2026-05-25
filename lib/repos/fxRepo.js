const db = require("../db");

async function get(date, base, quote) {
  const { rows } = await db.query(
    `SELECT rate FROM fx_rates WHERE date = $1 AND base = $2 AND quote = $3`,
    [date, base, quote],
  );
  return rows[0] ? Number(rows[0].rate) : null;
}

async function put(date, base, quote, rate) {
  await db.query(
    `INSERT INTO fx_rates (date, base, quote, rate)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (date, base, quote) DO UPDATE SET rate = EXCLUDED.rate`,
    [date, base, quote, rate],
  );
}

module.exports = { get, put };
