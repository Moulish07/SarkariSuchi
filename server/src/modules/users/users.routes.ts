import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { requireUser } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { classifyDeadlineBucket, daysUntilIST, formatDateIST } from '../../utils/dates.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';

export const usersRouter = Router();

usersRouter.use(requireUser);

const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier.'),
});

const saveJobSchema = z.object({
  jobId: z.string().uuid('Invalid job identifier.'),
  reminderEnabled: z.boolean().optional().default(false),
  reminderDaysBefore: z.coerce.number().int().min(1).max(30).optional().default(3),
  notes: z.string().trim().max(500).optional().nullable(),
});

const updateSavedJobSchema = z.object({
  reminderEnabled: z.boolean().optional(),
  reminderDaysBefore: z.coerce.number().int().min(1).max(30).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

const saveExamSchema = z.object({
  examEventId: z.string().uuid('Invalid exam event identifier.'),
  reminderEnabled: z.boolean().optional().default(false),
  reminderDaysBefore: z.coerce.number().int().min(1).max(30).optional().default(3),
  notes: z.string().trim().max(500).optional().nullable(),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  preferredState: z.string().trim().max(80).optional().nullable(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long.').max(128),
});

usersRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;

    const [profileRes, savedJobsRes, savedExamsRes] = await Promise.all([
      pool.query<{
        id: string;
        full_name: string;
        email: string;
        preferred_state: string | null;
        created_at: string;
      }>(
        'SELECT id, full_name, email, preferred_state, created_at FROM users WHERE id = $1',
        [userId]
      ),
      pool.query(
        `SELECT
           sj.id AS saved_id, sj.reminder_enabled, sj.reminder_days_before, sj.notes, sj.created_at AS saved_at,
           j.id AS job_id, j.slug, j.title, j.state, j.total_vacancies, j.vacancy_label,
           j.qualification_summary, j.application_start_date::text, j.application_end_date::text,
           j.status, j.is_sample_data,
           o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
           c.name AS category_name, c.slug AS category_slug
         FROM saved_jobs sj
         JOIN jobs j ON j.id = sj.job_id
         JOIN organizations o ON o.id = j.organization_id
         JOIN job_categories c ON c.id = j.category_id
         WHERE sj.user_id = $1
         ORDER BY sj.created_at DESC`,
        [userId]
      ),
      pool.query(
        `SELECT
           se.id AS saved_id, se.reminder_enabled, se.reminder_days_before, se.notes, se.created_at AS saved_at,
           e.id AS exam_event_id, e.title, e.event_type, e.event_date::text,
           e.application_status, e.official_url, e.is_sample_data,
           o.short_name AS organization_short, o.name AS organization_name
         FROM saved_exams se
         JOIN exam_events e ON e.id = se.exam_event_id
         LEFT JOIN organizations o ON o.id = e.organization_id
         WHERE se.user_id = $1
         ORDER BY e.event_date ASC`,
        [userId]
      ),
    ]);

    const savedJobs = savedJobsRes.rows.map((row) => {
      const endDate = row.application_end_date ? String(row.application_end_date).slice(0, 10) : null;
      const startDate = row.application_start_date ? String(row.application_start_date).slice(0, 10) : null;
      const daysRemaining = daysUntilIST(endDate);
      return {
        savedId: row.saved_id,
        jobId: row.job_id,
        slug: row.slug,
        title: row.title,
        organization: {
          name: row.organization_name,
          shortName: row.organization_short,
          slug: row.organization_slug,
        },
        category: {
          name: row.category_name,
          slug: row.category_slug,
        },
        state: row.state,
        totalVacancies: row.total_vacancies,
        vacancyLabel: row.vacancy_label,
        qualificationSummary: row.qualification_summary,
        applicationStartDateFormatted: formatDateIST(startDate),
        applicationEndDate: endDate,
        applicationEndDateFormatted: formatDateIST(endDate),
        daysRemaining,
        deadlineBucket: classifyDeadlineBucket(daysRemaining),
        status: row.status === 'open' && daysRemaining !== null && daysRemaining < 0 ? 'closed' : row.status,
        reminderEnabled: row.reminder_enabled,
        reminderDaysBefore: row.reminder_days_before,
        notes: row.notes,
        savedAtFormatted: formatDateIST(row.saved_at),
        isSampleData: row.is_sample_data,
      };
    });

    const savedExams = savedExamsRes.rows.map((row) => {
      const eventDate = row.event_date ? String(row.event_date).slice(0, 10) : null;
      return {
        savedId: row.saved_id,
        examEventId: row.exam_event_id,
        title: row.title,
        eventType: row.event_type,
        eventDate,
        eventDateFormatted: formatDateIST(eventDate),
        daysRemaining: daysUntilIST(eventDate),
        applicationStatus: row.application_status,
        officialUrl: row.official_url,
        organizationShort: row.organization_short,
        organizationName: row.organization_name,
        reminderEnabled: row.reminder_enabled,
        reminderDaysBefore: row.reminder_days_before,
        notes: row.notes,
        isSampleData: row.is_sample_data,
      };
    });

    const upcomingDeadlines = [...savedJobs]
      .filter((j) => j.daysRemaining !== null && j.daysRemaining >= 0)
      .sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

    const reminders = [
      ...savedJobs
        .filter((j) => j.reminderEnabled)
        .map((j) => ({
          kind: 'job' as const,
          id: j.jobId,
          slug: j.slug,
          title: j.title,
          organizationShort: j.organization.shortName,
          targetDateFormatted: j.applicationEndDateFormatted,
          daysRemaining: j.daysRemaining,
          reminderDaysBefore: j.reminderDaysBefore,
          deadlineBucket: j.deadlineBucket,
        })),
      ...savedExams
        .filter((e) => e.reminderEnabled)
        .map((e) => ({
          kind: 'exam' as const,
          id: e.examEventId,
          slug: null,
          title: e.title,
          organizationShort: e.organizationShort ?? 'Exam',
          targetDateFormatted: e.eventDateFormatted,
          daysRemaining: e.daysRemaining,
          reminderDaysBefore: e.reminderDaysBefore,
          deadlineBucket: classifyDeadlineBucket(e.daysRemaining),
        })),
    ].sort((a, b) => (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999));

    const profile = profileRes.rows[0];
    res.json({
      data: {
        profile: profile
          ? {
              id: profile.id,
              fullName: profile.full_name,
              email: profile.email,
              preferredState: profile.preferred_state,
              createdAtFormatted: formatDateIST(profile.created_at),
            }
          : null,
        summary: {
          savedJobsCount: savedJobs.length,
          savedExamsCount: savedExams.length,
          upcomingDeadlinesCount: upcomingDeadlines.length,
          activeRemindersCount: reminders.length,
        },
        savedJobs,
        savedExams,
        upcomingDeadlines,
        reminders,
      },
    });
  })
);

usersRouter.post(
  '/saved-jobs',
  validateRequest(saveJobSchema),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { jobId, reminderEnabled, reminderDaysBefore, notes } = req.body as z.infer<typeof saveJobSchema>;

    const exists = await pool.query(
      'SELECT 1 FROM jobs WHERE id = $1 AND is_published = TRUE LIMIT 1',
      [jobId]
    );
    if ((exists.rowCount ?? 0) === 0) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Job notification not found.');
    }

    const { rows } = await pool.query(
      `INSERT INTO saved_jobs (user_id, job_id, reminder_enabled, reminder_days_before, notes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, job_id) DO UPDATE SET
         reminder_enabled = EXCLUDED.reminder_enabled,
         reminder_days_before = EXCLUDED.reminder_days_before,
         notes = COALESCE(EXCLUDED.notes, saved_jobs.notes)
       RETURNING id, job_id AS "jobId", reminder_enabled AS "reminderEnabled",
                 reminder_days_before AS "reminderDaysBefore", notes`,
      [userId, jobId, reminderEnabled, reminderDaysBefore, notes ?? null]
    );

    res.status(201).json({ data: rows[0] });
  })
);

usersRouter.patch(
  '/saved-jobs/:id',
  validateRequest(uuidParamSchema, 'params'),
  validateRequest(updateSavedJobSchema),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { id: jobId } = req.params as z.infer<typeof uuidParamSchema>;
    const body = req.body as z.infer<typeof updateSavedJobSchema>;

    const { rows } = await pool.query(
      `UPDATE saved_jobs
       SET
         reminder_enabled = COALESCE($3, reminder_enabled),
         reminder_days_before = COALESCE($4, reminder_days_before),
         notes = CASE WHEN $5::boolean THEN $6 ELSE notes END
       WHERE user_id = $1 AND job_id = $2
       RETURNING id, job_id AS "jobId", reminder_enabled AS "reminderEnabled",
                 reminder_days_before AS "reminderDaysBefore", notes`,
      [
        userId,
        jobId,
        body.reminderEnabled ?? null,
        body.reminderDaysBefore ?? null,
        body.notes !== undefined,
        body.notes ?? null,
      ]
    );

    if (rows.length === 0) {
      throw new AppError(404, 'SAVED_JOB_NOT_FOUND', 'This job is not in your saved list.');
    }

    res.json({ data: rows[0] });
  })
);

usersRouter.delete(
  '/saved-jobs/:id',
  validateRequest(uuidParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { id: jobId } = req.params as z.infer<typeof uuidParamSchema>;

    await pool.query('DELETE FROM saved_jobs WHERE user_id = $1 AND job_id = $2', [userId, jobId]);
    res.json({ message: 'Removed from saved jobs.' });
  })
);

usersRouter.post(
  '/saved-exams',
  validateRequest(saveExamSchema),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { examEventId, reminderEnabled, reminderDaysBefore, notes } = req.body as z.infer<
      typeof saveExamSchema
    >;

    const exists = await pool.query(
      'SELECT 1 FROM exam_events WHERE id = $1 AND is_published = TRUE LIMIT 1',
      [examEventId]
    );
    if ((exists.rowCount ?? 0) === 0) {
      throw new AppError(404, 'EXAM_EVENT_NOT_FOUND', 'Examination event not found.');
    }

    const { rows } = await pool.query(
      `INSERT INTO saved_exams (user_id, exam_event_id, reminder_enabled, reminder_days_before, notes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, exam_event_id) DO UPDATE SET
         reminder_enabled = EXCLUDED.reminder_enabled,
         reminder_days_before = EXCLUDED.reminder_days_before,
         notes = COALESCE(EXCLUDED.notes, saved_exams.notes)
       RETURNING id, exam_event_id AS "examEventId", reminder_enabled AS "reminderEnabled",
                 reminder_days_before AS "reminderDaysBefore", notes`,
      [userId, examEventId, reminderEnabled, reminderDaysBefore, notes ?? null]
    );

    res.status(201).json({ data: rows[0] });
  })
);

usersRouter.delete(
  '/saved-exams/:id',
  validateRequest(uuidParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { id: examEventId } = req.params as z.infer<typeof uuidParamSchema>;

    await pool.query('DELETE FROM saved_exams WHERE user_id = $1 AND exam_event_id = $2', [
      userId,
      examEventId,
    ]);
    res.json({ message: 'Removed from saved examinations.' });
  })
);

usersRouter.patch(
  '/profile',
  validateRequest(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { fullName, preferredState } = req.body as z.infer<typeof updateProfileSchema>;

    const { rows } = await pool.query(
      `UPDATE users
       SET full_name = $2, preferred_state = $3
       WHERE id = $1
       RETURNING id, full_name AS "fullName", email, preferred_state AS "preferredState"`,
      [userId, fullName, preferredState || null]
    );

    res.json({ data: rows[0] });
  })
);

usersRouter.post(
  '/change-password',
  validateRequest(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const userId = req.principal!.id;
    const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;

    const { rows } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1 LIMIT 1',
      [userId]
    );
    const user = rows[0];
    if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    const newHash = await hashPassword(newPassword);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);
    // Keep current session active, revoke all other sessions for this user.
    await pool.query('DELETE FROM sessions WHERE user_id = $1 AND id <> $2', [
      userId,
      req.principal!.sessionId,
    ]);

    res.json({ message: 'Password updated successfully.' });
  })
);
