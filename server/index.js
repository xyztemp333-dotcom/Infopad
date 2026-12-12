import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { explainDatabaseError } from './db.js';

try {
  const config = loadConfig();
  const { app, close } = await createApp(config);
  // Only this machine can connect. In production an HTTPS proxy on the same machine forwards to it.
  const server = app.listen(config.port, '127.0.0.1', error => {
    if (error) {
      console.error(`InfoPad API could not start: ${error.message}`);
      process.exit(1);
    }
    console.log(`InfoPad API on http://localhost:${config.port}`);
  });
  const stop = () => server.close(async () => { await close(); process.exit(0); });
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} catch (error) {
  console.error(`InfoPad API could not start: ${explainDatabaseError(error) ?? error.message}`);
  process.exit(1);
}
