CREATE TABLE IF NOT EXISTS market_schedules (
  id           INTEGER PRIMARY KEY,
  exchange_name TEXT,
  events       JSONB NOT NULL,
  refreshed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS instruments (
  ticker              TEXT PRIMARY KEY,
  working_schedule_id INTEGER,
  refreshed_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS instruments_schedule_idx
  ON instruments (working_schedule_id);
