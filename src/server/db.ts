import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config.js';

const dbDirectory = path.dirname(config.dbPath);
fs.mkdirSync(dbDirectory, { recursive: true });

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS calls (
    id TEXT PRIMARY KEY,
    room_name TEXT NOT NULL,
    caller TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at TEXT NOT NULL,
    answered_at TEXT,
    ended_at TEXT,
    livekit_token TEXT,
    livekit_url TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_calls_status ON calls(status);
  CREATE INDEX IF NOT EXISTS idx_calls_started_at ON calls(started_at DESC);

  CREATE TABLE IF NOT EXISTS transcripts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    call_id TEXT NOT NULL,
    speaker TEXT NOT NULL,
    text TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    is_final INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY(call_id) REFERENCES calls(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_transcripts_call_id ON transcripts(call_id, timestamp ASC);
`);