-- One anonymous line per arcade game. The random id keeps storage order from
-- showing which games were played one after another.
CREATE TABLE IF NOT EXISTS plays (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (hex(randomblob(8))),
  day TEXT NOT NULL,
  game TEXT NOT NULL,
  mode TEXT NOT NULL,
  players INTEGER NOT NULL,
  input TEXT NOT NULL,
  seconds INTEGER NOT NULL,
  finished INTEGER NOT NULL,
  score INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS plays_day ON plays(day);
