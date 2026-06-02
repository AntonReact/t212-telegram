CREATE TABLE IF NOT EXISTS bot_assets (
  key             TEXT PRIMARY KEY,
  file_id         TEXT NOT NULL,
  source_mtime_ms BIGINT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
