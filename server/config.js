import { existsSync } from 'node:fs';
import { ENV_FILE, ROOT } from './lib/env.js';

export { ROOT };

/** Reads settings from the environment and refuses to start with unsafe ones. */
export function loadConfig({ production = process.argv.includes('--production') } = {}) {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE); // real environment variables win
  const env = process.env;

  const dataKey = Buffer.from(env.DATA_KEY || '', 'base64');
  if (dataKey.length !== 32) throw new Error('DATA_KEY must be 32 random bytes in base64. Run "node --run setup" to create one.');
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is missing. Run "node --run db:create" to set up the database.');

  const port = Number(env.PORT || env.API_PORT || 3001); // hosts such as Render set PORT
  const origin = new URL(env.APP_ORIGIN || 'http://localhost:5173');
  const secure = origin.protocol === 'https:';
  if (production && !secure && origin.hostname !== 'localhost') throw new Error('APP_ORIGIN must use https in production.');

  return {
    production,
    port,
    host: env.HOST || '127.0.0.1',
    origin: origin.origin,
    secure,
    dataKey,
    databaseUrl: env.DATABASE_URL,
    trustProxy: Number(env.TRUST_PROXY || 0),
    rateLimits: true,
  };
}
