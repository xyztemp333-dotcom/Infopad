import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { checkKey, explainDatabaseError, openDatabase } from './db.js';
import { askPassword } from './lib/askPassword.js';
import { copyOldData } from './lib/copyOldData.js';
import { createVault } from './lib/crypto.js';
import { ENV_FILE, OLD_DATA, ensureEnvFile, saveSetting } from './lib/env.js';

/* One-time setup: node --run db:create
   Creates a database for InfoPad and a login that has no rights over your other databases, then brings older data across.
   Your PostgreSQL admin password is used once and is not saved. */

const NAME = 'infopad'; // of both the database and its login
const host = process.env.PGHOST || 'localhost';
const port = Number(process.env.PGPORT || 5432);
const admin = process.env.PGUSER || 'postgres';

async function appIsRunning() {
  const answer = await fetch(`http://127.0.0.1:${process.env.API_PORT || 3001}/api/auth/me`, { signal: AbortSignal.timeout(1500) }).catch(() => null);
  return !!answer;
}

/** Creates or resets the InfoPad login and returns its connection address. */
async function prepareServer(password) {
  const client = new pg.Client({ host, port, user: admin, password, database: 'postgres', connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const existing = (await client.query('SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1', [NAME])).rows[0];
    if (existing && existing.owner !== NAME) {
      throw new Error(`A database called "${NAME}" already exists and belongs to "${existing.owner}". Rename or remove it first, so nothing in it is overwritten.`);
    }
    const secret = randomBytes(24).toString('base64url'); // letters, digits, - and _ only, so it is safe inside the quotes below
    // Keeps the new password out of PostgreSQL's log file.
    await client.query("SET log_statement = 'none'; SET log_min_error_statement = 'panic'; SET log_min_duration_statement = -1; SET password_encryption = 'scram-sha-256'");
    const { rowCount } = await client.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [NAME]);
    await client.query(`${rowCount ? 'ALTER' : 'CREATE'} ROLE ${NAME} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 20 PASSWORD '${secret}'`);
    if (!existing) await client.query(`CREATE DATABASE ${NAME} OWNER ${NAME} ENCODING 'UTF8' TEMPLATE template0`);
    await client.query(`REVOKE ALL ON DATABASE ${NAME} FROM PUBLIC`);
    return `postgresql://${NAME}:${secret}@${host}:${port}/${NAME}`;
  } finally {
    await client.end();
  }
}

async function connectAsAdmin() {
  if (process.env.PGPASSWORD) return prepareServer(process.env.PGPASSWORD);
  for (let triesLeft = 2; ; triesLeft--) {
    const password = await askPassword(`Password of the PostgreSQL user "${admin}" (nothing shows while you type): `);
    try {
      return await prepareServer(password);
    } catch (error) {
      if (error.code !== '28P01' || !triesLeft || !process.stdin.isTTY) throw error;
      console.log('That password is not right. Try again.');
    }
  }
}

try {
  ensureEnvFile();
  process.loadEnvFile(ENV_FILE);
  if (await appIsRunning()) throw new Error('InfoPad is running. Stop it first (Ctrl+C in its terminal), so your newest notes are copied too.');
  if (process.env.DATABASE_URL) {
    await (await openDatabase(process.env.DATABASE_URL)).close();
    console.log('The database is already set up. Start InfoPad with: node --run dev');
    process.exit(0);
  }

  console.log(`Setting up InfoPad's database in PostgreSQL on ${host}:${port}.`);
  const url = await connectAsAdmin();

  const db = await openDatabase(url);
  try {
    const vault = createVault(Buffer.from(process.env.DATA_KEY, 'base64'));
    const copied = await copyOldData(OLD_DATA, db, vault);
    await checkKey(db, vault);
    if (copied) {
      console.log(`Copied ${copied.accounts} accounts, ${copied.categories} categories, ${copied.notes} notes and ${copied.voices} voice clips.`);
      console.log('The old files in server/data were not changed. Delete that folder once you have checked your notes.');
    }
  } finally {
    await db.close();
  }
  saveSetting('DATABASE_URL', url);
  console.log('Done. Start InfoPad with: node --run dev');
} catch (error) {
  console.error(`\n${explainDatabaseError(error) ?? error.message}`);
  process.exitCode = 1;
}
