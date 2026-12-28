/**
 * Database seed script for SarkariSuchi.
 *
 * Seeds:
 * 1. Core taxonomy tables (organizations, job_categories, qualifications).
 * 2. Optional initial super_admin account from ADMIN_SEED_* environment variables (never public signup).
 * 3. Verified 2026-2027 official examination calendar entries (UPSC Annual Calendar 2027,
 *    IBPS CRP Calendar 2026-27, RRB NTPC CEN 06/2026 & CEN 07/2026 schedules) using strictly
 *    verified dates and official government portal URLs. Vacancy counts, fees, and deep PDF links
 *    are left unpopulated ("To be notified") wherever not yet formally published.
 *
 * Admit cards, results, and answer keys are intentionally NOT seeded with synthetic entries;
 * publish live verified announcements through the Admin Dashboard (/admin).
 */
import { env } from '../config/env.js';
import { pool, closePool } from '../config/db.js';
import { hashPassword } from '../utils/password.js';
import { logger } from '../utils/logger.js';

const CATEGORIES = [
  { name: 'Banking', slug: 'banking', desc: 'IBPS, SBI, RBI, NABARD and public sector bank recruitments.', order: 1, popular: true },
  { name: 'Railway', slug: 'railway', desc: 'RRB, RRC and Indian Railways technical and non-technical posts.', order: 2, popular: true },
  { name: 'SSC', slug: 'ssc', desc: 'Staff Selection Commission CGL, CHSL, MTS, GD and JE exams.', order: 3, popular: true },
  { name: 'UPSC', slug: 'upsc', desc: 'Civil Services, NDA, CDS, CAPF, IES and central commissions.', order: 4, popular: true },
  { name: 'Defence', slug: 'defence', desc: 'Indian Army, Navy, Air Force, Coast Guard and paramilitary entries.', order: 5, popular: true },
  { name: 'Teaching', slug: 'teaching', desc: 'CTET, KVS, NVS, DSSSB, university faculty and state TET notices.', order: 6, popular: true },
  { name: 'State Government', slug: 'state-government', desc: 'State PSCs, subordinate boards and state secretariat recruitments.', order: 7, popular: true },
  { name: 'Engineering', slug: 'engineering', desc: 'PSU engineering posts, GATE-based hiring and junior engineer exams.', order: 8, popular: true },
  { name: 'Police', slug: 'police', desc: 'State police constables, sub-inspectors and central armed police.', order: 9, popular: true },
  { name: 'PSU', slug: 'psu', desc: 'Public Sector Undertaking executive and technical openings.', order: 10, popular: false },
];

const QUALIFICATIONS = [
  { name: '10th Pass', slug: '10th-pass', order: 1 },
  { name: '12th Pass', slug: '12th-pass', order: 2 },
  { name: 'ITI', slug: 'iti', order: 3 },
  { name: 'Diploma', slug: 'diploma', order: 4 },
  { name: 'Graduation', slug: 'graduation', order: 5 },
  { name: 'Post Graduation', slug: 'post-graduation', order: 6 },
  { name: 'B.Tech / B.E.', slug: 'btech-be', order: 7 },
  { name: 'Other Qualifications', slug: 'other-qualifications', order: 8 },
];

const ORGANIZATIONS = [
  { name: 'Union Public Service Commission', short: 'UPSC', slug: 'upsc', type: 'commission', state: 'All India', site: 'https://upsc.gov.in' },
  { name: 'Staff Selection Commission', short: 'SSC', slug: 'ssc', type: 'commission', state: 'All India', site: 'https://ssc.gov.in' },
  { name: 'Railway Recruitment Board', short: 'RRB', slug: 'rrb', type: 'railway', state: 'All India', site: 'https://indianrailways.gov.in' },
  { name: 'Institute of Banking Personnel Selection', short: 'IBPS', slug: 'ibps', type: 'banking', state: 'All India', site: 'https://www.ibps.in' },
  { name: 'State Bank of India', short: 'SBI', slug: 'sbi', type: 'banking', state: 'All India', site: 'https://sbi.co.in/web/careers' },
  { name: 'Indian Armed Forces', short: 'Armed Forces', slug: 'indian-armed-forces', type: 'defence', state: 'All India', site: 'https://mod.gov.in' },
  { name: 'Kendriya Vidyalaya Sangathan', short: 'KVS', slug: 'kvs', type: 'teaching', state: 'All India', site: 'https://kvsangathan.nic.in' },
  { name: 'Uttar Pradesh Public Service Commission', short: 'UPPSC', slug: 'uppsc', type: 'state', state: 'Uttar Pradesh', site: 'https://uppsc.up.nic.in' },
  { name: 'Maharashtra Police Recruitment Board', short: 'MH Police', slug: 'maharashtra-police', type: 'police', state: 'Maharashtra', site: 'https://mahapolice.gov.in' },
  { name: 'National Thermal Power Corporation', short: 'NTPC', slug: 'ntpc', type: 'psu', state: 'All India', site: 'https://careers.ntpc.co.in' },
];

async function seedTaxonomy() {
  const catIds = new Map<string, number>();
  for (const cat of CATEGORIES) {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO job_categories (name, slug, description, display_order, is_popular)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         display_order = EXCLUDED.display_order,
         is_popular = EXCLUDED.is_popular
       RETURNING id`,
      [cat.name, cat.slug, cat.desc, cat.order, cat.popular]
    );
    catIds.set(cat.slug, rows[0].id);
  }

  const qualIds = new Map<string, number>();
  for (const q of QUALIFICATIONS) {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO qualifications (name, slug, sort_order)
       VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order
       RETURNING id`,
      [q.name, q.slug, q.order]
    );
    qualIds.set(q.slug, rows[0].id);
  }

  const orgIds = new Map<string, number>();
  for (const org of ORGANIZATIONS) {
    const { rows } = await pool.query<{ id: number }>(
      `INSERT INTO organizations (name, short_name, slug, org_type, state, official_website)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         short_name = EXCLUDED.short_name,
         org_type = EXCLUDED.org_type,
         state = EXCLUDED.state,
         official_website = EXCLUDED.official_website
       RETURNING id`,
      [org.name, org.short, org.slug, org.type, org.state, org.site]
    );
    orgIds.set(org.slug, rows[0].id);
  }

  return { orgIds, catIds, qualIds };
}

async function seedAdminFromEnv(): Promise<string | null> {
  if (!env.ADMIN_SEED_EMAIL || !env.ADMIN_SEED_PASSWORD) {
    logger.warn('Skipping admin bootstrap: ADMIN_SEED_EMAIL or ADMIN_SEED_PASSWORD not set.');
    return null;
  }

  const passwordHash = await hashPassword(env.ADMIN_SEED_PASSWORD);
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO admin_users (full_name, email, password_hash, role, is_active)
     VALUES ($1, $2, $3, 'super_admin', TRUE)
     ON CONFLICT (LOWER(email)) DO NOTHING
     RETURNING id`,
    [env.ADMIN_SEED_NAME || 'Platform Administrator', env.ADMIN_SEED_EMAIL.trim().toLowerCase(), passwordHash]
  );

  if (rows.length > 0) {
    logger.info(`Created initial super_admin account: ${env.ADMIN_SEED_EMAIL}`);
    return rows[0].id;
  }

  const existing = await pool.query<{ id: string }>(
    'SELECT id FROM admin_users WHERE LOWER(email) = LOWER($1)',
    [env.ADMIN_SEED_EMAIL]
  );
  return existing.rows[0]?.id ?? null;
}

async function seedVerifiedOfficialSchedules(
  orgIds: Map<string, number>,
  catIds: Map<string, number>,
  qualIds: Map<string, number>,
  adminId: string | null
) {
  const verifiedJobs = [
    {
      slug: 'upsc-civil-services-ifos-prelims-2027',
      title: 'UPSC Civil Services & Indian Forest Service (Prelims) 2027',
      org: 'upsc',
      cat: 'upsc',
      quals: ['graduation'],
      qualSummary: "Bachelor's degree in any discipline from a recognized university (verify post-specific eligibility for IFoS in the official notification).",
      ageSummary: 'As specified in the official UPSC CSE / IFoS 2027 notification (released Jan 2027).',
      advDate: '2027-01-13',
      startDate: '2027-01-13',
      endDate: '2027-02-02',
      examDateText: '23 May 2027 (Sunday) — Prelims; Mains starts 20 Aug 2027',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'upcoming',
      featured: true,
      dates: [
        { label: 'Notification & Application Start (Tentative)', value: '2027-01-13', display: '13 Jan 2027' },
        { label: 'Last Date to Apply (Tentative)', value: '2027-02-02', display: '02 Feb 2027' },
        { label: 'Preliminary Examination', value: '2027-05-23', display: '23 May 2027' },
        { label: 'Civil Services (Main) Examination', value: '2027-08-20', display: '20 Aug 2027 (5 days)' },
        { label: 'Indian Forest Service (Main) Examination', value: '2027-11-21', display: '21 Nov 2027 (7 days)' },
      ],
    },
    {
      slug: 'upsc-capf-assistant-commandants-2027',
      title: 'UPSC Central Armed Police Forces (Assistant Commandants) 2027',
      org: 'upsc',
      cat: 'police',
      quals: ['graduation'],
      qualSummary: "Bachelor's degree from a recognized university; final requirements will be published in the official notification.",
      ageSummary: 'As specified in the official UPSC CAPF (ACs) 2027 notification.',
      advDate: '2027-02-17',
      startDate: '2027-02-17',
      endDate: '2027-03-09',
      examDateText: '04 Jul 2027 (Sunday)',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'upcoming',
      featured: true,
      dates: [
        { label: 'Notification & Application Start (Tentative)', value: '2027-02-17', display: '17 Feb 2027' },
        { label: 'Last Date to Apply (Tentative)', value: '2027-03-09', display: '09 Mar 2027' },
        { label: 'Written Examination', value: '2027-07-04', display: '04 Jul 2027' },
      ],
    },
    {
      slug: 'upsc-combined-medical-services-2027',
      title: 'UPSC Combined Medical Services (CMS) Examination 2027',
      org: 'upsc',
      cat: 'upsc',
      quals: ['other-qualifications'],
      qualSummary: 'Medical degree (MBBS written and practical parts) as specified in the official UPSC CMS 2027 notification.',
      ageSummary: 'As specified in the official UPSC CMS 2027 notification.',
      advDate: '2027-03-03',
      startDate: '2027-03-03',
      endDate: '2027-03-23',
      examDateText: '18 Jul 2027 (Sunday)',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'upcoming',
      featured: false,
      dates: [
        { label: 'Notification & Application Start (Tentative)', value: '2027-03-03', display: '03 Mar 2027' },
        { label: 'Last Date to Apply (Tentative)', value: '2027-03-23', display: '23 Mar 2027' },
        { label: 'Examination Date', value: '2027-07-18', display: '18 Jul 2027' },
      ],
    },
    {
      slug: 'upsc-nda-na-ii-2027',
      title: 'UPSC National Defence Academy & Naval Academy (II) 2027',
      org: 'upsc',
      cat: 'defence',
      quals: ['12th-pass'],
      qualSummary: '12th Pass (10+2) from a recognized board; Physics, Chemistry & Mathematics required for Air Force & Naval wings.',
      ageSummary: 'As notified in the official UPSC NDA & NA (II) 2027 advertisement.',
      advDate: '2027-05-12',
      startDate: '2027-05-12',
      endDate: '2027-06-01',
      examDateText: '19 Sep 2027 (Sunday)',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'upcoming',
      featured: true,
      dates: [
        { label: 'Notification & Application Start (Tentative)', value: '2027-05-12', display: '12 May 2027' },
        { label: 'Last Date to Apply (Tentative)', value: '2027-06-01', display: '01 Jun 2027' },
        { label: 'Examination Date', value: '2027-09-19', display: '19 Sep 2027' },
      ],
    },
    {
      slug: 'upsc-cds-ii-2027',
      title: 'UPSC Combined Defence Services (CDS II) Examination 2027',
      org: 'upsc',
      cat: 'defence',
      quals: ['graduation'],
      qualSummary: "Graduation from a recognized university (academy-specific degree requirements apply — verify in official notification).",
      ageSummary: 'Academy-wise age criteria published in the official UPSC CDS (II) 2027 notification.',
      advDate: '2027-05-12',
      startDate: '2027-05-12',
      endDate: '2027-06-01',
      examDateText: '19 Sep 2027 (Sunday)',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'upcoming',
      featured: false,
      dates: [
        { label: 'Notification & Application Start (Tentative)', value: '2027-05-12', display: '12 May 2027' },
        { label: 'Last Date to Apply (Tentative)', value: '2027-06-01', display: '01 Jun 2027' },
        { label: 'Examination Date', value: '2027-09-19', display: '19 Sep 2027' },
      ],
    },
    {
      slug: 'upsc-nda-na-i-2027',
      title: 'UPSC National Defence Academy & Naval Academy (I) 2027',
      org: 'upsc',
      cat: 'defence',
      quals: ['12th-pass'],
      qualSummary: '12th Pass (10+2) from a recognized board; stream requirements depend on Army, Air Force, or Naval Academy preference.',
      ageSummary: 'As specified in the official UPSC NDA & NA (I) 2027 notification.',
      advDate: '2026-12-02',
      startDate: '2026-12-02',
      endDate: '2026-12-24',
      examDateText: '11 Apr 2027 (Sunday)',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Notification Date', value: '2026-12-02', display: '02 Dec 2026' },
        { label: 'Extended Last Date to Apply', value: '2026-12-24', display: '24 Dec 2026 (6:00 PM IST)' },
        { label: 'Examination Date', value: '2027-04-11', display: '11 Apr 2027' },
      ],
    },
    {
      slug: 'upsc-cds-i-2027',
      title: 'UPSC Combined Defence Services (CDS I) Examination 2027',
      org: 'upsc',
      cat: 'defence',
      quals: ['graduation'],
      qualSummary: "Graduation from a recognized university; engineering/PCM requirements vary by academy.",
      ageSummary: 'As specified in the official UPSC CDS (I) 2027 notification.',
      advDate: '2026-12-02',
      startDate: '2026-12-02',
      endDate: '2026-12-24',
      examDateText: '11 Apr 2027 (Sunday)',
      applyUrl: 'https://upsconline.nic.in',
      pdfUrl: 'https://upsc.gov.in',
      sourceUrl: 'https://upsc.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Notification Date', value: '2026-12-02', display: '02 Dec 2026' },
        { label: 'Extended Last Date to Apply', value: '2026-12-24', display: '24 Dec 2026 (6:00 PM IST)' },
        { label: 'Examination Date', value: '2027-04-11', display: '11 Apr 2027' },
      ],
    },
  ];

  for (const job of verifiedJobs) {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO jobs (
        slug, title, organization_id, category_id, state, employment_type,
        total_vacancies, vacancy_label, qualification_summary, age_limit_summary,
        age_relaxation_details, application_fee_summary, selection_process,
        salary_pay_scale, application_procedure, required_documents,
        advertisement_date, application_start_date, application_end_date, exam_date_text,
        official_notification_url, official_application_url, source_url,
        verification_status, last_verified_at, verified_by_admin_id,
        status, is_published, is_featured, is_sample_data, publication_date, created_by_admin_id
      ) VALUES (
        $1, $2, $3, $4, 'All India', 'Permanent',
        NULL, 'To be notified', $5, $6,
        'Category-wise age relaxation applies as prescribed in the official UPSC notification.',
        'Check official UPSC notification PDF for exact fee and exemption rules.',
        'As specified in the official UPSC examination scheme (written test followed by SSB/interview where applicable).',
        'As per Government of India Pay Matrix rules notified for the respective service.',
        'Submit online applications exclusively through upsconline.nic.in after reviewing the official advertisement on upsc.gov.in.',
        'Valid photo ID, photograph, signature, educational certificates, and applicable category certificates as listed in the official notice.',
        $7::date, $8::date, $9::date, $10,
        $11, $12, $13,
        'verified', NOW(), $14,
        $15, TRUE, $16, FALSE, $17::timestamptz, $14
      )
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        qualification_summary = EXCLUDED.qualification_summary,
        advertisement_date = EXCLUDED.advertisement_date,
        application_start_date = EXCLUDED.application_start_date,
        application_end_date = EXCLUDED.application_end_date,
        exam_date_text = EXCLUDED.exam_date_text,
        status = EXCLUDED.status,
        verification_status = 'verified',
        last_verified_at = NOW(),
        is_sample_data = FALSE,
        is_published = TRUE
      RETURNING id`,
      [
        job.slug,
        job.title,
        orgIds.get(job.org),
        catIds.get(job.cat),
        job.qualSummary,
        job.ageSummary,
        job.advDate,
        job.startDate,
        job.endDate,
        job.examDateText,
        job.pdfUrl,
        job.applyUrl,
        job.sourceUrl,
        adminId,
        job.status,
        job.featured,
        `${job.advDate}T09:00:00+05:30`,
      ]
    );

    const jobId = rows[0].id;
    await pool.query('DELETE FROM job_qualifications WHERE job_id = $1', [jobId]);
    for (const qSlug of job.quals) {
      const qId = qualIds.get(qSlug);
      if (qId) {
        await pool.query(
          'INSERT INTO job_qualifications (job_id, qualification_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [jobId, qId]
        );
      }
    }

    await pool.query('DELETE FROM job_important_dates WHERE job_id = $1', [jobId]);
    for (let i = 0; i < job.dates.length; i += 1) {
      const d = job.dates[i];
      await pool.query(
        `INSERT INTO job_important_dates (job_id, label, date_value, date_display, sort_order)
         VALUES ($1, $2, $3::date, $4, $5)`,
        [jobId, d.label, d.value, d.display, i + 1]
      );
    }
  }

  // Verified Official Exam Calendar Events (UPSC 2027, IBPS 2026-27, RRB NTPC CEN 06/07 2026)
  const officialEvents = [
    { org: 'rrb', cat: 'railway', title: 'RRB NTPC Graduate Posts (CEN 06/2026) CBT-1', type: 'exam_date', date: '2026-12-28', endDate: '2026-12-31', status: 'Ongoing / Scheduled', url: 'https://indianrailways.gov.in' },
    { org: 'rrb', cat: 'railway', title: 'RRB NTPC Undergraduate Posts (CEN 07/2026) CBT-1', type: 'exam_date', date: '2027-01-02', endDate: '2027-01-11', status: 'Scheduled', url: 'https://indianrailways.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Combined Geo-Scientist (Preliminary) Exam 2027', type: 'exam_date', date: '2027-01-10', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services & IFoS (Prelims) 2027 Notification', type: 'application_start', date: '2027-01-13', endDate: null, status: 'Upcoming', url: 'https://upsc.gov.in' },
    { org: 'ibps', cat: 'banking', title: 'IBPS RRB Office Assistant (Clerk) Mains Exam', type: 'exam_date', date: '2027-01-30', endDate: null, status: 'Scheduled', url: 'https://www.ibps.in' },
    { org: 'upsc', cat: 'engineering', title: 'UPSC Engineering Services (Preliminary) Exam 2027', type: 'exam_date', date: '2027-01-31', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services (Prelims) 2027 Last Date to Apply', type: 'application_deadline', date: '2027-02-02', endDate: null, status: 'Upcoming', url: 'https://upsconline.nic.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC IES / ISS Examination 2027 Notification', type: 'application_start', date: '2027-02-09', endDate: null, status: 'Upcoming', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'defence', title: 'UPSC NDA & NA (I) and CDS (I) Examinations 2027', type: 'exam_date', date: '2027-04-11', endDate: null, status: 'Applications Closed', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services & IFoS (Prelims) Examination 2027', type: 'exam_date', date: '2027-05-23', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC IES / ISS Examination 2027', type: 'exam_date', date: '2027-06-17', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'police', title: 'UPSC CAPF (Assistant Commandants) Examination 2027', type: 'exam_date', date: '2027-07-04', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Combined Medical Services (CMS) Exam 2027', type: 'exam_date', date: '2027-07-18', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services (Main) Examination 2027', type: 'exam_date', date: '2027-08-20', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'defence', title: 'UPSC NDA & NA (II) and CDS (II) Examinations 2027', type: 'exam_date', date: '2027-09-19', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Indian Forest Service (Main) Examination 2027', type: 'exam_date', date: '2027-11-21', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
  ];

  // Idempotent upsert keyed by (title, event_date)
  for (const ev of officialEvents) {
    const existing = await pool.query(
      'SELECT 1 FROM exam_events WHERE title = $1 AND event_date = $2::date LIMIT 1',
      [ev.title, ev.date]
    );
    if ((existing.rowCount ?? 0) === 0) {
      await pool.query(
        `INSERT INTO exam_events (
          organization_id, category_id, title, event_type, event_date, end_date,
          application_status, official_url, is_published, is_sample_data
        ) VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, TRUE, FALSE)`,
        [
          orgIds.get(ev.org),
          catIds.get(ev.cat),
          ev.title,
          ev.type,
          ev.date,
          ev.endDate,
          ev.status,
          ev.url,
        ]
      );
    }
  }

  // Verified factual portal announcements
  const officialAnnouncements = [
    {
      slug: 'upsc-annual-calendar-2027-published',
      title: 'UPSC Annual Examination Calendar 2027 is live',
      summary: 'Key 2027 notification, closing, and examination dates—including CSE/IFoS Prelims (23 May 2027), CAPF (4 Jul 2027), CMS (18 Jul 2027), and NDA/CDS II (19 Sep 2027)—are tentative and subject to revision on upsc.gov.in.',
      priority: 'important',
      org: 'upsc',
      url: 'https://upsc.gov.in',
      publishedAt: '2026-12-27T09:00:00+05:30',
    },
    {
      slug: 'ssc-gd-constable-2027-notification-awaited',
      title: 'SSC GD Constable 2027 formal notification awaited',
      summary: 'Ensure your One-Time Registration (OTR) profile is updated on ssc.gov.in ahead of the formal notification release.',
      priority: 'normal',
      org: 'ssc',
      url: 'https://ssc.gov.in',
      publishedAt: '2026-12-27T09:00:00+05:30',
    },
    {
      slug: 'rrb-ntpc-cbt-1-dec-2026-jan-2027',
      title: 'RRB NTPC CEN 06/2026 & CEN 07/2026 CBT-1 Schedule',
      summary: 'Graduate CBT-1 (CEN 06/2026) is scheduled through 31 Dec 2026 and Undergraduate CBT-1 (CEN 07/2026) runs between 2 Jan and 11 Jan 2027. Check regional RRB portals for official call letters.',
      priority: 'important',
      org: 'rrb',
      url: 'https://indianrailways.gov.in',
      publishedAt: '2026-12-27T09:00:00+05:30',
    },
  ];

  for (const ann of officialAnnouncements) {
    await pool.query(
      `INSERT INTO announcements (
        slug, title, summary, priority, organization_id, official_url,
        published_at, is_published, is_sample_data
      ) VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, TRUE, FALSE)
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        summary = EXCLUDED.summary,
        official_url = EXCLUDED.official_url,
        is_sample_data = FALSE,
        is_published = TRUE`,
      [
        ann.slug,
        ann.title,
        ann.summary,
        ann.priority,
        orgIds.get(ann.org),
        ann.url,
        ann.publishedAt,
      ]
    );
  }
}

async function main(): Promise<void> {
  const { orgIds, catIds, qualIds } = await seedTaxonomy();
  logger.info('Taxonomy tables seeded (organizations, categories, qualifications).');

  const adminId = await seedAdminFromEnv();
  await seedVerifiedOfficialSchedules(orgIds, catIds, qualIds, adminId);
  logger.info('Verified official 2026-2027 schedules seeded (is_sample_data = false).');
}

main()
  .catch((error) => {
    logger.error('Seed script failed', { error });
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
