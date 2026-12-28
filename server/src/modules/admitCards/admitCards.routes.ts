import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { daysUntilIST, formatDateIST } from '../../utils/dates.js';

export const admitCardsRouter = Router();

const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  organization: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(['all', 'released', 'upcoming']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

admitCardsRouter.get(
  '/',
  validateRequest(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof listQuerySchema>;
    const conditions: string[] = ['ac.is_published = TRUE', "ac.status <> 'archived'"];
    const params: unknown[] = [];

    if (query.q) {
      params.push(`%${query.q}%`);
      const idx = params.length;
      conditions.push(`(ac.exam_name ILIKE $${idx} OR o.name ILIKE $${idx} OR o.short_name ILIKE $${idx})`);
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
      conditions.push(`ac.status = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const offset = (query.page - 1) * query.limit;

    const [countRes, rowsRes] = await Promise.all([
      pool.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM admit_cards ac
         JOIN organizations o ON o.id = ac.organization_id
         LEFT JOIN job_categories c ON c.id = ac.category_id
         ${whereClause}`,
        params
      ),
      pool.query(
        `SELECT
           ac.id, ac.slug, ac.exam_name, ac.release_date::text, ac.exam_date::text,
           ac.exam_date_text, ac.download_url, ac.source_url, ac.status,
           ac.verification_status, ac.last_verified_at, ac.is_sample_data,
           o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
           c.name AS category_name, c.slug AS category_slug,
           j.slug AS job_slug
         FROM admit_cards ac
         JOIN organizations o ON o.id = ac.organization_id
         LEFT JOIN job_categories c ON c.id = ac.category_id
         LEFT JOIN jobs j ON j.id = ac.job_id
         ${whereClause}
         ORDER BY ac.release_date DESC NULLS LAST, ac.created_at DESC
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
        releaseDate: row.release_date ? String(row.release_date).slice(0, 10) : null,
        releaseDateFormatted: formatDateIST(row.release_date),
        examDate: row.exam_date ? String(row.exam_date).slice(0, 10) : null,
        examDateFormatted: row.exam_date ? formatDateIST(row.exam_date) : row.exam_date_text,
        daysUntilExam: daysUntilIST(row.exam_date),
        downloadUrl: row.download_url,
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
