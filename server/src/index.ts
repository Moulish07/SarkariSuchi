import { createApp } from './app.js';
import { closePool } from './config/db.js';
import { env } from './config/env.js';
import { startStorageCleanupScheduler } from './modules/maintenance/storage.service.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`SarkariSuchi API listening on http://localhost:${env.PORT}`, {
    env: env.NODE_ENV,
  });
  startStorageCleanupScheduler();
});

function shutdown(signal: string) {
  logger.info(`Received ${signal}. Closing server gracefully...`);
  server.close(async () => {
    await closePool();
    logger.info('Server and database pool closed.');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
