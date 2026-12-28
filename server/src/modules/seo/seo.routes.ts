import { Router } from 'express';
import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { asyncHandler } from '../../middleware/validate.js';

export const seoRouter = Router();

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const STATIC_PATHS = [
  '/',
  '/jobs',
  '/admit-cards',
  '/results',
  '/answer-keys',
  '/exam-calendar',
  '/categories',
  '/about',
  '/contact',
  '/privacy',
  '/disclaimer',
  '/terms',
];

seoRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /dashboard',
      'Disallow: /api/',
      `Sitemap: ${env.PUBLIC_SITE_URL}/sitemap.xml`,
      '',
    ].join('\n')
  );
});

seoRouter.get('/ads.txt', (_req, res) => {
  const explicitLine = env.ADSENSE_TXT_LINE?.trim();
  if (explicitLine) {
    res.type('text/plain; charset=utf-8').send(`${explicitLine}\n`);
    return;
  }

  const clientMatch = env.ADSENSE_CLIENT_ID?.trim().match(/^ca-(pub-\d{10,20})$/);
  if (clientMatch) {
    res
      .type('text/plain; charset=utf-8')
      .send(`google.com, ${clientMatch[1]}, DIRECT, f08c47fec0942fa0\n`);
    return;
  }

  res.status(404).type('text/plain; charset=utf-8').send('ads.txt is not configured.\n');
});

seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (_req, res) => {
    const siteUrl = env.PUBLIC_SITE_URL.replace(/\/+$/, '');
    const entries: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> =
      STATIC_PATHS.map((p) => ({
        loc: `${siteUrl}${p}`,
        changefreq: p === '/' || p === '/jobs' ? 'daily' : 'weekly',
        priority: p === '/' ? '1.0' : p === '/jobs' ? '0.9' : '0.7',
      }));

    try {
      const { rows } = await pool.query<{ slug: string; updated_at: Date }>(
        `SELECT slug, updated_at
         FROM jobs
         WHERE is_published = TRUE AND status <> 'archived'
         ORDER BY publication_date DESC NULLS LAST
         LIMIT 5000`
      );
      for (const row of rows) {
        entries.push({
          loc: `${siteUrl}/jobs/${row.slug}`,
          lastmod: new Date(row.updated_at).toISOString().slice(0, 10),
          changefreq: 'daily',
          priority: '0.8',
        });
      }
    } catch {
      // Fall back to static routes if DB is temporarily unavailable
    }

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries.map((entry) => {
        const lastmodTag = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
        return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmodTag}<changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`;
      }),
      '</urlset>',
    ].join('\n');

    res.type('application/xml').send(xml);
  })
);
