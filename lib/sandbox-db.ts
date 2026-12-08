import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbCache = new Map<string, DatabaseSync>();

/** Resolve the active SQLite database path for the Speaking Coach sandbox. */
export function getSandboxDbPath(): string {
  const configured = process.env.SCENARIO_DB_PATH?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), '.scenario-data', '06-speaking-coach.sqlite');
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS practice_progress (
      record_id TEXT PRIMARY KEY,
      participant_id TEXT NOT NULL,
      confirmation_id TEXT NOT NULL,
      lesson_id TEXT NOT NULL,
      phrase_id TEXT NOT NULL,
      self_rating TEXT NOT NULL,
      revision TEXT NOT NULL,
      source TEXT NOT NULL,
      sandbox_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(participant_id, confirmation_id)
    );
    CREATE INDEX IF NOT EXISTS idx_practice_progress_participant
      ON practice_progress(participant_id, created_at DESC);
  `);
}

/** Return a cached SQLite connection keyed by resolved database path. */
export function getSandboxDb(): DatabaseSync {
  const dbPath = getSandboxDbPath();
  const existing = dbCache.get(dbPath);
  if (existing) {
    return existing;
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  initializeSchema(db);
  dbCache.set(dbPath, db);
  return db;
}

/** Execute a write operation inside a SQLite BEGIN IMMEDIATE transaction. */
export function withImmediateTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getSandboxDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(db);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors after failed commit/statement.
    }
    throw error;
  }
}
