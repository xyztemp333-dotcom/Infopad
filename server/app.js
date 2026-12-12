import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { ROOT } from './config.js';
import { checkKey, openDatabase } from './db.js';
import { createVault } from './lib/crypto.js';
import { ApiError } from './lib/errors.js';
import { blockCrossSite, handleErrors, rateLimits, requireUser, securityHeaders, sessionCookies } from './middleware.js';
import { accountsRepository } from './repositories/accounts.js';
import { adminRepository } from './repositories/admin.js';
import { categoriesRepository } from './repositories/categories.js';
import { notesRepository } from './repositories/notes.js';
import { usageRepository } from './repositories/usage.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { workspaceRoutes } from './routes/workspace.js';
import { seedDemo } from './seed.js';

/** Builds the whole server from a config, so tests can run it on throwaway tables. */
export async function createApp(config) {
  const db = await openDatabase(config.databaseUrl, { schema: config.schema });
  const vault = createVault(config.dataKey);
  const accounts = accountsRepository(db, vault);
  const categories = categoriesRepository(db);
  const notes = notesRepository(db, vault);
  const usage = usageRepository(db);
  const admin = adminRepository(db);
  const cleanUp = () => Promise.all([accounts.cleanUp(), admin.cleanUp(), notes.cleanUp()]);
  try {
    await checkKey(db, vault);
    if (!config.production) await seedDemo({ accounts, categories, notes });
    await notes.fillFeatures();
    await cleanUp();
  } catch (error) {
    await db.close();
    throw error;
  }

  const cookies = sessionCookies(config);
  const limits = rateLimits(config.rateLimits);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(securityHeaders(config));

  const api = express.Router();
  api.use(limits.everything, blockCrossSite(config));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(express.json({ limit: '1mb' }));
  api.use('/auth', authRoutes({ accounts, admin, cookies, limits, config }));
  api.use('/admin', adminRoutes({
    admin, accounts, limits, cookies: sessionCookies(config, 'infopad-admin'), deviceCookies: sessionCookies(config, 'infopad-admin-device'),
  }));
  api.use(requireUser(accounts, cookies), workspaceRoutes({ categories, notes, usage }));
  api.use(() => { throw new ApiError(404, 'not_found', 'There is nothing here.'); });
  app.use('/api', api);

  // After "npm run build" the same server also delivers the website.
  const dist = path.join(ROOT, 'dist');
  if (config.production && existsSync(dist)) {
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.get('/{*page}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(handleErrors);

  const timer = setInterval(() => cleanUp().catch(error => console.error(`Clean-up failed: ${error.message}`)), 60 * 60_000).unref();
  return { app, db, close: () => { clearInterval(timer); return db.close(); } };
}
