CREATE TABLE IF NOT EXISTS runs (
  run TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('speed','marathon')),
  player TEXT NOT NULL,
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score > 0),
  posted INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS runs_by_mode_time ON runs(mode, posted);
