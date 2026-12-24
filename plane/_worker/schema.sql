CREATE TABLE IF NOT EXISTS runs (
  run TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('story','endless')),
  started INTEGER NOT NULL,
  player TEXT,
  nickname TEXT,
  score INTEGER CHECK (score IS NULL OR score > 0),
  frames INTEGER,
  posted INTEGER
);
CREATE INDEX IF NOT EXISTS runs_by_mode_time ON runs(mode, posted);
CREATE INDEX IF NOT EXISTS runs_open ON runs(started) WHERE posted IS NULL;
