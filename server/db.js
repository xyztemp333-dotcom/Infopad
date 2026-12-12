import pg from 'pg';

/* Append new migrations, never edit old ones. schema_migrations records which have run. */
const MIGRATIONS = [
  `
  CREATE TABLE users (
    id            uuid PRIMARY KEY,
    username      text NOT NULL UNIQUE,
    mobile        bytea NOT NULL,            -- encrypted
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL
  );

  CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    remember   boolean NOT NULL,
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  -- Kept for unknown usernames too, so a lockout does not reveal which accounts exist.
  CREATE TABLE login_attempts (
    username     text PRIMARY KEY,
    failed       integer NOT NULL,
    locked_until timestamptz,
    updated_at   timestamptz NOT NULL
  );

  CREATE TABLE security_events (
    id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at      timestamptz NOT NULL,
    event   text NOT NULL,
    user_id uuid,
    ip      text
  );

  -- seq keeps rows made in the same millisecond in order.
  CREATE TABLE categories (
    id         uuid PRIMARY KEY,
    user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id  uuid REFERENCES categories(id),
    name       text NOT NULL,
    name_key   text NOT NULL,
    color      integer NOT NULL,
    created_at timestamptz NOT NULL,
    seq        bigint GENERATED ALWAYS AS IDENTITY
  );
  CREATE UNIQUE INDEX categories_top ON categories(user_id, name_key) WHERE parent_id IS NULL;
  CREATE UNIQUE INDEX categories_sub ON categories(user_id, parent_id, name_key) WHERE parent_id IS NOT NULL;

  CREATE TABLE notes (
    id          uuid PRIMARY KEY,
    user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES categories(id),
    content     bytea NOT NULL,              -- encrypted JSON: title, text, html, collaborators
    created_at  timestamptz NOT NULL,
    seq         bigint GENERATED ALWAYS AS IDENTITY
  );
  CREATE INDEX notes_user ON notes(user_id, created_at);

  CREATE TABLE voice_clips (
    id         uuid PRIMARY KEY,
    note_id    uuid NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    mime       text NOT NULL,
    duration   double precision NOT NULL,
    peaks      jsonb NOT NULL,
    size       integer NOT NULL,
    audio      bytea NOT NULL,               -- encrypted
    created_at timestamptz NOT NULL,
    seq        bigint GENERATED ALWAYS AS IDENTITY
  );
  ALTER TABLE voice_clips ALTER COLUMN audio SET STORAGE EXTERNAL; -- encrypted bytes do not compress
  CREATE INDEX voice_clips_note ON voice_clips(note_id);

  CREATE TABLE key_check (sealed bytea NOT NULL);
  `,
  `
  -- The primary key allows one value only, so there can never be a second super admin.
  CREATE TABLE super_admin (
    only_one      boolean PRIMARY KEY DEFAULT true CHECK (only_one),
    username      text NOT NULL,
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
  );

  CREATE TABLE admin_sessions (
    token_hash text PRIMARY KEY,
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL
  );
  -- Browsers where the super admin ticked "Remember this device".
  CREATE TABLE admin_devices (
    token_hash text PRIMARY KEY,
    expires_at timestamptz NOT NULL
  );

  -- For the dashboard. Worked out from the encrypted note, empty until then.
  ALTER TABLE notes ADD COLUMN has_checklist boolean, ADD COLUMN invites integer;

  -- Daily totals only. Who did it is deliberately not stored.
  CREATE TABLE usage_daily (
    day     date NOT NULL,
    feature text NOT NULL,
    uses    bigint NOT NULL,
    PRIMARY KEY (day, feature)
  );

  CREATE INDEX users_created ON users(created_at);
  CREATE INDEX notes_created ON notes(created_at);
  CREATE INDEX security_events_at ON security_events(at);
  `,
  `
  -- version goes up with every save, so an editor that is out of date cannot overwrite newer text.
  -- A note with deleted_at is in Trash. Reminder times are readable, because the reminder totals need them.
  ALTER TABLE notes
    ADD COLUMN version integer NOT NULL DEFAULT 1,
    ADD COLUMN updated_at timestamptz,
    ADD COLUMN remind_at timestamptz,
    ADD COLUMN reminder_read_at timestamptz,
    ADD COLUMN deleted_at timestamptz;
  CREATE INDEX notes_deleted ON notes(deleted_at) WHERE deleted_at IS NOT NULL;
  `,
];

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/** Values always travel separately from the SQL, as $1, $2 and so on. */
const helpers = client => ({
  all: async (sql, ...values) => (await client.query(sql, values)).rows,
  get: async (sql, ...values) => (await client.query(sql, values)).rows[0],
  run: async (sql, ...values) => (await client.query(sql, values)).rowCount,
});

/** Connects and brings the tables up to date. `schema` lets the tests use tables of their own. */
export async function openDatabase(url, { schema = 'public' } = {}) {
  const pool = new pg.Pool({
    connectionString: url,
    ssl: LOCAL.includes(new URL(url).hostname) ? false : { rejectUnauthorized: true }, // encrypted and verified when it leaves this computer
    options: `-c search_path=${schema}`,
    max: 5, // each connection costs memory
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
  });
  pool.on('error', error => console.error(`Database connection lost: ${error.message}`)); // the next query opens a new one

  const db = {
    ...helpers(pool),
    /** Runs `work(tx)` fully or not at all. Use only `tx` inside it. */
    async transaction(work) {
      const client = await pool.connect();
      let broken = false;
      try {
        await client.query('BEGIN');
        const result = await work(helpers(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => { broken = true; });
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };

  try {
    await migrate(db);
  } catch (error) {
    await db.close();
    throw error;
  }
  return db;
}

const migrate = db => db.transaction(async tx => {
  await tx.run("SELECT pg_advisory_xact_lock(hashtext('infopad-migrate'))"); // two servers starting at once take turns
  await tx.run('CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const { done } = await tx.get('SELECT COUNT(*)::int AS done FROM schema_migrations');
  for (let i = done; i < MIGRATIONS.length; i++) {
    await tx.run(MIGRATIONS[i]);
    await tx.run('INSERT INTO schema_migrations (version) VALUES ($1)', i + 1);
  }
});

/** Makes one person's changes take turns, so limits and name checks hold when requests arrive together. */
export const lockUser = (tx, userId) => tx.run('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', userId);

/** Fails early when .env holds a different key than the one this database was written with. */
export async function checkKey(db, vault) {
  const row = await db.get('SELECT sealed FROM key_check');
  if (!row) return db.run('INSERT INTO key_check VALUES ($1)', vault.seal('infopad', 'key-check'));
  try {
    vault.open(row.sealed, 'key-check');
  } catch {
    throw new Error('DATA_KEY does not match this database. Restore the original .env.');
  }
}

export const isDuplicate = error => error.code === '23505';

/** A plain explanation when the database itself is the problem, otherwise null. */
export function explainDatabaseError({ code = '', message = '' }) {
  if (code === 'ECONNREFUSED' || code === '57P03') return 'PostgreSQL is not running. Start its service, then try again.';
  if (code === '28P01') return 'PostgreSQL did not accept the password.';
  if (/^(08|57P|53)/.test(code) || ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EPIPE'].includes(code) || /^(timeout exceeded|Connection terminated)/.test(message)) {
    return 'The connection to PostgreSQL was lost. Check that it is running, then try again.';
  }
  return null;
}
