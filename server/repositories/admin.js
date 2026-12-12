import { TRASH_DAYS } from '../../shared/rules.js';
import { hashToken, newToken } from '../lib/crypto.js';

const MINUTE = 60_000;
const IDLE = 30 * MINUTE;
const LONGEST = 8 * 60 * MINUTE;
const REMEMBERED = 30 * 24 * 60 * MINUTE;
const PAGE = 50;

const date = ms => new Date(ms);
const FROM = 'CURRENT_DATE - ($1::int - 1)';
// Sample data would distort the numbers.
const PEOPLE = "(SELECT id, username, created_at FROM users WHERE username <> 'demo')";
const ALL_NOTES = `(SELECT n.* FROM notes n JOIN ${PEOPLE} u ON u.id = n.user_id)`;
const NOTES = `(SELECT * FROM ${ALL_NOTES} a WHERE deleted_at IS NULL)`; // notes in Trash are counted separately
const CATEGORIES = `(SELECT c.* FROM categories c JOIN ${PEOPLE} u ON u.id = c.user_id)`;
const VOICES = `(SELECT v.id, v.created_at, n.user_id FROM voice_clips v JOIN ${NOTES} n ON n.id = v.note_id)`;

/**
 * The one super admin, and the numbers on the dashboard.
 * Usernames and join dates are the only details about a person that may leave this file. Everything else is a total.
 */
export function adminRepository(db) {
  return {
    find: () => db.get('SELECT username, password_hash FROM super_admin'),

    /** Returns false when there already is a super admin. */
    create: async (username, passwordHash) =>
      !!(await db.run('INSERT INTO super_admin (username, password_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING', username, passwordHash)),

    /** A new login also ends every session and forgets every device. */
    replace: (username, passwordHash) => db.transaction(async tx => {
      await tx.run('DELETE FROM admin_sessions');
      await tx.run('DELETE FROM admin_devices');
      return !!(await tx.run('UPDATE super_admin SET username = $1, password_hash = $2, created_at = now()', username, passwordHash));
    }),

    async startSession() {
      const token = newToken();
      const now = Date.now();
      await db.run('INSERT INTO admin_sessions (token_hash, created_at, expires_at) VALUES ($1, $2, $3)', hashToken(token), date(now), date(now + IDLE));
      return token;
    },
    /** Finding a session also keeps it alive: for 30 minutes more, and 8 hours in all. */
    findSession: token => db.get(`UPDATE admin_sessions SET expires_at = LEAST($2::timestamptz, created_at + $3 * interval '1 millisecond')
      WHERE token_hash = $1 AND expires_at > $4
      RETURNING (SELECT username FROM super_admin) AS username`, hashToken(token), date(Date.now() + IDLE), LONGEST, date(Date.now())),
    endSession: token => db.run('DELETE FROM admin_sessions WHERE token_hash = $1', hashToken(token)),

    async rememberDevice() {
      const token = newToken();
      await db.run('INSERT INTO admin_devices (token_hash, expires_at) VALUES ($1, $2)', hashToken(token), date(Date.now() + REMEMBERED));
      return { token, maxAge: REMEMBERED };
    },
    knowsDevice: async token => !!(await db.get('SELECT 1 FROM admin_devices WHERE token_hash = $1 AND expires_at > now()', hashToken(token))),
    forgetDevice: token => db.run('DELETE FROM admin_devices WHERE token_hash = $1', hashToken(token)),

    async cleanUp() {
      await db.run('DELETE FROM admin_sessions WHERE expires_at <= now()');
      await db.run('DELETE FROM admin_devices WHERE expires_at <= now()');
    },

    /** Everything on the dashboard except the list of users, for the last `days` days. */
    async overview(days) {
      const perDay = rows => db.all(`SELECT d::date::text AS day, COUNT(t.id)::int AS count
        FROM generate_series(${FROM}, CURRENT_DATE, interval '1 day') AS d
        LEFT JOIN ${rows} t ON t.created_at >= d AND t.created_at < d + interval '1 day'
        GROUP BY d ORDER BY d`, days);

      const totals = await db.get(`SELECT
        (SELECT COUNT(*) FROM ${PEOPLE} t)::int AS users,
        (SELECT COUNT(*) FROM ${NOTES} t)::int AS notes,
        (SELECT COUNT(*) FROM ${CATEGORIES} t)::int AS categories,
        (SELECT COUNT(*) FROM ${VOICES} t)::int AS voices`);

      // Counts people, not uses. Active means logged in, or saved anything, in the period.
      const people = await db.get(`WITH
        n AS (SELECT * FROM ${NOTES} t WHERE created_at >= ${FROM}),
        c AS (SELECT user_id FROM ${CATEGORIES} t WHERE created_at >= ${FROM}),
        v AS (SELECT user_id FROM ${VOICES} t WHERE created_at >= ${FROM}),
        l AS (SELECT e.user_id FROM security_events e JOIN ${PEOPLE} u ON u.id = e.user_id WHERE e.event = 'login' AND e.at >= ${FROM})
        SELECT
          (SELECT COUNT(*) FROM (SELECT user_id FROM n UNION SELECT user_id FROM c UNION SELECT user_id FROM v UNION SELECT user_id FROM l) a)::int AS active,
          (SELECT COUNT(DISTINCT user_id) FROM n)::int AS notes,
          (SELECT COUNT(DISTINCT user_id) FROM c)::int AS categories,
          (SELECT COUNT(DISTINCT user_id) FROM n WHERE has_checklist)::int AS checklists,
          (SELECT COUNT(DISTINCT user_id) FROM v)::int AS voice,
          (SELECT COUNT(DISTINCT user_id) FROM n WHERE invites > 0)::int AS sharing`, days);

      const sharing = await db.get(`SELECT
        (SELECT COUNT(*) FROM ${NOTES} t WHERE created_at >= ${FROM} AND invites > 0)::int AS notes,
        (SELECT COALESCE(SUM(invites), 0) FROM ${NOTES} t WHERE created_at >= ${FROM})::int AS invites,
        (SELECT COALESCE(SUM(uses), 0) FROM usage_daily WHERE feature = 'gmail' AND day >= ${FROM})::int AS gmail,
        (SELECT COALESCE(SUM(uses), 0) FROM usage_daily WHERE feature = 'copy' AND day >= ${FROM})::int AS copy`, days);

      // The daily totals stay when notes are removed for good, so they give the all-time number.
      const deleted = await db.get(`SELECT
        (SELECT COALESCE(SUM(uses), 0) FROM usage_daily WHERE feature = 'note_deleted' AND day >= ${FROM})::int AS period,
        (SELECT COALESCE(SUM(uses), 0) FROM usage_daily WHERE feature = 'note_deleted')::int AS ever,
        (SELECT COUNT(*) FROM ${ALL_NOTES} t WHERE deleted_at > now() - interval '${TRASH_DAYS} days')::int AS "inTrash"`, days);
      const reminders = await db.get(`SELECT COUNT(*)::int AS set, (COUNT(*) FILTER (WHERE remind_at > now()))::int AS upcoming
        FROM ${NOTES} t WHERE remind_at IS NOT NULL`);

      const signIns = await db.all("SELECT at, event FROM security_events WHERE event LIKE 'admin\\_login%' ORDER BY at DESC, id DESC LIMIT 8");
      const { active, ...features } = people;
      return {
        totals, active, features, sharing, deleted, reminders,
        newUsers: await perDay(PEOPLE), newNotes: await perDay(NOTES),
        signIns: signIns.map(e => ({ at: e.at.getTime(), result: e.event.replace(/^admin_login_?/, '') || 'ok' })),
      };
    },

    /** Newest first. `found` is how many match the search, `total` how many there are. */
    async users(search, page) {
      const { found, total } = await db.get(`SELECT (COUNT(*) FILTER (WHERE position($1 in username) > 0))::int AS found, COUNT(*)::int AS total FROM ${PEOPLE} t`, search);
      const rows = await db.all(`SELECT username, created_at FROM ${PEOPLE} t WHERE position($1 in username) > 0
        ORDER BY created_at DESC, username LIMIT ${PAGE} OFFSET $2`, search, (page - 1) * PAGE);
      return { users: rows.map(u => ({ username: u.username, joined: u.created_at.getTime() })), found, total, pages: Math.max(1, Math.ceil(found / PAGE)) };
    },
  };
}
