-- Ask Seakings memory. No names, phone numbers or email addresses are stored.
-- taste_notes: one small JSON note of tastes per person, shared by their devices.
CREATE TABLE IF NOT EXISTS taste_notes (
  id TEXT PRIMARY KEY,
  note TEXT NOT NULL DEFAULT '{}',
  code TEXT UNIQUE,
  seen INTEGER NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS taste_notes_seen ON taste_notes(seen);
-- visitors: one row per browser. id is a SHA-256 hash of the random token the browser keeps.
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL,
  folded INTEGER NOT NULL DEFAULT 0,
  seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS visitors_note ON visitors(note_id);
CREATE INDEX IF NOT EXISTS visitors_seen ON visitors(seen);
-- chat_turns: recent messages, deleted after 30 days.
CREATE TABLE IF NOT EXISTS chat_turns (
  visitor TEXT NOT NULL,
  at INTEGER NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content TEXT NOT NULL,
  facts TEXT
);
CREATE INDEX IF NOT EXISTS chat_turns_visitor ON chat_turns(visitor, at);
CREATE INDEX IF NOT EXISTS chat_turns_at ON chat_turns(at);
