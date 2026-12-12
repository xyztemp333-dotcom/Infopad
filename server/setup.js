import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { ENV_FILE, ensureEnvFile } from './lib/env.js';

/* Runs before every start: makes sure the settings are there and no older copy is in the way. */

const inUse = port => new Promise(resolve => {
  const socket = connect({ port, host: 'localhost', timeout: 1500 });
  const finish = answer => { socket.destroy(); resolve(answer); };
  socket.on('connect', () => finish(true)).on('error', () => finish(false)).on('timeout', () => finish(false));
});

try {
  ensureEnvFile();
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  if (!process.env.DATABASE_URL) throw new Error('InfoPad needs its PostgreSQL database first. Run this once:\n\n  node --run db:create\n');
  const ports = [process.env.PORT || process.env.API_PORT || 3001, ...(process.argv.includes('--dev') ? [5173] : [])];
  for (const port of ports) {
    if (await inUse(port)) throw new Error(`InfoPad is already running in another terminal (port ${port} is in use).\nPress Ctrl+C there, then run this again.\n`);
  }
} catch (error) {
  console.error(`\n${error.message}`);
  process.exit(1);
}
