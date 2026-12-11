import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openDb(filePath = ':memory:') {
  if (filePath !== ':memory:') {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const db = new DatabaseSync(filePath);

  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS url_scans (
      id         TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      input      TEXT NOT NULL,
      score      INTEGER NOT NULL,
      label      TEXT NOT NULL,
      reasons    TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ai_score   INTEGER,
      ai_verdict TEXT
    );

    CREATE TABLE IF NOT EXISTS sms_scans (
      id         TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      input      TEXT NOT NULL,
      score      INTEGER NOT NULL,
      label      TEXT NOT NULL,
      reasons    TEXT NOT NULL,
      links      TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ai_score   INTEGER,
      ai_verdict TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_url_scans_user ON url_scans(user_id);
    CREATE INDEX IF NOT EXISTS idx_sms_scans_user ON sms_scans(user_id);
  `);

  for (const table of ['url_scans', 'sms_scans']) {
    const columns = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!columns.includes('ai_score')) db.exec(`ALTER TABLE ${table} ADD COLUMN ai_score INTEGER`);
    if (!columns.includes('ai_verdict')) db.exec(`ALTER TABLE ${table} ADD COLUMN ai_verdict TEXT`);
  }

  return db;
}