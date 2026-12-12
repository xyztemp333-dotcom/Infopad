import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const ENV_FILE = path.join(ROOT, '.env');
/** Where InfoPad kept its data before it moved to PostgreSQL. */
export const OLD_DATA = path.join(ROOT, 'server/data');

/** Creates .env with a fresh encryption key the first time the project runs. */
export function ensureEnvFile() {
  if (existsSync(ENV_FILE) || process.env.DATA_KEY) return;
  if (existsSync(path.join(OLD_DATA, 'infopad.db'))) {
    throw new Error('Saved notes exist but .env is missing. Restore the .env that has their DATA_KEY: a new key could not read them.');
  }
  const template = readFileSync(path.join(ROOT, '.env.example'), 'utf8').replaceAll('\r\n', '\n');
  const settings = template.slice(template.indexOf('\n\n') + 2).replace(/^DATA_KEY=$/m, `DATA_KEY=${randomBytes(32).toString('base64')}`);
  writeFileSync(ENV_FILE, settings, { flag: 'wx', mode: 0o600 });
  console.log('Created .env with a new encryption key. Keep a private backup of it.');
}

/** Changes one setting in .env and leaves the rest alone. */
export function saveSetting(name, value) {
  const text = readFileSync(ENV_FILE, 'utf8');
  const line = new RegExp(`^${name}=.*$`, 'm');
  const next = line.test(text) ? text.replace(line, () => `${name}=${value}`) : `${text.trimEnd()}\n\n${name}=${value}\n`;
  writeFileSync(ENV_FILE, next, { mode: 0o600 });
}
