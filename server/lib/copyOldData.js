import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { checkKey } from '../db.js';

/* Moves the data of the first version, an SQLite file plus voice files, into PostgreSQL.
   Encrypted values are copied as they are. The old files are only read, never changed. */

const date = ms => new Date(ms);

/** Returns how much was copied, or null when there was nothing to copy. */
export async function copyOldData(folder, db, vault) {
  const file = path.join(folder, 'infopad.db');
  if (!existsSync(file)) return null;
  if (await db.get('SELECT 1 FROM users LIMIT 1')) return null; // already in use: never mix two sets of data

  const old = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = table => old.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();
    const [key] = rows('key_check');
    try {
      vault.open(key.sealed, 'key-check');
    } catch {
      throw new Error('DATA_KEY in .env does not match your saved notes. Restore the original .env.');
    }
    const users = rows('users');
    const categories = rows('categories');
    const notes = rows('notes');
    const clips = rows('voice_clips');

    await db.transaction(async tx => {
      for (const u of users) {
        await tx.run('INSERT INTO users (id, username, mobile, password_hash, created_at) VALUES ($1, $2, $3, $4, $5)',
          u.id, u.username, Buffer.from(u.mobile), u.password_hash, date(u.created_at));
      }
      for (const s of rows('sessions')) {
        await tx.run('INSERT INTO sessions (token_hash, user_id, remember, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)',
          s.token_hash, s.user_id, !!s.remember, date(s.created_at), date(s.expires_at));
      }
      for (const a of rows('login_attempts')) {
        await tx.run('INSERT INTO login_attempts (username, failed, locked_until, updated_at) VALUES ($1, $2, $3, $4)',
          a.username, a.failed, a.locked_until ? date(a.locked_until) : null, date(a.updated_at));
      }
      for (const e of rows('security_events')) {
        await tx.run('INSERT INTO security_events (at, event, user_id, ip) VALUES ($1, $2, $3, $4)', date(e.at), e.event, e.user_id, e.ip);
      }
      // Parents may come after their children in the old table, so they are linked once all rows exist.
      for (const c of categories) {
        await tx.run('INSERT INTO categories (id, user_id, parent_id, name, name_key, color, created_at) VALUES ($1, $2, $1, $3, $4, $5, $6)',
          c.id, c.user_id, c.name, c.name_key, c.color, date(c.created_at));
      }
      for (const c of categories) await tx.run('UPDATE categories SET parent_id = $2 WHERE id = $1', c.id, c.parent_id);
      for (const n of notes) {
        await tx.run('INSERT INTO notes (id, user_id, category_id, content, created_at) VALUES ($1, $2, $3, $4, $5)',
          n.id, n.user_id, n.category_id, Buffer.from(n.content), date(n.created_at));
      }
      for (const v of clips) {
        await tx.run('INSERT INTO voice_clips (id, note_id, mime, duration, peaks, size, audio, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
          v.id, v.note_id, v.mime, v.duration, v.peaks, v.size, readFileSync(path.join(folder, 'voices', v.id)), date(v.created_at));
      }
    });
    await checkKey(db, vault);
    return { accounts: users.length, categories: categories.length, notes: notes.length, voices: clips.length };
  } finally {
    old.close();
  }
}
