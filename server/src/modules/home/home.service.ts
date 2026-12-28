import { pool } from '../../config/db.js';
import { classifyDeadlineBucket, daysUntilIST, formatDateIST, todayIST } from '../../utils/dates.js';

interface RawJobRow {
  id: string;
  slug: string;
  title: string;
  organization_name: string;
  organization_short: string;
  organization_slug: string;
  category_name: string;
  category_slug: string;
  state: string;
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

function mapJobSummary(row: RawJobRow) {
  const endDateIso = row.application_end_date ? String(row.application_end_date).slice(0, 10) : null;
  const startDateIso = row.application_start_date
    ? String(row.application_start_date).slice(0, 10)
    : null;
  const daysRemaining = daysUntilIST(endDateIso);
  const effectiveStatus =
    row.status === 'open' && daysRemaining !== null && daysRemaining < 0 ? 'closed' : row.status;

  return {
    id: row.id,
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
    applicationStartDate: startDateIso,
    applicationStartDateFormatted: formatDateIST(startDateIso),
    applicationEndDate: endDateIso,
    applicationEndDateFormatted: formatDateIST(endDateIso),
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

export async function getHomepageData() {
  const [
    latestJobsResult,
    deadlineJobsResult,
    admitCardsResult,
    resultsResult,
    categoriesResult,
    upcomingExamsResult,
    announcementsResult,
    statsResult,
  ] = await Promise.all([
    pool.query<RawJobRow>(
      `SELECT
         j.id, j.slug, j.title,
         o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
         c.name AS category_name, c.slug AS category_slug,
         j.state, j.total_vacancies, j.vacancy_label, j.qualification_summary,
         j.application_start_date::text, j.application_end_date::text,
         j.publication_date, j.last_verified_at,
         j.status, j.verification_status, j.is_sample_data
       FROM jobs j
       JOIN organizations o ON o.id = j.organization_id
       JOIN job_categories c ON c.id = j.category_id
       WHERE j.is_published = TRUE AND j.status <> 'archived'
       ORDER BY j.is_featured DESC, j.publication_date DESC NULLS LAST, j.created_at DESC
       LIMIT 8`
    ),
    pool.query<RawJobRow>(
      `SELECT
         j.id, j.slug, j.title,
         o.name AS organization_name, o.short_name AS organization_short, o.slug AS organization_slug,
         c.name AS category_name, c.slug AS category_slug,
         j.state, j.total_vacancies, j.vacancy_label, j.qualification_summary,
         j.application_start_date::text, j.application_end_date::text,
         j.publication_date, j.last_verified_at,
         j.status, j.verification_status, j.is_sample_data
       FROM jobs j
       JOIN organizations o ON o.id = j.organization_id
       JOIN job_categories c ON c.id = j.category_id
       WHERE j.is_published = TRUE
         AND j.status IN ('open', 'closed')
         AND j.application_end_date IS NOT NULL
         AND j.application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date - INTERVAL '14 days'
         AND j.application_end_date <= (NOW() AT TIME ZONE 'Asia/Kolkata')::date + INTERVAL '15 days'
       ORDER BY
         CASE WHEN j.application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date THEN 0 ELSE 1 END,
         j.application_end_date ASC
       LIMIT 12`
    ),
    pool.query(
      `SELECT
         ac.id, ac.slug, ac.exam_name AS "examName",
         o.short_name AS "organizationShort", o.name AS "organizationName",
         ac.release_date::text AS "releaseDate",
         ac.exam_date::text AS "examDate",
         ac.download_url AS "downloadUrl",
         ac.status,
         ac.is_sample_data AS "isSampleData"
       FROM admit_cards ac
       JOIN organizations o ON o.id = ac.organization_id
       WHERE ac.is_published = TRUE AND ac.status <> 'archived'
       ORDER BY ac.release_date DESC NULLS LAST, ac.created_at DESC
       LIMIT 6`
    ),
    pool.query(
      `SELECT
         r.id, r.slug, r.exam_name AS "examName",
         o.short_name AS "organizationShort", o.name AS "organizationName",
         r.result_date::text AS "resultDate",
         r.result_status AS "resultStatus",
         r.result_url AS "resultUrl",
         r.is_sample_data AS "isSampleData"
       FROM results r
       JOIN organizations o ON o.id = r.organization_id
       WHERE r.is_published = TRUE
       ORDER BY r.result_date DESC NULLS LAST, r.created_at DESC
       LIMIT 6`
    ),
    pool.query(
      `SELECT
         c.id, c.name, c.slug, c.description,
         COUNT(j.id) FILTER (WHERE j.is_published = TRUE AND j.status IN ('open', 'upcoming'))::int AS "activeJobsCount"
       FROM job_categories c
       LEFT JOIN jobs j ON j.category_id = c.id
       WHERE c.is_popular = TRUE
       GROUP BY c.id
       ORDER BY c.display_order ASC
       LIMIT 9`
    ),
    pool.query(
      `SELECT
         e.id, e.title, e.event_type AS "eventType",
         e.event_date::text AS "eventDate",
         e.application_status AS "applicationStatus",
         e.official_url AS "officialUrl",
         o.short_name AS "organizationShort",
         o.name AS "organizationName",
         e.is_sample_data AS "isSampleData"
       FROM exam_events e
       LEFT JOIN organizations o ON o.id = e.organization_id
       WHERE e.is_published = TRUE
         AND e.event_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date
       ORDER BY e.event_date ASC
       LIMIT 6`
    ),
    pool.query(
      `SELECT
         a.id, a.slug, a.title, a.summary, a.priority,
         a.official_url AS "officialUrl",
         a.published_at AS "publishedAt",
         o.short_name AS "organizationShort",
         a.is_sample_data AS "isSampleData"
       FROM announcements a
       LEFT JOIN organizations o ON o.id = a.organization_id
       WHERE a.is_published = TRUE
         AND (a.expires_at IS NULL OR a.expires_at > NOW())
       ORDER BY
         CASE a.priority WHEN 'urgent' THEN 0 WHEN 'important' THEN 1 ELSE 2 END,
         a.published_at DESC NULLS LAST
       LIMIT 5`
    ),
    pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE is_published = TRUE AND status = 'open' AND (application_end_date IS NULL OR application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date))::int AS "activeJobs",
         COUNT(*) FILTER (WHERE is_published = TRUE AND status = 'upcoming')::int AS "upcomingJobs",
         COALESCE(SUM(total_vacancies) FILTER (WHERE is_published = TRUE AND status IN ('open', 'upcoming') AND (application_end_date IS NULL OR application_end_date >= (NOW() AT TIME ZONE 'Asia/Kolkata')::date)), 0)::int AS "totalOpenVacancies",
         COUNT(*) FILTER (WHERE is_published = TRUE AND is_sample_data = TRUE)::int AS "sampleRecordsCount"
       FROM jobs`
    ),
  ]);

  const deadlineItems = deadlineJobsResult.rows.map(mapJobSummary);

  return {
    generatedAtIST: todayIST(),
    hasSampleData: (statsResult.rows[0]?.sampleRecordsCount ?? 0) > 0,
    stats: {
      activeJobs: statsResult.rows[0]?.activeJobs ?? 0,
      upcomingJobs: statsResult.rows[0]?.upcomingJobs ?? 0,
      totalOpenVacancies: statsResult.rows[0]?.totalOpenVacancies ?? 0,
    },
    latestJobs: latestJobsResult.rows.map(mapJobSummary),
    deadlines: {
      dueWithin3Days: deadlineItems.filter((j) => j.deadlineBucket === 'due_3'),
      dueWithin7Days: deadlineItems.filter((j) => j.deadlineBucket === 'due_7'),
      dueWithin15Days: deadlineItems.filter((j) => j.deadlineBucket === 'due_15'),
      expired: deadlineItems.filter((j) => j.deadlineBucket === 'expired'),
    },
    latestAdmitCards: admitCardsResult.rows.map((row) => ({
      ...row,
      releaseDateFormatted: formatDateIST(row.releaseDate),
      examDateFormatted: formatDateIST(row.examDate),
    })),
    latestResults: resultsResult.rows.map((row) => ({
      ...row,
      resultDateFormatted: formatDateIST(row.resultDate),
    })),
    popularCategories: categoriesResult.rows,
    upcomingExams: upcomingExamsResult.rows.map((row) => ({
      ...row,
      eventDateFormatted: formatDateIST(row.eventDate),
    })),
    announcements: announcementsResult.rows.map((row) => ({
      ...row,
      publishedAtFormatted: formatDateIST(row.publishedAt),
    })),
  };
}
