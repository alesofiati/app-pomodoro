CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL            -- JSON do valor
);

CREATE TABLE sessions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  mode         TEXT NOT NULL CHECK (mode IN ('focus','short','long')),
  planned_sec  INTEGER NOT NULL,  -- duração configurada
  actual_sec   INTEGER NOT NULL,  -- tempo realmente corrido
  status       TEXT NOT NULL CHECK (status IN ('completed','skipped','reset')),
  started_at   TEXT NOT NULL,     -- ISO 8601 em UTC
  ended_at     TEXT NOT NULL,
  local_date   TEXT NOT NULL      -- AAAA-MM-DD no fuso do usuário
);
CREATE INDEX idx_sessions_date ON sessions(local_date, mode, status);

CREATE TABLE window_state (
  name TEXT PRIMARY KEY,           -- 'main' ou 'badge'
  x INTEGER, y INTEGER
);
