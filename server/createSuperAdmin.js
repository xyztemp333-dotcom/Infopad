import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { homedir } from 'node:os';
import path from 'node:path';
import { loadConfig } from './config.js';
import { explainDatabaseError, openDatabase } from './db.js';
import { askPassword } from './lib/askPassword.js';
import { hashPassword } from './lib/crypto.js';
import { adminRepository } from './repositories/admin.js';
import { USERNAME_PATTERN, passwordOk } from '../shared/rules.js';

/* node --run admin:create   creates the one super admin
   node --run admin:reset    gives the super admin a new username and password, and logs the old one out
   node --run admin:set -- NAME   gives the super admin the username NAME and a password you type in. Nothing is written to a file
   With the first two, the login is written to a private file outside the project. The database keeps only a hash of the password. */

const FILE = path.join(homedir(), 'InfoPad private', 'super-admin.txt');
const reset = process.argv.includes('--reset');
const choose = process.argv.includes('--set');

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // nothing that looks like something else
const random = length => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** A username and password chosen by the owner. The username works in capitals and small letters. */
async function chosenLogin() {
  const username = (process.argv[process.argv.indexOf('--set') + 1] ?? '').trim().toLowerCase();
  if (!USERNAME_PATTERN.test(username)) throw new Error('Add the username, 3 to 20 letters, numbers, dots or underscores. For example: node --run admin:set -- your.name');
  const password = await askPassword(`New password for the super admin "${username}" (nothing shows while you type): `);
  if (!passwordOk(password) || password.length > 128) throw new Error('Use 8 or more characters with a letter and a number. Nothing was changed.');
  return { username, hash: await hashPassword(password) };
}

async function setChosen(admin) {
  const { username, hash } = await chosenLogin();
  if (!(await admin.replace(username, hash)) && !(await admin.create(username, hash))) throw new Error('The super admin was changed by someone else just now. Try again.');
  console.log(`Done. The super admin is now "${username}". The earlier login and remembered devices no longer work.`);
}

async function generate(admin, config) {
  const exists = !!(await admin.find());
  if (exists && !reset) throw new Error('There already is a super admin, and there can only be one. For a new login, run: node --run admin:reset');
  if (!exists && reset) throw new Error('There is no super admin yet. Run: node --run admin:create');
  if (existsSync(FILE) && !reset) throw new Error(`${FILE} already exists. Move it away first, so it is not overwritten.`);

  const username = `super_${random(6)}`;
  const password = Array.from({ length: 5 }, () => random(4)).join('-');
  const hash = await hashPassword(password);
  const temporary = `${FILE}.new`;
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(temporary, [
    'InfoPad super admin', '', `Login page:  ${config.origin}/manage`, `Username:    ${username}`, `Password:    ${password}`, '',
    'Keep this private. Save it in a password manager, then delete this file.', '',
  ].join('\r\n'), { mode: 0o600 });
  try {
    if (!(await (reset ? admin.replace(username, hash) : admin.create(username, hash)))) throw new Error('The super admin was changed by someone else just now. Try again.');
  } catch (error) {
    rmSync(temporary);
    throw error;
  }
  renameSync(temporary, FILE);
  console.log(`Done. The super admin login is in:\n${FILE}`);
}

let db;
try {
  const config = loadConfig();
  db = await openDatabase(config.databaseUrl);
  const admin = adminRepository(db);
  await (choose ? setChosen(admin) : generate(admin, config));
} catch (error) {
  console.error(`\n${explainDatabaseError(error) ?? error.message}`);
  process.exitCode = 1;
} finally {
  await db?.close();
}