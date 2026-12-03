-- Loopora persistent D1 storage. Records retain the existing JSON data contract.
CREATE TABLE IF NOT EXISTS app_records (
  collection TEXT NOT NULL CHECK (collection IN ('users','posts','comments','stories','conversations','notifications','bookmarkFolders','draftPosts','communities','adCampaigns','analyticsEvents')),
  id TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  owner_id TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS idx_app_records_owner ON app_records(collection, owner_id);
CREATE INDEX IF NOT EXISTS idx_app_records_updated ON app_records(collection, updated_at DESC);
CREATE TABLE IF NOT EXISTS app_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_app_sessions_expiry ON app_sessions(expires_at_ms);
CREATE TABLE IF NOT EXISTS app_admin_sessions (
  token_hash TEXT PRIMARY KEY,
  created_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS app_preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL CHECK (json_valid(value)),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS app_deleted_ids (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  deleted_at INTEGER NOT NULL,
  PRIMARY KEY (collection, id)
);
