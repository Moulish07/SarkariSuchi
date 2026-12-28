import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

export interface CleanupResult {
  ranAt: string;
  deleted: {
    sessions: number;
    passwordResetTokens: number;
    ingestionRuns: number;
    announcements: number;
    examEvents: number;
    admitCards: number;
    results: number;
    answerKeys: number;
    jobs: number;
  };
  totalDeleted: number;
}

let lastCleanup: CleanupResult | null = null;

export async function runStorageCleanup(): Promise<CleanupResult> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessions = await client.query('DELETE FROM sessions WHERE expires_at < NOW()');
    const resetTokens = await client.query(
      'DELETE FROM password_reset_tokens WHERE used_at IS NOT NULL OR expires_at < NOW()'
    );
    const ingestionRuns = await client.query(
      'DELETE FROM ingestion_runs WHERE started_at < NOW() - make_interval(days => $1)',
      [env.RETENTION_INGESTION_LOGS_DAYS]
    );
    const announcements = await client.query(
      `DELETE FROM announcements
       WHERE expires_at IS NOT NULL
         AND expires_at < NOW() - make_interval(days => $1)`,
      [env.RETENTION_ANNOUNCEMENTS_DAYS]
    );
    const examEvents = await client.query(
      `DELETE FROM exam_events e
       WHERE e.event_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::date - make_interval(days => $1)
         AND NOT EXISTS (SELECT 1 FROM saved_exams se WHERE se.exam_event_id = e.id)`,
      [env.RETENTION_EVENTS_DAYS]
    );
    const admitCards = await client.query(
      `DELETE FROM admit_cards
       WHERE COALESCE(exam_date, release_date, created_at::date)
         < (NOW() AT TIME ZONE 'Asia/Kolkata')::date - make_interval(days => $1)`,
      [env.RETENTION_UPDATES_DAYS]
    );
    const results = await client.query(
      `DELETE FROM results
       WHERE COALESCE(result_date, created_at::date)
         < (NOW() AT TIME ZONE 'Asia/Kolkata')::date - make_interval(days => $1)`,
      [env.RETENTION_UPDATES_DAYS]
    );
    const answerKeys = await client.query(
      `DELETE FROM answer_keys
       WHERE COALESCE(objection_deadline, publication_date, created_at::date)
         < (NOW() AT TIME ZONE 'Asia/Kolkata')::date - make_interval(days => $1)`,
      [env.RETENTION_UPDATES_DAYS]
    );
    // Never auto-delete a job still bookmarked by any user.
    const jobs = await client.query(
      `DELETE FROM jobs j
       WHERE j.status IN ('closed', 'archived')
         AND j.application_end_date IS NOT NULL
         AND j.application_end_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::date - make_interval(days => $1)
         AND NOT EXISTS (SELECT 1 FROM saved_jobs sj WHERE sj.job_id = j.id)`,
      [env.RETENTION_EXPIRED_JOBS_DAYS]
    );

    await client.query('COMMIT');

    const deleted = {
      sessions: sessions.rowCount ?? 0,
      passwordResetTokens: resetTokens.rowCount ?? 0,
      ingestionRuns: ingestionRuns.rowCount ?? 0,
      announcements: announcements.rowCount ?? 0,
      examEvents: examEvents.rowCount ?? 0,
      admitCards: admitCards.rowCount ?? 0,
      results: results.rowCount ?? 0,
      answerKeys: answerKeys.rowCount ?? 0,
      jobs: jobs.rowCount ?? 0,
    };

    const totalDeleted = Object.values(deleted).reduce((sum, n) => sum + n, 0);
    const result: CleanupResult = { ranAt: new Date().toISOString(), deleted, totalDeleted };
    lastCleanup = result;

    logger.info('Database storage cleanup completed', { totalDeleted, deleted });
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getStorageStats() {
  const [dbSizeRes, tablesRes, pendingRes] = await Promise.all([
    pool.query<{ bytes: string; pretty: string }>(
      `SELECT pg_database_size(current_database())::text AS bytes,
              pg_size_pretty(pg_database_size(current_database())) AS pretty`
    ),
    pool.query<{ tableName: string; rowCount: number; sizePretty: string; bytes: string }>(
      `SELECT relname AS "tableName",
              n_live_tup::int AS "rowCount",
              pg_size_pretty(pg_total_relation_size(relid)) AS "sizePretty",
              pg_total_relation_size(relid)::text AS bytes
       FROM pg_stat_user_tables
       ORDER BY pg_total_relation_size(relid) DESC
       LIMIT 10`
    ),
    pool.query<{ expiredSessions: number; staleResetTokens: number }>(
      `SELECT
         (SELECT COUNT(*)::int FROM sessions WHERE expires_at < NOW()) AS "expiredSessions",
         (SELECT COUNT(*)::int FROM password_reset_tokens WHERE used_at IS NOT NULL OR expires_at < NOW()) AS "staleResetTokens"`
    ),
  ]);

  const bytes = Number(dbSizeRes.rows[0]?.bytes ?? 0);
  const budgetBytes = env.DB_STORAGE_BUDGET_MB * 1024 * 1024;
  const usagePercent = budgetBytes > 0 ? Math.min(100, Number(((bytes / budgetBytes) * 100).toFixed(2))) : 0;

  return {
    totalBytes: bytes,
    totalPretty: dbSizeRes.rows[0]?.pretty ?? '0 kB',
    budgetMb: env.DB_STORAGE_BUDGET_MB,
    usagePercent,
    autoCleanupEnabled: env.AUTO_CLEANUP_ENABLED,
    intervalHours: env.AUTO_CLEANUP_INTERVAL_HOURS,
    retention: {
      expiredJobsDays: env.RETENTION_EXPIRED_JOBS_DAYS,
      updatesDays: env.RETENTION_UPDATES_DAYS,
      eventsDays: env.RETENTION_EVENTS_DAYS,
      announcementsDays: env.RETENTION_ANNOUNCEMENTS_DAYS,
      ingestionLogsDays: env.RETENTION_INGESTION_LOGS_DAYS,
    },
    pendingCleanup: pendingRes.rows[0] ?? { expiredSessions: 0, staleResetTokens: 0 },
    tables: tablesRes.rows.map((t) => ({
      tableName: t.tableName,
      rowCount: t.rowCount,
      sizePretty: t.sizePretty,
    })),
    lastCleanup,
  };
}

export function startStorageCleanupScheduler(): void {
  if (!env.AUTO_CLEANUP_ENABLED) {
    logger.info('Automatic storage cleanup scheduler is disabled.');
    return;
  }

  const runSafely = async () => {
    try {
      await runStorageCleanup();
    } catch (error) {
      logger.warn('Scheduled storage cleanup skipped or failed', { error });
    }
  };

  // Gentle initial pass shortly after boot, then periodic interval.
  const initialTimer = setTimeout(() => {
    void runSafely();
  }, 15_000);
  initialTimer.unref();

  const intervalMs = env.AUTO_CLEANUP_INTERVAL_HOURS * 60 * 60 * 1000;
  const periodicTimer = setInterval(() => {
    void runSafely();
  }, intervalMs);
  periodicTimer.unref();
}
