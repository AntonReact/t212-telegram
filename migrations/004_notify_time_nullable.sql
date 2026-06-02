-- NULL notify_time means "auto" — notify after all positions' markets are closed.
ALTER TABLE users ALTER COLUMN notify_time DROP NOT NULL;
