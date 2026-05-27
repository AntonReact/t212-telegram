CREATE TABLE IF NOT EXISTS users (
  id               BIGSERIAL PRIMARY KEY,
  telegram_id      BIGINT UNIQUE NOT NULL,
  telegram_chat_id BIGINT NOT NULL,
  name             TEXT,
  t212_token_enc   BYTEA NOT NULL,
  base_currency    CHAR(3) NOT NULL DEFAULT 'EUR',
  fetch_time       TIME NOT NULL DEFAULT '17:00',
  notify_time      TIME NOT NULL DEFAULT '17:00',
  notify_mode      TEXT NOT NULL DEFAULT 'daily'
                   CHECK (notify_mode IN ('daily','weekly','monthly','stopped')),
  fetch_enabled    BOOLEAN NOT NULL DEFAULT true,
  pending_delete   BOOLEAN NOT NULL DEFAULT false,
  last_fetch_at    TIMESTAMPTZ,
  last_notify_at   TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS positions (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fetched_at  TIMESTAMPTZ NOT NULL,
  ticker      TEXT NOT NULL,
  name        TEXT,
  currency    CHAR(3) NOT NULL,
  price_enc   BYTEA NOT NULL,
  UNIQUE (user_id, fetched_at, ticker)
);

CREATE INDEX IF NOT EXISTS positions_user_time_idx
  ON positions (user_id, fetched_at DESC);

CREATE TABLE IF NOT EXISTS fx_rates (
  date  DATE     NOT NULL,
  base  CHAR(3)  NOT NULL,
  quote CHAR(3)  NOT NULL,
  rate  NUMERIC(18,8) NOT NULL,
  PRIMARY KEY (date, base, quote)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id       BIGSERIAL PRIMARY KEY,
  user_id  BIGINT REFERENCES users(id) ON DELETE CASCADE,
  kind     TEXT NOT NULL,
  payload  JSONB,
  at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_user_time_idx
  ON audit_log (user_id, at DESC);
