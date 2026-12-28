import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { formatDateIST } from '../../utils/dates.js';

export const resultsRouter = Router();

const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  organization: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(['all', 'declared', 'awaited', 'revised', 'final_merit']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

resultsRouter.get(
  '/',
  validateRequest(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof listQuerySchema>;
    const conditions: string[] = ['r.is_published = TRUE'];
    const params: unknown[] = [];

    if (query.q) {
      params.push(`%${query.q}%`);
      const idx = params.length;
      conditions.push(`(r.exam_name ILIKE $${idx} OR o.name ILIKE $${idx} OR o.short_name ILIKE $${idx})`);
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
      conditions.push(`r.result_status = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM results r
         JOIN organizations o ON o.id = r.organization_id
         LEFT JOIN job_categories c ON c.id = r.category_id
         ${whereClause}`,
        params
      ),
      pool.query(
        `SELECT
           r.id, r.slug, r.exam_name, r.result_date::text, r.result_status,
           r.result_url, r.source_url, r.verification_status, r.last_verified_at, r.is_sample_data,
           o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
           c.name AS category_name, c.slug AS category_slug,
           j.slug AS job_slug
         FROM results r
         JOIN organizations o ON o.id = r.organization_id
         LEFT JOIN job_categories c ON c.id = r.category_id
         LEFT JOIN jobs j ON j.id = r.job_id
         ${whereClause}
         ORDER BY r.result_date DESC NULLS LAST, r.created_at DESC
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
        resultDate: row.result_date ? String(row.result_date).slice(0, 10) : null,
        resultDateFormatted: formatDateIST(row.result_date),
        resultStatus: row.result_status,
        resultUrl: row.result_url,
        sourceUrl: row.source_url,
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
