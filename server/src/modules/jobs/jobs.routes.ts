import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { classifyDeadlineBucket, daysUntilIST, formatDateIST } from '../../utils/dates.js';

export const jobsRouter = Router();

const listJobsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  organization: z.string().trim().max(80).optional(),
  qualification: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  employmentType: z
    .enum(['Permanent', 'Contractual', 'Apprenticeship', 'Fellowship', 'Deputation', 'Temporary'])
    .optional(),
  status: z.enum(['open', 'upcoming', 'closed', 'all']).default('all'),
  deadline: z.enum(['all', 'due_3', 'due_7', 'due_15', 'open_only', 'expired']).default('all'),
  sort: z.enum(['latest', 'deadline', 'vacancies']).default('latest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(220).regex(/^[a-z0-9-]+$/i),
});

interface JobListRow {
  id: string;
  slug: string;
  title: string;
  notification_number: string | null;
  organization_name: string;
  organization_short: string;
  organization_slug: string;
  category_name: string;
  category_slug: string;
  state: string;
  employment_type: string;
  total_vacancies: number | null;
  vacancy_label: string | null;
  qualification_summary: string;
  application_start_date: string | null;
  application_end_date: string | null;
  publication_date: string | null;
  last_verified_at: string | null;
  status: string;
  verification_status: string;
  is_sample_data: boolean;
}

function mapJobSummary(row: JobListRow) {
  const endDate = row.application_end_date ? String(row.application_end_date).slice(0, 10) : null;
  const startDate = row.application_start_date ? String(row.application_start_date).slice(0, 10) : null;
  const daysRemaining = daysUntilIST(endDate);
  const effectiveStatus =
    row.status === 'open' && daysRemaining !== null && daysRemaining < 0 ? 'closed' : row.status;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    notificationNumber: row.notification_number,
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
    employmentType: row.employment_type,
    totalVacancies: row.total_vacancies,
    vacancyLabel: row.vacancy_label,
    qualificationSummary: row.qualification_summary,
    applicationStartDate: startDate,
    applicationStartDateFormatted: formatDateIST(startDate),
    applicationEndDate: endDate,
    applicationEndDateFormatted: formatDateIST(endDate),
    publicationDate: row.publication_date,
    publicationDateFormatted: formatDateIST(row.publication_date),
    lastVerifiedAt: row.last_verified_at,
    lastVerifiedFormatted: formatDateIST(row.last_verified_at),
    daysRemaining,
    deadlineBucket: classifyDeadlineBucket(daysRemaining),
    status: effectiveStatus,
    verificationStatus: row.verification_status,
    isSampleData: row.is_sample_data,
  };
}

jobsRouter.get(
  '/',
  validateRequest(listJobsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof listJobsQuerySchema>;
    const conditions: string[] = ['j.is_published = TRUE', "j.status <> 'archived'"];
    const params: unknown[] = [];

    if (query.q) {
      params.push(`%${query.q}%`);
      const idx = params.length;
      conditions.push(
        `(j.title ILIKE $${idx} OR o.name ILIKE $${idx} OR o.short_name ILIKE $${idx} OR j.qualification_summary ILIKE $${idx} OR j.state ILIKE $${idx} OR COALESCE(j.notification_number, '') ILIKE $${idx})`
      );
    }

    if (query.category) {
      params.push(query.category);
      conditions.push(`c.slug = $${params.length}`);
    }

    if (query.organization) {
      params.push(query.organization);
      conditions.push(`o.slug = $${params.length}`);
    }

    if (query.state) {
      params.push(query.state);
      conditions.push(`LOWER(j.state) = LOWER($${params.length})`);
    }

    if (query.employmentType) {
      params.push(query.employmentType);
      conditions.push(`j.employment_type = $${params.length}`);
    }

    if (query.qualification) {
      params.push(query.qualification);
      conditions.push(
        `EXISTS (
          SELECT 1 FROM job_qualifications jq
          JOIN qualifications q ON q.id = jq.qualification_id
          WHERE jq.job_id = j.id AND q.slug = $${params.length}
        )`
      );
    }

    if (query.status === 'open') {
      conditions.push(
        `j.status = 'open' AND (j.application_end_date IS NULL OR j.application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date)`
      );
    } else if (query.status === 'closed') {
      conditions.push(
        `(j.status = 'closed' OR (j.application_end_date IS NOT NULL AND j.application_end_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::date))`
      );
    } else if (query.status === 'upcoming') {
      conditions.push(`j.status = 'upcoming'`);
    }

    if (query.deadline === 'due_3') {
      conditions.push(
        `j.application_end_date IS NOT NULL AND j.application_end_date BETWEEN (NOW() AT TIME ZONE 'Asia/Kolkata')::date AND (NOW() AT TIME ZONE 'Asia/Kolkata')::date + INTERVAL '3 days'`
      );
    } else if (query.deadline === 'due_7') {
      conditions.push(
        `j.application_end_date IS NOT NULL AND j.application_end_date BETWEEN (NOW() AT TIME ZONE 'Asia/Kolkata')::date AND (NOW() AT TIME ZONE 'Asia/Kolkata')::date + INTERVAL '7 days'`
      );
    } else if (query.deadline === 'due_15') {
      conditions.push(
        `j.application_end_date IS NOT NULL AND j.application_end_date BETWEEN (NOW() AT TIME ZONE 'Asia/Kolkata')::date AND (NOW() AT TIME ZONE 'Asia/Kolkata')::date + INTERVAL '15 days'`
      );
    } else if (query.deadline === 'open_only') {
      conditions.push(
        `j.application_end_date IS NOT NULL AND j.application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date`
      );
    } else if (query.deadline === 'expired') {
      conditions.push(
        `j.application_end_date IS NOT NULL AND j.application_end_date < (NOW() AT TIME ZONE 'Asia/Kolkata')::date`
      );
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    let orderBy = 'j.publication_date DESC NULLS LAST, j.created_at DESC';
    if (query.sort === 'deadline') {
      orderBy =
        "CASE WHEN j.application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date THEN 0 ELSE 1 END, j.application_end_date ASC NULLS LAST";
    } else if (query.sort === 'vacancies') {
      orderBy = 'j.total_vacancies DESC NULLS LAST, j.publication_date DESC NULLS LAST';
    }

    const offset = (query.page - 1) * query.limit;
    const countParams = [...params];
    const dataParams = [...params, query.limit, offset];

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM jobs j
         JOIN organizations o ON o.id = j.organization_id
         JOIN job_categories c ON c.id = j.category_id
         ${whereClause}`,
        countParams
      ),
      pool.query<JobListRow>(
        `SELECT
           j.id, j.slug, j.title, j.notification_number,
           o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
           c.name AS category_name, c.slug AS category_slug,
           j.state, j.employment_type, j.total_vacancies, j.vacancy_label,
           j.qualification_summary,
           j.application_start_date::text, j.application_end_date::text,
           j.publication_date, j.last_verified_at,
           j.status, j.verification_status, j.is_sample_data
         FROM jobs j
         JOIN organizations o ON o.id = j.organization_id
         JOIN job_categories c ON c.id = j.category_id
         ${whereClause}
         ORDER BY ${orderBy}
         LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
        dataParams
      ),
    ]);

    const total = countRes.rows[0]?.total ?? 0;

    res.json({
      data: rowsRes.rows.map(mapJobSummary),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  })
);

jobsRouter.get(
  '/:slug',
  validateRequest(slugParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const { slug } = req.params as z.infer<typeof slugParamSchema>;

    const { rows } = await pool.query(
      `SELECT
         j.id, j.slug, j.title, j.notification_number,
         o.id AS organization_id, o.name AS organization_name,
         o.short_name AS organization_short, o.slug AS organization_slug,
         o.official_website AS organization_website, o.org_type AS organization_type,
         c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
         j.state, j.employment_type, j.total_vacancies, j.vacancy_label,
         j.qualification_summary, j.age_limit_summary, j.age_min, j.age_max,
         j.age_relaxation_details, j.application_fee_summary,
         j.selection_process, j.salary_pay_scale,
         j.application_procedure, j.required_documents,
         j.vacancy_distribution_json,
         j.advertisement_date::text, j.application_start_date::text,
         j.application_end_date::text, j.exam_date_text,
         j.official_notification_url, j.official_application_url, j.source_url,
         j.publication_date, j.last_verified_at, j.verification_status,
         j.status, j.is_sample_data, j.updated_at
       FROM jobs j
       JOIN organizations o ON o.id = j.organization_id
       JOIN job_categories c ON c.id = j.category_id
       WHERE j.slug = $1 AND j.is_published = TRUE AND j.status <> 'archived'
       LIMIT 1`,
      [slug]
    );

    const row = rows[0];
    if (!row) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Recruitment notification not found.');
    }

    const [qualsRes, datesRes, relatedRes] = await Promise.all([
      pool.query<{ name: string; slug: string }>(
        `SELECT q.name, q.slug
         FROM job_qualifications jq
         JOIN qualifications q ON q.id = jq.qualification_id
         WHERE jq.job_id = $1
         ORDER BY q.sort_order ASC, q.name ASC`,
        [row.id]
      ),
      pool.query<{
        id: string;
        label: string;
        date_value: string | null;
        date_display: string;
      }>(
        `SELECT id::text, label, date_value::text, date_display
         FROM job_important_dates
         WHERE job_id = $1
         ORDER BY sort_order ASC, id ASC`,
        [row.id]
      ),
      pool.query<JobListRow>(
        `SELECT
           j.id, j.slug, j.title, j.notification_number,
           o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
           c.name AS category_name, c.slug AS category_slug,
           j.state, j.employment_type, j.total_vacancies, j.vacancy_label,
           j.qualification_summary,
           j.application_start_date::text, j.application_end_date::text,
           j.publication_date, j.last_verified_at,
           j.status, j.verification_status, j.is_sample_data
         FROM jobs j
         JOIN organizations o ON o.id = j.organization_id
         JOIN job_categories c ON c.id = j.category_id
         WHERE j.is_published = TRUE AND j.status <> 'archived'
           AND j.id <> $1
           AND (j.category_id = $2 OR j.organization_id = $3)
         ORDER BY j.publication_date DESC NULLS LAST
         LIMIT 4`,
        [row.id, row.category_id, row.organization_id]
      ),
    ]);

    const endDate = row.application_end_date ? String(row.application_end_date).slice(0, 10) : null;
    const startDate = row.application_start_date ? String(row.application_start_date).slice(0, 10) : null;
    const advDate = row.advertisement_date ? String(row.advertisement_date).slice(0, 10) : null;
    const daysRemaining = daysUntilIST(endDate);
    const effectiveStatus =
      row.status === 'open' && daysRemaining !== null && daysRemaining < 0 ? 'closed' : row.status;

    res.json({
      data: {
        id: row.id,
        slug: row.slug,
        title: row.title,
        notificationNumber: row.notification_number,
        organization: {
          name: row.organization_name,
          shortName: row.organization_short,
          slug: row.organization_slug,
          officialWebsite: row.organization_website,
          orgType: row.organization_type,
        },
        category: {
          name: row.category_name,
          slug: row.category_slug,
        },
        state: row.state,
        employmentType: row.employment_type,
        totalVacancies: row.total_vacancies,
        vacancyLabel: row.vacancy_label,
        qualificationSummary: row.qualification_summary,
        qualifications: qualsRes.rows,
        ageLimitSummary: row.age_limit_summary,
        ageMin: row.age_min,
        ageMax: row.age_max,
        ageRelaxationDetails: row.age_relaxation_details,
        applicationFeeSummary: row.application_fee_summary,
        selectionProcess: row.selection_process,
        salaryPayScale: row.salary_pay_scale,
        applicationProcedure: row.application_procedure,
        requiredDocuments: row.required_documents,
        vacancyDistribution: Array.isArray(row.vacancy_distribution_json)
          ? row.vacancy_distribution_json
          : [],
        advertisementDate: advDate,
        advertisementDateFormatted: formatDateIST(advDate),
        applicationStartDate: startDate,
        applicationStartDateFormatted: formatDateIST(startDate),
        applicationEndDate: endDate,
        applicationEndDateFormatted: formatDateIST(endDate),
        examDateText: row.exam_date_text,
        importantDates: datesRes.rows.map((d) => ({
          id: d.id,
          label: d.label,
          dateValue: d.date_value ? String(d.date_value).slice(0, 10) : null,
          dateDisplay: d.date_value ? (formatDateIST(d.date_value) ?? d.date_display) : d.date_display,
        })),
        officialNotificationUrl: row.official_notification_url,
        officialApplicationUrl: row.official_application_url,
        sourceUrl: row.source_url,
        publicationDate: row.publication_date,
        publicationDateFormatted: formatDateIST(row.publication_date),
        lastVerifiedAt: row.last_verified_at,
        lastVerifiedFormatted: formatDateIST(row.last_verified_at),
        updatedAt: row.updated_at,
        verificationStatus: row.verification_status,
        daysRemaining,
        deadlineBucket: classifyDeadlineBucket(daysRemaining),
        status: effectiveStatus,
        isSampleData: row.is_sample_data,
        relatedJobs: relatedRes.rows.map(mapJobSummary),
      },
    });
  })
);
