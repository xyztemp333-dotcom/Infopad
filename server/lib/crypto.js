import { argon2, createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

/* ---- passwords: Argon2id with the OWASP minimum cost (19 MiB, 2 passes) ---- */
const COST = { memory: 19456, passes: 2, parallelism: 1 };

const derive = (password, nonce, { memory, passes, parallelism }) =>
  argon2Async('argon2id', { message: Buffer.from(password.normalize('NFKC')), nonce, memory, passes, parallelism, tagLength: 32 });

export async function hashPassword(password) {
  const nonce = randomBytes(16);
  const tag = await derive(password, nonce, COST);
  return ['argon2id', COST.memory, COST.passes, COST.parallelism, nonce.toString('base64'), tag.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
  const [, memory, passes, parallelism, nonce, tag] = stored.split('$');
  const expected = Buffer.from(tag, 'base64');
  const actual = await derive(password, Buffer.from(nonce, 'base64'), { memory: +memory, passes: +passes, parallelism: +parallelism });
  return timingSafeEqual(actual, expected);
}

/* ---- session tokens: the browser gets the token, the database only its hash ---- */
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = token => createHash('sha256').update(token).digest('hex');

/* ---- stored data: AES-256-GCM ---- */
const IV = 12;
const TAG = 16;

/** `context` ties a value to its row and field, so encrypted values cannot be swapped around. */
export function createVault(key) {
  return {
    seal(value, context) {
      const iv = randomBytes(IV);
      const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: TAG }).setAAD(Buffer.from(context));
      const data = Buffer.concat([cipher.update(value), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), data]);
    },
    open(sealed, context) {
      const box = Buffer.from(sealed);
      const decipher = createDecipheriv('aes-256-gcm', key, box.subarray(0, IV), { authTagLength: TAG })
        .setAAD(Buffer.from(context)).setAuthTag(box.subarray(IV, IV + TAG));
      return Buffer.concat([decipher.update(box.subarray(IV + TAG)), decipher.final()]);
    },
  };
}
