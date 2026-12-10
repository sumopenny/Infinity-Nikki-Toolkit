CREATE TABLE api_access_logs (
  id INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL,
  route TEXT NOT NULL,
  method TEXT NOT NULL,
  status INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  origin TEXT,
  referer TEXT
);
CREATE INDEX api_access_logs_created_at ON api_access_logs(created_at);
