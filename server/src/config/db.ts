import pg from 'pg';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (error) => {
  logger.error('Unexpected PostgreSQL pool error', { error });
});

export interface DbHealthStatus {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: string; name?: string; message?: string };
  const connectionCodes = new Set([
    'ECONNREFUSED',
    'ENOTFOUND',
    'ETIMEDOUT',
    'ECONNRESET',
    '57P03', // cannot_connect_now
    '08001', // sqlclient_unable_to_establish_sqlconnection
    '08006', // connection_failure
    '3D000', // invalid_catalog_name (database does not exist yet)
    '28P01', // invalid_password
  ]);
  if (err.code && connectionCodes.has(err.code)) return true;
  if (err.message && /Connection terminated|timeout expired|connect ECONNREFUSED/i.test(err.message)) {
    return true;
  }
  return false;
}

export async function checkDatabaseHealth(): Promise<DbHealthStatus> {
  const start = Date.now();
  try {
    await pool.query('SELECT 1');
    return { connected: true, latencyMs: Date.now() - start };
  } catch (error) {
    const errObj = error as { message?: string; code?: string; errors?: Array<{ code?: string; message?: string }> };
    const fallbackMessage =
      errObj?.message ||
      errObj?.code ||
      errObj?.errors?.map((e) => e.code || e.message).filter(Boolean).join(', ') ||
      'Unable to reach PostgreSQL';
    return {
      connected: false,
      error: env.NODE_ENV === 'production' ? 'Database connection unavailable' : fallbackMessage,
    };
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
