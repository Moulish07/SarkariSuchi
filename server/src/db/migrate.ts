import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, closePool } from '../config/db.js';
import { logger } from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

async function ensureMigrationsTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function runMigrations(): Promise<void> {
  await ensureMigrationsTable();

  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const { rows: appliedRows } = await pool.query<{ filename: string }>(
    'SELECT filename FROM schema_migrations'
  );
  const applied = new Set(appliedRows.map((row) => row.filename));

  let executedCount = 0;

  for (const filename of files) {
    if (applied.has(filename)) {
      logger.info(`Skipping already applied migration: ${filename}`);
      continue;
    }

    const fullPath = path.join(MIGRATIONS_DIR, filename);
    const sql = await fs.readFile(fullPath, 'utf8');
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      await client.query('COMMIT');
      executedCount += 1;
      logger.info(`Applied migration: ${filename}`);
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error(`Migration failed: ${filename}`, { error });
      throw error;
    } finally {
      client.release();
    }
  }

  logger.info(
    executedCount > 0
      ? `Database migrations complete (${executedCount} applied).`
      : 'Database is already up to date.'
  );
}

runMigrations()
  .catch((error) => {
    logger.error('Migration runner exited with error', { error });
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
