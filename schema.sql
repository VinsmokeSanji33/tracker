-- Progress on the 140 course tasks. One row per task you've touched.
CREATE TABLE IF NOT EXISTS task_progress (
  id          TEXT PRIMARY KEY,      -- e.g. F0.2
  status      TEXT NOT NULL,         -- open | active | blocked | done | skipped
  result      TEXT,                  -- the number this task produced
  tier        TEXT,                  -- tier actually claimed
  note        TEXT,
  done_at     TEXT,
  updated_at  TEXT NOT NULL
);

-- Gate passes. A gate is only passed when every exit condition holds AND the post is written.
CREATE TABLE IF NOT EXISTS gates (
  id          TEXT PRIMARY KEY,      -- e.g. F0
  passed_at   TEXT NOT NULL,
  post_url    TEXT,
  note        TEXT
);

CREATE TABLE IF NOT EXISTS blogs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  url         TEXT,
  milestone   TEXT,                  -- linked gate, or null for standalone
  status      TEXT NOT NULL,         -- idea | drafting | published
  summary     TEXT,
  published_at TEXT,
  created_at  TEXT NOT NULL
);

-- Anything learned outside the course.
CREATE TABLE IF NOT EXISTS learning (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  category    TEXT,                  -- free text: dsa, systems, reading, other
  url         TEXT,
  note        TEXT,
  status      TEXT NOT NULL,         -- queued | doing | done
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workouts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  date        TEXT NOT NULL,
  kind        TEXT NOT NULL,
  minutes     INTEGER,
  note        TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_workouts_date ON workouts(date DESC);
CREATE INDEX IF NOT EXISTS idx_blogs_status ON blogs(status);
CREATE INDEX IF NOT EXISTS idx_learning_status ON learning(status);
