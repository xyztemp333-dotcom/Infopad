import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { explainDatabaseError } from './db.js';

try {
  const config = loadConfig();
  const { app, close } = await createApp(config);
  // By default only this machine can connect. A host like Render sets HOST=0.0.0.0, and its HTTPS proxy forwards to it.
  const server = app.listen(config.port, config.host, error => {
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
