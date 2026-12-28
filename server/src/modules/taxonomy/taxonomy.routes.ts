import { Router } from 'express';
import { pool } from '../../config/db.js';
import { asyncHandler } from '../../middleware/validate.js';

export const taxonomyRouter = Router();

taxonomyRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT
         c.id,
         c.name,
         c.slug,
         c.description,
         c.is_popular AS "isPopular",
         COUNT(j.id) FILTER (WHERE j.is_published = TRUE AND j.status IN ('open', 'upcoming'))::int AS "activeJobsCount"
       FROM job_categories c
       LEFT JOIN jobs j ON j.category_id = c.id
       GROUP BY c.id
       ORDER BY c.display_order ASC, c.name ASC`
    );

    res.json({ data: rows });
  })
);

taxonomyRouter.get(
  '/organizations',
  asyncHandler(async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT
         o.id,
         o.name,
         o.short_name AS "shortName",
         o.slug,
         o.org_type AS "orgType",
         o.state,
         o.official_website AS "officialWebsite"
       FROM organizations o
       ORDER BY o.name ASC`
    );

    res.json({ data: rows });
  })
);

taxonomyRouter.get(
  '/qualifications',
  asyncHandler(async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT id, name, slug
       FROM qualifications
       ORDER BY sort_order ASC, name ASC`
    );

    res.json({ data: rows });
  })
);

taxonomyRouter.get(
  '/states',
  asyncHandler(async (_req, res) => {
    const { rows } = await pool.query<{ state: string }>(
      `SELECT state
       FROM (
         SELECT state FROM jobs WHERE is_published = TRUE AND status <> 'archived'
         UNION
         SELECT state FROM organizations WHERE state IS NOT NULL
       ) s
       WHERE state IS NOT NULL AND TRIM(state) <> ''
       GROUP BY state
       ORDER BY CASE WHEN state = 'All India' THEN 0 ELSE 1 END, state ASC`
    );

    res.json({ data: rows.map((row) => row.state) });
  })
);
