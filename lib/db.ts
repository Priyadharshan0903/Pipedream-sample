import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

/**
 * Local SQLite persistence.
 *
 * IMPORTANT: this database stores POINTERS ONLY. Pipedream holds all
 * third-party credentials. There is deliberately no token column and no
 * encryption helper — if you find yourself adding one, the architecture has
 * been misread. We keep account_id / auth_provision_id (both the same apn_…
 * value), app_slug, external_user_id, status, connected_at.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "playground.sqlite");

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  _db = db;
  return db;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Pointers to accounts that live in Pipedream. No credentials here.
    CREATE TABLE IF NOT EXISTS accounts (
      -- The Pipedream account id (apn_…). This same value IS the
      -- auth_provision_id used to fill an 'app' prop; there is no separate
      -- auth_provision_id field on the API. Stored once, meant both ways.
      id               TEXT PRIMARY KEY,
      external_user_id TEXT NOT NULL,
      app_slug         TEXT NOT NULL,
      app_name         TEXT,
      app_img          TEXT,
      status           TEXT NOT NULL,           -- healthy | unhealthy | dead
      connected_at     TEXT,                    -- ISO 8601 (Pipedream createdAt)
      updated_at       TEXT,                    -- ISO 8601
      first_seen_at    TEXT NOT NULL            -- when we first synced it locally
    );

    CREATE INDEX IF NOT EXISTS idx_accounts_user
      ON accounts (external_user_id);

    -- Every action run, saved so it can be re-run and diffed.
    CREATE TABLE IF NOT EXISTS runs (
      id                TEXT PRIMARY KEY,
      external_user_id  TEXT NOT NULL,
      component_key     TEXT NOT NULL,
      component_version TEXT,
      configured_props  TEXT NOT NULL,          -- JSON: the exact configured_props sent
      status            TEXT NOT NULL,           -- ok | failed
      duration_ms       INTEGER NOT NULL,
      result            TEXT NOT NULL,           -- JSON: the full RunResult
      label             TEXT,                    -- e.g. "run-twice a/b", "rerun"
      created_at        TEXT NOT NULL            -- ISO 8601
    );

    CREATE INDEX IF NOT EXISTS idx_runs_user_key
      ON runs (external_user_id, component_key, created_at);

    -- A markdown scratchpad per component (per user). What I learned, what
    -- surprised me, what was confusing.
    CREATE TABLE IF NOT EXISTS notebooks (
      external_user_id TEXT NOT NULL,
      component_key    TEXT NOT NULL,
      content          TEXT NOT NULL DEFAULT '',
      updated_at       TEXT NOT NULL,
      PRIMARY KEY (external_user_id, component_key)
    );
  `);
}
