import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../lib/crypto.js';

/** A small folder in the format InfoPad used before PostgreSQL. */
export async function oldDataFolder(vault, password, audio) {
  const folder = mkdtempSync(path.join(tmpdir(), 'infopad-old-'));
  mkdirSync(path.join(folder, 'voices'));
  const db = new DatabaseSync(path.join(folder, 'infopad.db'));
  db.exec(`
    CREATE TABLE users (id TEXT, username TEXT, mobile BLOB, password_hash TEXT, created_at INTEGER);
    CREATE TABLE sessions (token_hash TEXT, user_id TEXT, remember INTEGER, created_at INTEGER, expires_at INTEGER);
    CREATE TABLE login_attempts (username TEXT, failed INTEGER, locked_until INTEGER, updated_at INTEGER);
    CREATE TABLE security_events (id INTEGER PRIMARY KEY, at INTEGER, event TEXT, user_id TEXT, ip TEXT);
    CREATE TABLE categories (id TEXT, user_id TEXT, parent_id TEXT, name TEXT, name_key TEXT, color INTEGER, created_at INTEGER);
    CREATE TABLE notes (id TEXT, user_id TEXT, category_id TEXT, content BLOB, created_at INTEGER);
    CREATE TABLE voice_clips (id TEXT, note_id TEXT, mime TEXT, duration REAL, peaks TEXT, size INTEGER, created_at INTEGER);
    CREATE TABLE key_check (sealed BLOB);
  `);
  const add = (table, ...values) => db.prepare(`INSERT INTO ${table} VALUES (${values.map(() => '?').join()})`).run(...values);
  const [user, trip, goa, first, second, voice] = Array.from({ length: 6 }, randomUUID);
  const now = Date.now();
  add('key_check', vault.seal('infopad', 'key-check'));
  add('users', user, 'old.user', vault.seal('9876501234', `user:${user}:mobile`), await hashPassword(password), now);
  add('sessions', 'ab'.repeat(32), user, 1, now, now + 60_000);
  add('login_attempts', 'someone', 1, 0, now);
  add('security_events', 1, now, 'login', user, '127.0.0.1');
  add('categories', goa, user, trip, 'Goa', 'goa', 0, now); // child before parent, on purpose
  add('categories', trip, user, null, 'Trip', 'trip', 0, now);
  for (const [id, title] of [[first, 'First'], [second, 'Second']]) {
    add('notes', id, user, goa, vault.seal(JSON.stringify({ title, text: '', html: '', collaborators: [] }), `note:${id}:content`), now);
  }
  add('voice_clips', voice, first, 'audio/wav', 1.5, JSON.stringify(Array(40).fill(0.5)), audio.length, now);
  writeFileSync(path.join(folder, 'voices', voice), vault.seal(audio, `voice:${voice}`));
  db.close();
  return { folder, remove: () => rmSync(folder, { recursive: true, force: true }) };
}
