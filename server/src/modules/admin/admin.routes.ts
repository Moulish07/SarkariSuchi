import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { requireAdmin } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { invalidateCache } from '../../utils/cache.js';
import { formatDateIST } from '../../utils/dates.js';
import { toSlug } from '../../utils/slug.js';
import { getStorageStats, runStorageCleanup } from '../maintenance/storage.service.js';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

// Automatically invalidate cached homepage/taxonomy payload after any successful admin mutation.
adminRouter.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.on('finish', () => {
      if (res.statusCode < 400) {
        invalidateCache('home');
      }
    });
  }
  next();
});

const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid record ID.'),
});

const safeHttpUrl = z
  .string()
  .trim()
  .max(600)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://');

const optionalSafeUrl = z
  .union([safeHttpUrl, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

const optionalDateStr = z
  .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

const optionalText = z
  .union([z.string().trim().max(4000), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

const optionalPositiveInt = z
  .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v ? Number(v) : null));

const listSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

function ensureUniqueSlug(base: string): string {
  const slug = toSlug(base, 190);
  if (slug.length >= 3) return slug;
  return `item-${Date.now()}`;
}

function assertCanPublish(
  isPublished: boolean,
  verificationStatus: string,
  isSampleData = false
): void {
  if (isPublished && verificationStatus !== 'verified' && !isSampleData) {
    throw new AppError(
      400,
      'VERIFICATION_REQUIRED',
      'Records must be marked as verified before they can be published.'
    );
  }
}

// ---------------------------------------------------------------------------
// Overview Metrics
// ---------------------------------------------------------------------------

adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [jobsRes, admitRes, resultRes, akRes, eventsRes, annRes, usersRes] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE is_published = TRUE AND status = 'open' AND (application_end_date IS NULL OR application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date))::int AS active,
           COUNT(*) FILTER (WHERE status = 'closed' OR (application_end_date IS NOT NULL AND application_end_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::date))::int AS expired,
           COUNT(*) FILTER (WHERE verification_status = 'pending_review')::int AS pending_review
         FROM jobs`
      ),
      pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM admit_cards'),
      pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM results'),
      pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM answer_keys'),
      pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM exam_events'),
      pool.query<{ total: number }>('SELECT COUNT(*)::int AS total FROM announcements'),
      pool.query<{ total: number; suspended: number }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'suspended')::int AS suspended
         FROM users`
      ),
    ]);

    res.json({
      data: {
        totalJobs: jobsRes.rows[0]?.total ?? 0,
        activeJobs: jobsRes.rows[0]?.active ?? 0,
        expiredJobs: jobsRes.rows[0]?.expired ?? 0,
        pendingReviewJobs: jobsRes.rows[0]?.pending_review ?? 0,
        totalAdmitCards: admitRes.rows[0]?.total ?? 0,
        totalResults: resultRes.rows[0]?.total ?? 0,
        totalAnswerKeys: akRes.rows[0]?.total ?? 0,
        totalExamEvents: eventsRes.rows[0]?.total ?? 0,
        totalAnnouncements: annRes.rows[0]?.total ?? 0,
        totalUsers: usersRes.rows[0]?.total ?? 0,
        suspendedUsers: usersRes.rows[0]?.suspended ?? 0,
      },
    });
  })
);

// ---------------------------------------------------------------------------
// A. Jobs Management
// ---------------------------------------------------------------------------

const jobBodySchema = z.object({
  title: z.string().trim().min(3).max(250),
  slug: z.string().trim().max(220).optional(),
  notificationNumber: z
    .union([z.string().trim().max(120), z.literal(''), z.null()])
    .optional()
    .transform((v) => v || null),
  organizationId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  state: z.string().trim().min(2).max(80).default('All India'),
  employmentType: z
    .enum(['Permanent', 'Contractual', 'Apprenticeship', 'Fellowship', 'Deputation', 'Temporary'])
    .default('Permanent'),
  totalVacancies: z
    .union([z.coerce.number().int().min(0), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined || v === null ? null : v)),
  vacancyLabel: optionalText,
  qualificationSummary: z.string().trim().min(2).max(1500),
  qualificationIds: z.array(z.coerce.number().int().positive()).default([]),
  ageLimitSummary: optionalText,
  ageRelaxationDetails: optionalText,
  applicationFeeSummary: optionalText,
  selectionProcess: optionalText,
  salaryPayScale: optionalText,
  applicationProcedure: optionalText,
  requiredDocuments: optionalText,
  advertisementDate: optionalDateStr,
  applicationStartDate: optionalDateStr,
  applicationEndDate: optionalDateStr,
  examDateText: optionalText,
  officialNotificationUrl: optionalSafeUrl,
  officialApplicationUrl: optionalSafeUrl,
  sourceUrl: safeHttpUrl,
  verificationStatus: z.enum(['pending_review', 'verified', 'needs_update', 'rejected']).default('pending_review'),
  status: z.enum(['draft', 'open', 'upcoming', 'closed', 'archived']).default('draft'),
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
});

const jobPatchSchema = jobBodySchema.partial();

adminRouter.get(
  '/jobs',
  validateRequest(listSearchSchema, 'query'),
  asyncHandler(async (req, res) => {
    const { q, page, limit } = req.query as unknown as z.infer<typeof listSearchSchema>;
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    let where = '';
    if (q) {
      params.push(`%${q}%`);
      where = `WHERE (j.title ILIKE $1 OR o.short_name ILIKE $1 OR COALESCE(j.notification_number, '') ILIKE $1)`;
    }

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM jobs j JOIN organizations o ON o.id = j.organization_id ${where}`,
        params
      ),
      pool.query(
        `SELECT
           j.id, j.slug, j.title, j.notification_number AS "notificationNumber",
           j.organization_id AS "organizationId", o.short_name AS "organizationShort", o.name AS "organizationName",
           j.category_id AS "categoryId", c.name AS "categoryName",
           j.state, j.employment_type AS "employmentType",
           j.total_vacancies AS "totalVacancies", j.vacancy_label AS "vacancyLabel",
           j.qualification_summary AS "qualificationSummary",
           j.age_limit_summary AS "ageLimitSummary", j.age_relaxation_details AS "ageRelaxationDetails",
           j.application_fee_summary AS "applicationFeeSummary", j.selection_process AS "selectionProcess",
           j.salary_pay_scale AS "salaryPayScale", j.application_procedure AS "applicationProcedure",
           j.required_documents AS "requiredDocuments",
           j.advertisement_date::text AS "advertisementDate",
           j.application_start_date::text AS "applicationStartDate",
           j.application_end_date::text AS "applicationEndDate",
           j.exam_date_text AS "examDateText",
           j.official_notification_url AS "officialNotificationUrl",
           j.official_application_url AS "officialApplicationUrl",
           j.source_url AS "sourceUrl",
           j.verification_status AS "verificationStatus",
           j.last_verified_at AS "lastVerifiedAt",
           j.status, j.is_published AS "isPublished", j.is_featured AS "isFeatured",
           j.is_sample_data AS "isSampleData",
           COALESCE(
             (SELECT array_agg(jq.qualification_id) FROM job_qualifications jq WHERE jq.job_id = j.id),
             ARRAY[]::int[]
           ) AS "qualificationIds"
         FROM jobs j
         JOIN organizations o ON o.id = j.organization_id
         JOIN job_categories c ON c.id = j.category_id
         ${where}
         ORDER BY j.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);

    res.json({
      data: rowsRes.rows.map((r) => ({
        ...r,
        applicationEndDateFormatted: formatDateIST(r.applicationEndDate),
        lastVerifiedFormatted: formatDateIST(r.lastVerifiedAt),
      })),
      pagination: {
        page,
        limit,
        total: countRes.rows[0]?.total ?? 0,
        totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total ?? 0) / limit)),
      },
    });
  })
);

adminRouter.post(
  '/jobs',
  validateRequest(jobBodySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof jobBodySchema>;
    assertCanPublish(body.isPublished, body.verificationStatus, false);

    if (body.applicationStartDate && body.applicationEndDate && body.applicationEndDate < body.applicationStartDate) {
      throw new AppError(400, 'INVALID_DATES', 'Application closing date cannot precede opening date.');
    }

    const slug = body.slug?.trim() ? ensureUniqueSlug(body.slug) : ensureUniqueSlug(body.title);
    const adminId = req.principal!.id;
    const isVerified = body.verificationStatus === 'verified';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO jobs (
          slug, title, notification_number, organization_id, category_id, state, employment_type,
          total_vacancies, vacancy_label, qualification_summary, age_limit_summary, age_relaxation_details,
          application_fee_summary, selection_process, salary_pay_scale, application_procedure,
          required_documents, advertisement_date, application_start_date, application_end_date,
          exam_date_text, official_notification_url, official_application_url, source_url,
          verification_status, last_verified_at, verified_by_admin_id,
          status, is_published, is_featured, is_sample_data, publication_date, created_by_admin_id
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,
          $8,$9,$10,$11,$12,
          $13,$14,$15,$16,
          $17,$18,$19,$20,
          $21,$22,$23,$24,
          $25,$26,$27,
          $28,$29,$30,FALSE,$31,$32
        ) RETURNING id`,
        [
          slug, body.title, body.notificationNumber, body.organizationId, body.categoryId, body.state, body.employmentType,
          body.totalVacancies, body.vacancyLabel, body.qualificationSummary, body.ageLimitSummary, body.ageRelaxationDetails,
          body.applicationFeeSummary, body.selectionProcess, body.salaryPayScale, body.applicationProcedure,
          body.requiredDocuments, body.advertisementDate, body.applicationStartDate, body.applicationEndDate,
          body.examDateText, body.officialNotificationUrl, body.officialApplicationUrl, body.sourceUrl,
          body.verificationStatus, isVerified ? new Date() : null, isVerified ? adminId : null,
          body.status, body.isPublished, body.isFeatured, body.isPublished ? new Date() : null, adminId,
        ]
      );

      const jobId = rows[0].id;
      for (const qualId of body.qualificationIds) {
        await client.query(
          'INSERT INTO job_qualifications (job_id, qualification_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [jobId, qualId]
        );
      }

      if (body.applicationStartDate) {
        await client.query(
          `INSERT INTO job_important_dates (job_id, label, date_value, date_display, sort_order)
           VALUES ($1, 'Application Begin', $2::date, $2::text, 1)`,
          [jobId, body.applicationStartDate]
        );
      }
      if (body.applicationEndDate) {
        await client.query(
          `INSERT INTO job_important_dates (job_id, label, date_value, date_display, sort_order)
           VALUES ($1, 'Last Date to Apply', $2::date, $2::text, 2)`,
          [jobId, body.applicationEndDate]
        );
      }

      await client.query('COMMIT');
      res.status(201).json({ data: { id: jobId, slug } });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  })
);

adminRouter.patch(
  '/jobs/:id',
  validateRequest(uuidParamSchema, 'params'),
  validateRequest(jobPatchSchema),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof uuidParamSchema>;
    const body = req.body as z.infer<typeof jobPatchSchema>;

    const existingRes = await pool.query<{
      is_published: boolean;
      verification_status: string;
      is_sample_data: boolean;
      application_start_date: string | null;
      application_end_date: string | null;
    }>(
      `SELECT is_published, verification_status, is_sample_data,
              application_start_date::text, application_end_date::text
       FROM jobs WHERE id = $1 LIMIT 1`,
      [id]
    );
    const existing = existingRes.rows[0];
    if (!existing) throw new AppError(404, 'JOB_NOT_FOUND', 'Job record not found.');

    const nextVerification = body.verificationStatus ?? existing.verification_status;
    const nextPublished = body.isPublished ?? existing.is_published;
    assertCanPublish(nextPublished, nextVerification, existing.is_sample_data);

    const nextStart = body.applicationStartDate !== undefined ? body.applicationStartDate : existing.application_start_date;
    const nextEnd = body.applicationEndDate !== undefined ? body.applicationEndDate : existing.application_end_date;
    if (nextStart && nextEnd && nextEnd < nextStart) {
      throw new AppError(400, 'INVALID_DATES', 'Closing date cannot precede opening date.');
    }

    const fieldMap: Record<string, string> = {
      title: 'title',
      notificationNumber: 'notification_number',
      organizationId: 'organization_id',
      categoryId: 'category_id',
      state: 'state',
      employmentType: 'employment_type',
      totalVacancies: 'total_vacancies',
      vacancyLabel: 'vacancy_label',
      qualificationSummary: 'qualification_summary',
      ageLimitSummary: 'age_limit_summary',
      ageRelaxationDetails: 'age_relaxation_details',
      applicationFeeSummary: 'application_fee_summary',
      selectionProcess: 'selection_process',
      salaryPayScale: 'salary_pay_scale',
      applicationProcedure: 'application_procedure',
      requiredDocuments: 'required_documents',
      advertisementDate: 'advertisement_date',
      applicationStartDate: 'application_start_date',
      applicationEndDate: 'application_end_date',
      examDateText: 'exam_date_text',
      officialNotificationUrl: 'official_notification_url',
      officialApplicationUrl: 'official_application_url',
      sourceUrl: 'source_url',
      verificationStatus: 'verification_status',
      status: 'status',
      isPublished: 'is_published',
      isFeatured: 'is_featured',
    };

    const sets: string[] = [];
    const params: unknown[] = [id];

    for (const [key, col] of Object.entries(fieldMap)) {
      if (key in body) {
        params.push((body as Record<string, unknown>)[key]);
        sets.push(`${col} = $${params.length}`);
      }
    }

    if (body.verificationStatus === 'verified') {
      sets.push(`last_verified_at = NOW()`);
      params.push(req.principal!.id);
      sets.push(`verified_by_admin_id = $${params.length}`);
    }

    if (body.isPublished === true && !existing.is_published) {
      sets.push('publication_date = COALESCE(publication_date, NOW())');
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (sets.length > 0) {
        await client.query(`UPDATE jobs SET ${sets.join(', ')} WHERE id = $1`, params);
      }
      if (body.qualificationIds) {
        await client.query('DELETE FROM job_qualifications WHERE job_id = $1', [id]);
        for (const qualId of body.qualificationIds) {
          await client.query(
            'INSERT INTO job_qualifications (job_id, qualification_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [id, qualId]
          );
        }
      }
      await client.query('COMMIT');
      res.json({ message: 'Job updated successfully.' });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  })
);

adminRouter.delete(
  '/jobs/:id',
  validateRequest(uuidParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof uuidParamSchema>;
    const result = await pool.query('DELETE FROM jobs WHERE id = $1', [id]);
    if ((result.rowCount ?? 0) === 0) throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found.');
    res.json({ message: 'Job deleted.' });
  })
);

// ---------------------------------------------------------------------------
// B. Admit Cards Management
// ---------------------------------------------------------------------------

const admitCardSchema = z.object({
  examName: z.string().trim().min(3).max(250),
  organizationId: z.coerce.number().int().positive(),
  categoryId: optionalPositiveInt,
  releaseDate: optionalDateStr,
  examDate: optionalDateStr,
  downloadUrl: optionalSafeUrl,
  sourceUrl: safeHttpUrl,
  status: z.enum(['upcoming', 'released', 'archived']).default('released'),
  verificationStatus: z.enum(['pending_review', 'verified', 'needs_update', 'rejected']).default('pending_review'),
  isPublished: z.boolean().default(false),
});

adminRouter.get('/admit-cards', asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT ac.id, ac.slug, ac.exam_name AS "examName", ac.organization_id AS "organizationId",
            o.short_name AS "organizationShort", ac.category_id AS "categoryId",
            ac.release_date::text AS "releaseDate", ac.exam_date::text AS "examDate",
            ac.download_url AS "downloadUrl", ac.source_url AS "sourceUrl",
            ac.status, ac.verification_status AS "verificationStatus",
            ac.is_published AS "isPublished", ac.is_sample_data AS "isSampleData"
     FROM admit_cards ac JOIN organizations o ON o.id = ac.organization_id
     ORDER BY ac.created_at DESC`
  );
  res.json({ data: rows });
}));

adminRouter.post('/admit-cards', validateRequest(admitCardSchema), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof admitCardSchema>;
  assertCanPublish(b.isPublished, b.verificationStatus, false);
  const slug = `${ensureUniqueSlug(b.examName)}-${Date.now().toString(36)}`;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO admit_cards (slug, exam_name, organization_id, category_id, release_date, exam_date, download_url, source_url, status, verification_status, last_verified_at, is_published, is_sample_data)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,FALSE) RETURNING id`,
    [slug, b.examName, b.organizationId, b.categoryId, b.releaseDate, b.examDate, b.downloadUrl, b.sourceUrl, b.status, b.verificationStatus, b.verificationStatus === 'verified' ? new Date() : null, b.isPublished]
  );
  res.status(201).json({ data: { id: rows[0].id } });
}));

adminRouter.patch('/admit-cards/:id', validateRequest(uuidParamSchema, 'params'), validateRequest(admitCardSchema.partial()), asyncHandler(async (req, res) => {
  const { id } = req.params as z.infer<typeof uuidParamSchema>;
  const b = req.body as Partial<z.infer<typeof admitCardSchema>>;
  const ex = (await pool.query('SELECT is_published, verification_status, is_sample_data FROM admit_cards WHERE id = $1', [id])).rows[0];
  if (!ex) throw new AppError(404, 'NOT_FOUND', 'Admit card not found.');
  assertCanPublish(b.isPublished ?? ex.is_published, b.verificationStatus ?? ex.verification_status, ex.is_sample_data);
  const map: Record<string, string> = {
    examName: 'exam_name', organizationId: 'organization_id', categoryId: 'category_id',
    releaseDate: 'release_date', examDate: 'exam_date', downloadUrl: 'download_url',
    sourceUrl: 'source_url', status: 'status', verificationStatus: 'verification_status', isPublished: 'is_published',
  };
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const [k, c] of Object.entries(map)) {
    if (k in b) { params.push((b as Record<string, unknown>)[k]); sets.push(`${c} = $${params.length}`); }
  }
  if (b.verificationStatus === 'verified') sets.push('last_verified_at = NOW()');
  if (sets.length > 0) await pool.query(`UPDATE admit_cards SET ${sets.join(', ')} WHERE id = $1`, params);
  res.json({ message: 'Admit card updated.' });
}));

adminRouter.delete('/admit-cards/:id', validateRequest(uuidParamSchema, 'params'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM admit_cards WHERE id = $1', [req.params.id]);
  res.json({ message: 'Admit card deleted.' });
}));

// ---------------------------------------------------------------------------
// C. Results Management
// ---------------------------------------------------------------------------

const resultSchema = z.object({
  examName: z.string().trim().min(3).max(250),
  organizationId: z.coerce.number().int().positive(),
  categoryId: optionalPositiveInt,
  resultDate: optionalDateStr,
  resultStatus: z.enum(['declared', 'awaited', 'revised', 'final_merit']).default('declared'),
  resultUrl: optionalSafeUrl,
  sourceUrl: safeHttpUrl,
  verificationStatus: z.enum(['pending_review', 'verified', 'needs_update', 'rejected']).default('pending_review'),
  isPublished: z.boolean().default(false),
});

adminRouter.get('/results', asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT r.id, r.slug, r.exam_name AS "examName", r.organization_id AS "organizationId",
            o.short_name AS "organizationShort", r.category_id AS "categoryId",
            r.result_date::text AS "resultDate", r.result_status AS "resultStatus",
            r.result_url AS "resultUrl", r.source_url AS "sourceUrl",
            r.verification_status AS "verificationStatus",
            r.is_published AS "isPublished", r.is_sample_data AS "isSampleData"
     FROM results r JOIN organizations o ON o.id = r.organization_id
     ORDER BY r.created_at DESC`
  );
  res.json({ data: rows });
}));

adminRouter.post('/results', validateRequest(resultSchema), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof resultSchema>;
  assertCanPublish(b.isPublished, b.verificationStatus, false);
  const slug = `${ensureUniqueSlug(b.examName)}-${Date.now().toString(36)}`;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO results (slug, exam_name, organization_id, category_id, result_date, result_status, result_url, source_url, verification_status, last_verified_at, is_published, is_sample_data)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,FALSE) RETURNING id`,
    [slug, b.examName, b.organizationId, b.categoryId, b.resultDate, b.resultStatus, b.resultUrl, b.sourceUrl, b.verificationStatus, b.verificationStatus === 'verified' ? new Date() : null, b.isPublished]
  );
  res.status(201).json({ data: { id: rows[0].id } });
}));

adminRouter.patch('/results/:id', validateRequest(uuidParamSchema, 'params'), validateRequest(resultSchema.partial()), asyncHandler(async (req, res) => {
  const { id } = req.params as z.infer<typeof uuidParamSchema>;
  const b = req.body as Partial<z.infer<typeof resultSchema>>;
  const ex = (await pool.query('SELECT is_published, verification_status, is_sample_data FROM results WHERE id = $1', [id])).rows[0];
  if (!ex) throw new AppError(404, 'NOT_FOUND', 'Result not found.');
  assertCanPublish(b.isPublished ?? ex.is_published, b.verificationStatus ?? ex.verification_status, ex.is_sample_data);
  const map: Record<string, string> = {
    examName: 'exam_name', organizationId: 'organization_id', categoryId: 'category_id',
    resultDate: 'result_date', resultStatus: 'result_status', resultUrl: 'result_url',
    sourceUrl: 'source_url', verificationStatus: 'verification_status', isPublished: 'is_published',
  };
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const [k, c] of Object.entries(map)) {
    if (k in b) { params.push((b as Record<string, unknown>)[k]); sets.push(`${c} = $${params.length}`); }
  }
  if (b.verificationStatus === 'verified') sets.push('last_verified_at = NOW()');
  if (sets.length > 0) await pool.query(`UPDATE results SET ${sets.join(', ')} WHERE id = $1`, params);
  res.json({ message: 'Result updated.' });
}));

adminRouter.delete('/results/:id', validateRequest(uuidParamSchema, 'params'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM results WHERE id = $1', [req.params.id]);
  res.json({ message: 'Result deleted.' });
}));

// ---------------------------------------------------------------------------
// D. Answer Keys Management
// ---------------------------------------------------------------------------

const answerKeySchema = z.object({
  examName: z.string().trim().min(3).max(250),
  organizationId: z.coerce.number().int().positive(),
  categoryId: optionalPositiveInt,
  publicationDate: optionalDateStr,
  objectionDeadline: optionalDateStr,
  answerKeyUrl: optionalSafeUrl,
  sourceUrl: safeHttpUrl,
  status: z.enum(['provisional', 'final', 'archived']).default('provisional'),
  verificationStatus: z.enum(['pending_review', 'verified', 'needs_update', 'rejected']).default('pending_review'),
  isPublished: z.boolean().default(false),
});

adminRouter.get('/answer-keys', asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT ak.id, ak.slug, ak.exam_name AS "examName", ak.organization_id AS "organizationId",
            o.short_name AS "organizationShort", ak.category_id AS "categoryId",
            ak.publication_date::text AS "publicationDate", ak.objection_deadline::text AS "objectionDeadline",
            ak.answer_key_url AS "answerKeyUrl", ak.source_url AS "sourceUrl",
            ak.status, ak.verification_status AS "verificationStatus",
            ak.is_published AS "isPublished", ak.is_sample_data AS "isSampleData"
     FROM answer_keys ak JOIN organizations o ON o.id = ak.organization_id
     ORDER BY ak.created_at DESC`
  );
  res.json({ data: rows });
}));

adminRouter.post('/answer-keys', validateRequest(answerKeySchema), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof answerKeySchema>;
  assertCanPublish(b.isPublished, b.verificationStatus, false);
  const slug = `${ensureUniqueSlug(b.examName)}-${Date.now().toString(36)}`;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO answer_keys (slug, exam_name, organization_id, category_id, publication_date, objection_deadline, answer_key_url, source_url, status, verification_status, last_verified_at, is_published, is_sample_data)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,FALSE) RETURNING id`,
    [slug, b.examName, b.organizationId, b.categoryId, b.publicationDate, b.objectionDeadline, b.answerKeyUrl, b.sourceUrl, b.status, b.verificationStatus, b.verificationStatus === 'verified' ? new Date() : null, b.isPublished]
  );
  res.status(201).json({ data: { id: rows[0].id } });
}));

adminRouter.patch('/answer-keys/:id', validateRequest(uuidParamSchema, 'params'), validateRequest(answerKeySchema.partial()), asyncHandler(async (req, res) => {
  const { id } = req.params as z.infer<typeof uuidParamSchema>;
  const b = req.body as Partial<z.infer<typeof answerKeySchema>>;
  const ex = (await pool.query('SELECT is_published, verification_status, is_sample_data FROM answer_keys WHERE id = $1', [id])).rows[0];
  if (!ex) throw new AppError(404, 'NOT_FOUND', 'Answer key not found.');
  assertCanPublish(b.isPublished ?? ex.is_published, b.verificationStatus ?? ex.verification_status, ex.is_sample_data);
  const map: Record<string, string> = {
    examName: 'exam_name', organizationId: 'organization_id', categoryId: 'category_id',
    publicationDate: 'publication_date', objectionDeadline: 'objection_deadline',
    answerKeyUrl: 'answer_key_url', sourceUrl: 'source_url', status: 'status',
    verificationStatus: 'verification_status', isPublished: 'is_published',
  };
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const [k, c] of Object.entries(map)) {
    if (k in b) { params.push((b as Record<string, unknown>)[k]); sets.push(`${c} = $${params.length}`); }
  }
  if (b.verificationStatus === 'verified') sets.push('last_verified_at = NOW()');
  if (sets.length > 0) await pool.query(`UPDATE answer_keys SET ${sets.join(', ')} WHERE id = $1`, params);
  res.json({ message: 'Answer key updated.' });
}));

adminRouter.delete('/answer-keys/:id', validateRequest(uuidParamSchema, 'params'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM answer_keys WHERE id = $1', [req.params.id]);
  res.json({ message: 'Answer key deleted.' });
}));

// ---------------------------------------------------------------------------
// E. Exam Calendar Management
// ---------------------------------------------------------------------------

const examEventSchema = z.object({
  title: z.string().trim().min(3).max(250),
  organizationId: optionalPositiveInt,
  categoryId: optionalPositiveInt,
  eventType: z.enum(['exam_date', 'application_start', 'application_deadline', 'admit_card', 'result_date', 'answer_key', 'other']),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  endDate: optionalDateStr,
  applicationStatus: optionalText,
  description: optionalText,
  officialUrl: optionalSafeUrl,
  isPublished: z.boolean().default(true),
});

adminRouter.get('/exam-events', asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT e.id, e.title, e.organization_id AS "organizationId", o.short_name AS "organizationShort",
            e.category_id AS "categoryId", e.event_type AS "eventType",
            e.event_date::text AS "eventDate", e.end_date::text AS "endDate",
            e.application_status AS "applicationStatus", e.description,
            e.official_url AS "officialUrl", e.is_published AS "isPublished",
            e.is_sample_data AS "isSampleData"
     FROM exam_events e LEFT JOIN organizations o ON o.id = e.organization_id
     ORDER BY e.event_date ASC`
  );
  res.json({ data: rows });
}));

adminRouter.post('/exam-events', validateRequest(examEventSchema), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof examEventSchema>;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO exam_events (title, organization_id, category_id, event_type, event_date, end_date, application_status, description, official_url, is_published, is_sample_data)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,FALSE) RETURNING id`,
    [b.title, b.organizationId, b.categoryId, b.eventType, b.eventDate, b.endDate, b.applicationStatus, b.description, b.officialUrl, b.isPublished]
  );
  res.status(201).json({ data: { id: rows[0].id } });
}));

adminRouter.patch('/exam-events/:id', validateRequest(uuidParamSchema, 'params'), validateRequest(examEventSchema.partial()), asyncHandler(async (req, res) => {
  const { id } = req.params as z.infer<typeof uuidParamSchema>;
  const b = req.body as Partial<z.infer<typeof examEventSchema>>;
  const map: Record<string, string> = {
    title: 'title', organizationId: 'organization_id', categoryId: 'category_id',
    eventType: 'event_type', eventDate: 'event_date', endDate: 'end_date',
    applicationStatus: 'application_status', description: 'description',
    officialUrl: 'official_url', isPublished: 'is_published',
  };
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const [k, c] of Object.entries(map)) {
    if (k in b) { params.push((b as Record<string, unknown>)[k]); sets.push(`${c} = $${params.length}`); }
  }
  if (sets.length > 0) await pool.query(`UPDATE exam_events SET ${sets.join(', ')} WHERE id = $1`, params);
  res.json({ message: 'Exam event updated.' });
}));

adminRouter.delete('/exam-events/:id', validateRequest(uuidParamSchema, 'params'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM exam_events WHERE id = $1', [req.params.id]);
  res.json({ message: 'Exam event removed.' });
}));

// ---------------------------------------------------------------------------
// F. User Management
// ---------------------------------------------------------------------------

adminRouter.get('/users', validateRequest(listSearchSchema, 'query'), asyncHandler(async (req, res) => {
  const { q, page, limit } = req.query as unknown as z.infer<typeof listSearchSchema>;
  const offset = (page - 1) * limit;
  const params: unknown[] = [];
  let where = '';
  if (q) {
    params.push(`%${q}%`);
    where = 'WHERE (u.full_name ILIKE $1 OR u.email ILIKE $1)';
  }
  const [countRes, rowsRes] = await Promise.all([
    pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM users u ${where}`, params),
    pool.query(
      `SELECT u.id, u.full_name AS "fullName", u.email, u.status,
              u.preferred_state AS "preferredState",
              u.last_login_at AS "lastLoginAt", u.created_at AS "createdAt",
              (SELECT COUNT(*)::int FROM saved_jobs sj WHERE sj.user_id = u.id) AS "savedJobsCount",
              (SELECT COUNT(*)::int FROM saved_exams se WHERE se.user_id = u.id) AS "savedExamsCount"
       FROM users u ${where}
       ORDER BY u.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);
  res.json({
    data: rowsRes.rows.map((u) => ({
      ...u,
      createdAtFormatted: formatDateIST(u.createdAt),
      lastLoginFormatted: formatDateIST(u.lastLoginAt),
    })),
    pagination: {
      page,
      limit,
      total: countRes.rows[0]?.total ?? 0,
      totalPages: Math.max(1, Math.ceil((countRes.rows[0]?.total ?? 0) / limit)),
    },
  });
}));

adminRouter.patch(
  '/users/:id/status',
  validateRequest(uuidParamSchema, 'params'),
  validateRequest(z.object({ status: z.enum(['active', 'suspended']) })),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof uuidParamSchema>;
    const { status } = req.body as { status: 'active' | 'suspended' };

    const result = await pool.query('UPDATE users SET status = $2 WHERE id = $1 RETURNING id', [id, status]);
    if ((result.rowCount ?? 0) === 0) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    // Immediately terminate active sessions when suspending an account
    if (status === 'suspended') {
      await pool.query('DELETE FROM sessions WHERE user_id = $1', [id]);
    }
    res.json({ message: status === 'suspended' ? 'Account suspended and sessions revoked.' : 'Account reactivated.' });
  })
);

// ---------------------------------------------------------------------------
// G. Announcements Management
// ---------------------------------------------------------------------------

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(250),
  summary: z.string().trim().min(3).max(1000),
  body: optionalText,
  priority: z.enum(['normal', 'important', 'urgent']).default('normal'),
  organizationId: optionalPositiveInt,
  officialUrl: optionalSafeUrl,
  isPublished: z.boolean().default(true),
});

adminRouter.get('/announcements', asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT a.id, a.slug, a.title, a.summary, a.body, a.priority,
            a.organization_id AS "organizationId", o.short_name AS "organizationShort",
            a.official_url AS "officialUrl", a.published_at AS "publishedAt",
            a.is_published AS "isPublished", a.is_sample_data AS "isSampleData"
     FROM announcements a LEFT JOIN organizations o ON o.id = a.organization_id
     ORDER BY a.created_at DESC`
  );
  res.json({
    data: rows.map((r) => ({ ...r, publishedAtFormatted: formatDateIST(r.publishedAt) })),
  });
}));

adminRouter.post('/announcements', validateRequest(announcementSchema), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof announcementSchema>;
  const slug = `${ensureUniqueSlug(b.title)}-${Date.now().toString(36)}`;
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO announcements (slug, title, summary, body, priority, organization_id, official_url, published_at, is_published, is_sample_data)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE) RETURNING id`,
    [slug, b.title, b.summary, b.body, b.priority, b.organizationId, b.officialUrl, b.isPublished ? new Date() : null, b.isPublished]
  );
  res.status(201).json({ data: { id: rows[0].id } });
}));

adminRouter.patch('/announcements/:id', validateRequest(uuidParamSchema, 'params'), validateRequest(announcementSchema.partial()), asyncHandler(async (req, res) => {
  const { id } = req.params as z.infer<typeof uuidParamSchema>;
  const b = req.body as Partial<z.infer<typeof announcementSchema>>;
  const map: Record<string, string> = {
    title: 'title', summary: 'summary', body: 'body', priority: 'priority',
    organizationId: 'organization_id', officialUrl: 'official_url', isPublished: 'is_published',
  };
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const [k, c] of Object.entries(map)) {
    if (k in b) { params.push((b as Record<string, unknown>)[k]); sets.push(`${c} = $${params.length}`); }
  }
  if (b.isPublished === true) sets.push('published_at = COALESCE(published_at, NOW())');
  if (sets.length > 0) await pool.query(`UPDATE announcements SET ${sets.join(', ')} WHERE id = $1`, params);
  res.json({ message: 'Announcement updated.' });
}));

adminRouter.delete('/announcements/:id', validateRequest(uuidParamSchema, 'params'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM announcements WHERE id = $1', [req.params.id]);
  res.json({ message: 'Announcement deleted.' });
}));

// ---------------------------------------------------------------------------
// H. Storage & Retention Management (Keep Free-Tier Cloud DB Lean)
// ---------------------------------------------------------------------------

adminRouter.get(
  '/storage',
  asyncHandler(async (_req, res) => {
    const stats = await getStorageStats();
    res.json({ data: stats });
  })
);

adminRouter.post(
  '/storage/cleanup',
  asyncHandler(async (_req, res) => {
    const cleanup = await runStorageCleanup();
    const stats = await getStorageStats();
    res.json({ data: { cleanup, stats } });
  })
);
