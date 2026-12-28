import { Router } from 'express';
import { pool } from '../../config/db.js';
import { asyncHandler } from '../../middleware/validate.js';
import { cachedFetch } from '../../utils/cache.js';

export const taxonomyRouter = Router();

// Canonical list ensuring every Indian State & Union Territory is selectable across filters & profiles.
const INDIAN_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

taxonomyRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const rows = await cachedFetch(
      'home:taxonomy:categories',
      async () => {
        const result = await pool.query(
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
        return result.rows;
      },
      120_000,
      600_000
    );

    res.json({ data: rows });
  })
);

taxonomyRouter.get(
  '/organizations',
  asyncHandler(async (_req, res) => {
    const rows = await cachedFetch(
      'home:taxonomy:organizations',
      async () => {
        const result = await pool.query(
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
        return result.rows;
      },
      300_000,
      900_000
    );

    res.json({ data: rows });
  })
);

taxonomyRouter.get(
  '/qualifications',
  asyncHandler(async (_req, res) => {
    const rows = await cachedFetch(
      'home:taxonomy:qualifications',
      async () => {
        const result = await pool.query(
          `SELECT id, name, slug
           FROM qualifications
           ORDER BY sort_order ASC, name ASC`
        );
        return result.rows;
      },
      600_000,
      1_800_000
    );

    res.json({ data: rows });
  })
);

taxonomyRouter.get(
  '/states',
  asyncHandler(async (_req, res) => {
    const states = await cachedFetch(
      'home:taxonomy:states',
      async () => {
        const { rows } = await pool.query<{ state: string }>(
          `SELECT state
           FROM (
             SELECT state FROM jobs WHERE is_published = TRUE AND status <> 'archived'
             UNION
             SELECT state FROM organizations WHERE state IS NOT NULL
           ) s
           WHERE state IS NOT NULL AND TRIM(state) <> ''
           GROUP BY state`
        );
        const set = new Set<string>(INDIAN_STATES_AND_UTS);
        for (const r of rows) {
          if (r.state && r.state !== 'All India') {
            set.add(r.state);
          }
        }
        return ['All India', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
      },
      300_000,
      900_000
    );

    res.json({ data: states });
  })
);
