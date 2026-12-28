import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load server/.env first, then root .env fallback (never overrides existing process env)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  PUBLIC_SITE_URL: z.string().min(1).default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@localhost:5432/sarkarisuchi_dev'),
  DATABASE_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SESSION_SECRET: z
    .string()
    .min(16)
    .default('dev-only-session-secret-change-in-production'),
  SESSION_COOKIE_NAME: z.string().min(1).default('ss_session'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  ADMIN_SEED_EMAIL: z.string().optional(),
  ADMIN_SEED_PASSWORD: z.string().optional(),
  ADMIN_SEED_NAME: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  DB_STORAGE_BUDGET_MB: z.coerce.number().int().min(50).max(100000).default(500),
  AUTO_CLEANUP_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  AUTO_CLEANUP_INTERVAL_HOURS: z.coerce.number().int().min(1).max(168).default(6),
  RETENTION_EXPIRED_JOBS_DAYS: z.coerce.number().int().min(30).max(1825).default(120),
  RETENTION_UPDATES_DAYS: z.coerce.number().int().min(30).max(1825).default(120),
  RETENTION_EVENTS_DAYS: z.coerce.number().int().min(14).max(1825).default(60),
  RETENTION_ANNOUNCEMENTS_DAYS: z.coerce.number().int().min(14).max(1825).default(60),
  RETENTION_INGESTION_LOGS_DAYS: z.coerce.number().int().min(7).max(365).default(14),
  ADSENSE_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  ADSENSE_CLIENT_ID: z.string().optional(),
  ADSENSE_SLOT_HOME: z.string().optional(),
  ADSENSE_SLOT_LISTING: z.string().optional(),
  ADSENSE_SLOT_DETAIL: z.string().optional(),
  ADSENSE_TXT_LINE: z.string().optional(),
  AD_PREVIEW_SLOTS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.issues);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === 'production' &&
  (parsed.data.SESSION_SECRET.startsWith('dev-only-') || parsed.data.SESSION_SECRET.length < 32)
) {
  console.error('SESSION_SECRET must be set to a strong 32+ character value in production.');
  process.exit(1);
}

export const env = parsed.data;
