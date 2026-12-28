import { createApp } from './app.js';
import { closePool } from './config/db.js';
import { env } from './config/env.js';
import { getHomepageData } from './modules/home/home.service.js';
import { startStorageCleanupScheduler } from './modules/maintenance/storage.service.js';
import { cachedFetch } from './utils/cache.js';
import { logger } from './utils/logger.js';

const app = createApp();

// Bind explicitly to 0.0.0.0 so container proxies & IPv4 health checks always connect cleanly.
const server = app.listen(env.PORT, '0.0.0.0', () => {
  logger.info(`SarkariSuchi API listening on http://0.0.0.0:${env.PORT}`, {
    env: env.NODE_ENV,
  });

  // Warm Neon + homepage RAM cache asynchronously right after boot (never blocks port bind)
  void cachedFetch('home', getHomepageData, 120_000, 900_000).catch((error) => {
    logger.warn('Initial homepage cache warmup failed', { error });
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
