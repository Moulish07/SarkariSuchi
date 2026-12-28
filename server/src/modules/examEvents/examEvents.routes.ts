import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../config/db.js';
import { asyncHandler, validateRequest } from '../../middleware/validate.js';
import { classifyDeadlineBucket, daysUntilIST, formatDateIST, todayIST } from '../../utils/dates.js';

export const examEventsRouter = Router();

const calendarQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2035).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  eventType: z
    .enum([
      'all',
      'exam_date',
      'application_start',
      'application_deadline',
      'admit_card',
      'result_date',
      'answer_key',
      'other',
    ])
    .default('all'),
  organization: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
});

examEventsRouter.get(
  '/',
  validateRequest(calendarQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as z.infer<typeof calendarQuerySchema>;
    const todayIso = todayIST();
    const defaultYear = Number(todayIso.slice(0, 4));
    const defaultMonth = Number(todayIso.slice(5, 7));

    const year = query.year ?? defaultYear;
    const month = query.month ?? defaultMonth;

    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextMonthYear = month === 12 ? year + 1 : year;
    const nextMonthNum = month === 12 ? 1 : month + 1;
    const monthEndExclusive = `${nextMonthYear}-${String(nextMonthNum).padStart(2, '0')}-01`;

    // 1. Explicit exam_events rows
    const evParams: unknown[] = [monthStart, monthEndExclusive];
    const evConds: string[] = [
      'e.is_published = TRUE',
      'e.event_date >= $1::date',
      'e.event_date < $2::date',
    ];
    if (query.eventType !== 'all') {
      evParams.push(query.eventType);
      evConds.push(`e.event_type = $${evParams.length}`);
    }
    if (query.organization) {
      evParams.push(query.organization);
      evConds.push(`o.slug = $${evParams.length}`);
    }
    if (query.category) {
      evParams.push(query.category);
      evConds.push(`c.slug = $${evParams.length}`);
    }

    // 2. Synthesized job application deadlines & starts for the same month
    const jobParams: unknown[] = [monthStart, monthEndExclusive];
    const jobConds: string[] = ['j.is_published = TRUE', "j.status <> 'archived'"];
    if (query.organization) {
      jobParams.push(query.organization);
      jobConds.push(`o.slug = $${jobParams.length}`);
    }
    if (query.category) {
      jobParams.push(query.category);
      jobConds.push(`c.slug = $${jobParams.length}`);
    }

    const savedSetPromise =
      req.principal?.principalType === 'user'
        ? pool
            .query<{ exam_event_id: string }>(
              'SELECT exam_event_id FROM saved_exams WHERE user_id = $1',
              [req.principal.id]
            )
            .then((r) => new Set(r.rows.map((row) => row.exam_event_id)))
        : Promise.resolve(new Set<string>());

    const [eventsRes, jobsRes, savedSet] = await Promise.all([
      pool.query(
        `SELECT
           e.id, e.title, e.event_type, e.event_date::text, e.end_date::text,
           e.application_status, e.description, e.official_url, e.is_sample_data,
           o.short_name AS organization_short, o.name AS organization_name,
           c.name AS category_name,
           j.slug AS job_slug
         FROM exam_events e
         LEFT JOIN organizations o ON o.id = e.organization_id
         LEFT JOIN job_categories c ON c.id = e.category_id
         LEFT JOIN jobs j ON j.id = e.job_id
         WHERE ${evConds.join(' AND ')}
         ORDER BY e.event_date ASC, e.title ASC`,
        evParams
      ),
      query.eventType === 'all' ||
      query.eventType === 'application_deadline' ||
      query.eventType === 'application_start'
        ? pool.query(
            `SELECT
               j.id, j.slug, j.title, j.application_start_date::text, j.application_end_date::text,
               j.status, j.is_sample_data,
               o.short_name AS organization_short, o.name AS organization_name,
               c.name AS category_name
             FROM jobs j
             JOIN organizations o ON o.id = j.organization_id
             JOIN job_categories c ON c.id = j.category_id
             WHERE ${jobConds.join(' AND ')}
               AND (
                 (j.application_end_date >= $1::date AND j.application_end_date < $2::date)
                 OR (j.application_start_date >= $1::date AND j.application_start_date < $2::date)
               )
             ORDER BY j.application_end_date ASC NULLS LAST`,
            jobParams
          )
        : Promise.resolve({ rows: [] }),
      savedSetPromise,
    ]);

    const items: Array<{
      id: string;
      source: 'exam_event' | 'job_milestone';
      bookmarkable: boolean;
      isSaved: boolean;
      title: string;
      eventType: string;
      eventDate: string;
      eventDateFormatted: string | null;
      daysRemaining: number | null;
      deadlineBucket: string;
      applicationStatus: string | null;
      organizationShort: string | null;
      organizationName: string | null;
      categoryName: string | null;
      jobSlug: string | null;
      officialUrl: string | null;
      isSampleData: boolean;
    }> = [];

    for (const row of eventsRes.rows) {
      const dateIso = String(row.event_date).slice(0, 10);
      const daysRemaining = daysUntilIST(dateIso);
      items.push({
        id: row.id,
        source: 'exam_event',
        bookmarkable: true,
        isSaved: savedSet.has(row.id),
        title: row.title,
        eventType: row.event_type,
        eventDate: dateIso,
        eventDateFormatted: formatDateIST(dateIso),
        daysRemaining,
        deadlineBucket: classifyDeadlineBucket(daysRemaining),
        applicationStatus: row.application_status,
        organizationShort: row.organization_short,
        organizationName: row.organization_name,
        categoryName: row.category_name,
        jobSlug: row.job_slug,
        officialUrl: row.official_url,
        isSampleData: row.is_sample_data,
      });
    }

    // Deduplicate synthesized job milestones against explicit exam_events on the same day, type, and org
    const explicitKeys = new Set(
      items.map((item) => `${item.eventDate}|${item.eventType}|${(item.organizationShort ?? '').toLowerCase()}`)
    );

    for (const job of jobsRes.rows) {
      const endIso = job.application_end_date ? String(job.application_end_date).slice(0, 10) : null;
      const startIso = job.application_start_date ? String(job.application_start_date).slice(0, 10) : null;
      const orgKey = (job.organization_short ?? '').toLowerCase();

      if (
        endIso &&
        endIso >= monthStart &&
        endIso < monthEndExclusive &&
        (query.eventType === 'all' || query.eventType === 'application_deadline') &&
        !explicitKeys.has(`${endIso}|application_deadline|${orgKey}`)
      ) {
        const daysRemaining = daysUntilIST(endIso);
        items.push({
          id: `job-end-${job.id}`,
          source: 'job_milestone',
          bookmarkable: false,
          isSaved: false,
          title: `Last Date: ${job.title}`,
          eventType: 'application_deadline',
          eventDate: endIso,
          eventDateFormatted: formatDateIST(endIso),
          daysRemaining,
          deadlineBucket: classifyDeadlineBucket(daysRemaining),
          applicationStatus: daysRemaining !== null && daysRemaining < 0 ? 'Closed' : 'Open',
          organizationShort: job.organization_short,
          organizationName: job.organization_name,
          categoryName: job.category_name,
          jobSlug: job.slug,
          officialUrl: null,
          isSampleData: job.is_sample_data,
        });
      }

      if (
        startIso &&
        startIso >= monthStart &&
        startIso < monthEndExclusive &&
        (query.eventType === 'all' || query.eventType === 'application_start') &&
        !explicitKeys.has(`${startIso}|application_start|${orgKey}`)
      ) {
        const daysRemaining = daysUntilIST(startIso);
        items.push({
          id: `job-start-${job.id}`,
          source: 'job_milestone',
          bookmarkable: false,
          isSaved: false,
          title: `Applications Open: ${job.title}`,
          eventType: 'application_start',
          eventDate: startIso,
          eventDateFormatted: formatDateIST(startIso),
          daysRemaining,
          deadlineBucket: classifyDeadlineBucket(daysRemaining),
          applicationStatus: job.status,
          organizationShort: job.organization_short,
          organizationName: job.organization_name,
          categoryName: job.category_name,
          jobSlug: job.slug,
          officialUrl: null,
          isSampleData: job.is_sample_data,
        });
      }
    }

    items.sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.title.localeCompare(b.title));

    res.json({
      data: {
        year,
        month,
        todayIST: todayIso,
        events: items,
      },
    });
  })
);
