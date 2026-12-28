import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { daysUntilIST, formatDateIST } from '../../utils/dates.js';

export const answerKeysRouter = Router();

const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  organization: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(['all', 'provisional', 'final']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

answerKeysRouter.get(
  '/',
  validateRequest(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof listQuerySchema>;
    const conditions: string[] = ['ak.is_published = TRUE', "ak.status <> 'archived'"];
    const params: unknown[] = [];

    if (query.q) {
      params.push(`%${query.q}%`);
      const idx = params.length;
      conditions.push(`(ak.exam_name ILIKE $${idx} OR o.name ILIKE $${idx} OR o.short_name ILIKE $${idx})`);
    }
    if (query.organization) {
      params.push(query.organization);
      conditions.push(`o.slug = $${params.length}`);
    }
    if (query.category) {
      params.push(query.category);
      conditions.push(`c.slug = $${params.length}`);
    }
    if (query.status !== 'all') {
      params.push(query.status);
      conditions.push(`ak.status = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM answer_keys ak
         JOIN organizations o ON o.id = ak.organization_id
         LEFT JOIN job_categories c ON c.id = ak.category_id
         ${whereClause}`,
        params
      ),
      pool.query(
        `SELECT
           ak.id, ak.slug, ak.exam_name, ak.publication_date::text, ak.objection_deadline::text,
           ak.answer_key_url, ak.source_url, ak.status, ak.verification_status,
           ak.last_verified_at, ak.is_sample_data,
           o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
           c.name AS category_name, c.slug AS category_slug,
           j.slug AS job_slug
         FROM answer_keys ak
         JOIN organizations o ON o.id = ak.organization_id
         LEFT JOIN job_categories c ON c.id = ak.category_id
         LEFT JOIN jobs j ON j.id = ak.job_id
         ${whereClause}
         ORDER BY ak.publication_date DESC NULLS LAST, ak.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, query.limit, offset]
      ),
    ]);

    const total = countRes.rows[0]?.total ?? 0;

    res.json({
      data: rowsRes.rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        examName: row.exam_name,
        organization: {
          name: row.organization_name,
          shortName: row.organization_short,
          slug: row.organization_slug,
        },
        category: row.category_slug ? { name: row.category_name, slug: row.category_slug } : null,
        jobSlug: row.job_slug,
        publicationDate: row.publication_date ? String(row.publication_date).slice(0, 10) : null,
        publicationDateFormatted: formatDateIST(row.publication_date),
        objectionDeadline: row.objection_deadline ? String(row.objection_deadline).slice(0, 10) : null,
        objectionDeadlineFormatted: formatDateIST(row.objection_deadline),
        objectionDaysRemaining: daysUntilIST(row.objection_deadline),
        answerKeyUrl: row.answer_key_url,
        sourceUrl: row.source_url,
        status: row.status,
        verificationStatus: row.verification_status,
        lastVerifiedFormatted: formatDateIST(row.last_verified_at),
        isSampleData: row.is_sample_data,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  })
);
