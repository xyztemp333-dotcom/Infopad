import { randomUUID } from 'node:crypto';
import { hashToken, newToken } from '../lib/crypto.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_TRIES = 5;
const LOCK = 5 * MINUTE;
const FORGET_TRIES = 15 * MINUTE;
const REMEMBERED = 30 * DAY;
const IDLE = 12 * 60 * MINUTE; // without "keep me logged in"

const date = ms => new Date(ms);

/** Users, sessions, login attempts and the security log. */
export function accountsRepository(db, vault) {
  return {
    findUser: username => db.get('SELECT id, username, password_hash FROM users WHERE username = $1', username),

    async createUser({ username, mobile, passwordHash }) {
      const id = randomUUID();
      await db.run('INSERT INTO users (id, username, mobile, password_hash, created_at) VALUES ($1, $2, $3, $4, now())',
        id, username, vault.seal(mobile, `user:${id}:mobile`), passwordHash);
      return { id, username };
    },

    /**
     * Counts a try BEFORE the password is checked, and one at a time per username,
     * so parallel guesses cannot slip past the limit.
     * Returns { locked: secondsLeft } or { triesLeft }.
     */
    beginLogin: username => db.transaction(async tx => {
      await tx.run('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', `login:${username}`);
      const now = Date.now();
      const row = await tx.get('SELECT * FROM login_attempts WHERE username = $1', username);
      if (row?.locked_until > now) return { locked: Math.ceil((row.locked_until - now) / 1000) };
      const stale = !row || row.locked_until || now - row.updated_at > FORGET_TRIES;
      const failed = (stale ? 0 : row.failed) + 1;
      await tx.run(`INSERT INTO login_attempts (username, failed, locked_until, updated_at) VALUES ($1, $2, $3, $4)
        ON CONFLICT (username) DO UPDATE SET failed = excluded.failed, locked_until = excluded.locked_until, updated_at = excluded.updated_at`,
      username, failed, failed >= MAX_TRIES ? date(now + LOCK) : null, date(now));
      return { triesLeft: MAX_TRIES - failed, lockSeconds: LOCK / 1000 };
    }),
    loginSucceeded: username => db.run('DELETE FROM login_attempts WHERE username = $1', username),

    /** Returns the secret token for the cookie. Only its hash is stored. */
    async startSession(userId, remember) {
      const token = newToken();
      const now = Date.now();
      await db.run('INSERT INTO sessions (token_hash, user_id, remember, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)',
        hashToken(token), userId, remember, date(now), date(now + (remember ? REMEMBERED : IDLE)));
      return { token, maxAge: remember ? REMEMBERED : undefined };
    },

    async findSession(token) {
      const now = Date.now();
      const s = await db.get(`SELECT s.token_hash, s.remember, s.created_at, s.expires_at, u.id, u.username
        FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > $2`, hashToken(token), date(now));
      if (!s) return null;
      // A session without "keep me logged in" stays alive while it is used, for 30 days at most.
      if (!s.remember && s.expires_at - now < IDLE / 2) {
        await db.run('UPDATE sessions SET expires_at = $1 WHERE token_hash = $2', date(Math.min(now + IDLE, s.created_at.getTime() + REMEMBERED)), s.token_hash);
      }
      return { id: s.id, username: s.username };
    },
    endSession: token => db.run('DELETE FROM sessions WHERE token_hash = $1', hashToken(token)),

    log: (event, { userId = null, ip = null } = {}) =>
      db.run('INSERT INTO security_events (at, event, user_id, ip) VALUES (now(), $1, $2, $3)', event, userId, ip),

    async cleanUp() {
      const now = Date.now();
      await db.run('DELETE FROM sessions WHERE expires_at <= $1', date(now));
      await db.run('DELETE FROM login_attempts WHERE updated_at < $1', date(now - DAY));
      await db.run('DELETE FROM security_events WHERE at < $1', date(now - 90 * DAY));
    },
  };
}
