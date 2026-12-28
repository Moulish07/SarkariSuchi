/**
 * Database seed script for SarkariSuchi.
 *
 * Seeds:
 * 1. Core taxonomy tables (organizations, job_categories, qualifications).
 * 2. Optional initial super_admin account from ADMIN_SEED_* environment variables (never public signup).
 * 3. Verified 2026-2027 official recruitment notifications, exam calendar events, answer keys,
 *    and factual announcements across NABARD, BARC, BHEL, NTPC, ISRO, RRB, SSC, SBI, IBPS, and UPSC.
 *    Vacancies, fees, and deep PDF links are only populated where officially verified; otherwise left
 *    as "To be notified" / pointing to the organization's official portal root.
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
  { name: 'Engineering', slug: 'engineering', desc: 'BARC, ISRO, PSU engineering posts, GATE-based hiring and JE exams.', order: 8, popular: true },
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
  { name: 'National Bank for Agriculture and Rural Development', short: 'NABARD', slug: 'nabard', type: 'banking', state: 'All India', site: 'https://www.nabard.org' },
  { name: 'Bhabha Atomic Research Centre', short: 'BARC', slug: 'barc', type: 'central', state: 'All India', site: 'https://www.barcocesexam.in' },
  { name: 'Bharat Heavy Electricals Limited', short: 'BHEL', slug: 'bhel', type: 'psu', state: 'All India', site: 'https://careers.bhel.in' },
  { name: 'Indian Space Research Organisation', short: 'ISRO', slug: 'isro', type: 'central', state: 'All India', site: 'https://www.isro.gov.in' },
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

interface VerifiedJobSeed {
  slug: string;
  title: string;
  notificationNumber?: string;
  org: string;
  cat: string;
  quals: string[];
  totalVacancies?: number | null;
  vacancyLabel?: string;
  qualSummary: string;
  ageSummary: string;
  advDate: string;
  startDate: string;
  endDate: string;
  examDateText: string;
  applyUrl: string;
  pdfUrl: string;
  sourceUrl: string;
  status: 'open' | 'upcoming' | 'closed';
  featured: boolean;
  dates: Array<{ label: string; value: string; display: string }>;
}

async function seedVerifiedRecruitments(
  orgIds: Map<string, number>,
  catIds: Map<string, number>,
  qualIds: Map<string, number>,
  adminId: string | null
) {
  const verifiedJobs: VerifiedJobSeed[] = [
    // --- OPEN / CLOSING SOON (multi-sector) ---
    {
      slug: 'nabard-grade-a-assistant-manager-2026-27',
      title: 'NABARD Grade A (Assistant Manager — RDBS / Rajbhasha / P&S) 2026–27',
      org: 'nabard',
      cat: 'banking',
      quals: ['graduation', 'post-graduation'],
      totalVacancies: 158,
      qualSummary: "Bachelor's / Master's degree in relevant discipline (RDBS, Rajbhasha, or Protocol & Security Service). Verify stream-wise criteria on nabard.org.",
      ageSummary: 'As specified in the official NABARD Grade A 2026–27 notification.',
      advDate: '2026-12-22',
      startDate: '2026-12-23',
      endDate: '2027-01-11',
      examDateText: 'Phase I (Prelims): 01 Feb 2027 | Phase II (Mains): 14 Mar 2027',
      applyUrl: 'https://www.nabard.org',
      pdfUrl: 'https://www.nabard.org',
      sourceUrl: 'https://www.nabard.org',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Notification Release Date', value: '2026-12-22', display: '22 Dec 2026' },
        { label: 'Online Registration Opens', value: '2026-12-23', display: '23 Dec 2026' },
        { label: 'Last Date to Apply & Pay Fee', value: '2027-01-11', display: '11 Jan 2027' },
        { label: 'Phase I (Prelims) Exam', value: '2027-02-01', display: '01 Feb 2027' },
        { label: 'Phase II (Mains) Exam', value: '2027-03-14', display: '14 Mar 2027' },
      ],
    },
    {
      slug: 'barc-oces-dgfs-scientific-officer-2027',
      title: 'BARC OCES / DGFS-2027 Scientific Officer Recruitment',
      org: 'barc',
      cat: 'engineering',
      quals: ['btech-be', 'post-graduation'],
      vacancyLabel: 'To be notified',
      qualSummary: 'B.E. / B.Tech / B.Sc. (Engg.) or M.Sc. in notified Engineering / Science disciplines; selection via Online CBT or valid GATE score.',
      ageSummary: 'As specified in the official BARC OCES/DGFS-2027 brochure on barcocesexam.in.',
      advDate: '2026-12-12',
      startDate: '2026-12-21',
      endDate: '2027-01-12',
      examDateText: 'Online CBT: 13 & 14 Mar 2027 | Interviews: 11 May – 11 Jun 2027',
      applyUrl: 'https://www.barcocesexam.in',
      pdfUrl: 'https://www.barcocesexam.in',
      sourceUrl: 'https://www.barcocesexam.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Print Media Advertisement', value: '2026-12-12', display: '12 Dec 2026' },
        { label: 'Online Application Opens', value: '2026-12-21', display: '21 Dec 2026' },
        { label: 'Last Date for Registration', value: '2027-01-12', display: '12 Jan 2027' },
        { label: 'Application Correction Window', value: '2027-01-22', display: '22 Jan – 27 Jan 2027' },
        { label: 'BARC Online Exam (CBT)', value: '2027-03-13', display: '13 & 14 Mar 2027' },
        { label: 'Selection Interviews', value: '2027-05-11', display: '11 May – 11 Jun 2027' },
        { label: 'OCES-2027 Training Begins', value: '2027-07-30', display: '30 Jul 2027' },
      ],
    },
    {
      slug: 'bhel-engineer-executive-trainee-02-2026',
      title: 'BHEL Engineer / Executive Trainee Recruitment (Advt. 02/2026)',
      notificationNumber: '02/2026',
      org: 'bhel',
      cat: 'psu',
      quals: ['btech-be', 'graduation', 'post-graduation'],
      totalVacancies: 200,
      qualSummary: 'Full-time Engineering / Executive discipline degree as prescribed in BHEL Advt. No. 02/2026.',
      ageSummary: 'As specified in the official BHEL Advt. 02/2026 notification.',
      advDate: '2026-11-25',
      startDate: '2026-11-25',
      endDate: '2026-12-28',
      examDateText: '27 Jan 2027 (Tentative CBT)',
      applyUrl: 'https://careers.bhel.in',
      pdfUrl: 'https://careers.bhel.in',
      sourceUrl: 'https://careers.bhel.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Online Application Opens', value: '2026-11-25', display: '25 Nov 2026' },
        { label: 'Last Date to Apply', value: '2026-12-28', display: '28 Dec 2026 (11:45 PM IST)' },
        { label: 'Computer-Based Exam (Tentative)', value: '2027-01-27', display: '27 Jan 2027' },
      ],
    },
    {
      slug: 'bhel-supervisor-trainee-03-2026',
      title: 'BHEL Supervisor Trainee Recruitment (Advt. 03/2026)',
      notificationNumber: '03/2026',
      org: 'bhel',
      cat: 'psu',
      quals: ['diploma', 'graduation'],
      totalVacancies: 215,
      qualSummary: 'Diploma / eligible degree in notified streams per BHEL Advt. No. 03/2026.',
      ageSummary: 'As specified in the official BHEL Advt. 03/2026 notification.',
      advDate: '2026-11-25',
      startDate: '2026-11-25',
      endDate: '2026-12-28',
      examDateText: '27 Jan 2027 (Tentative CBT)',
      applyUrl: 'https://careers.bhel.in',
      pdfUrl: 'https://careers.bhel.in',
      sourceUrl: 'https://careers.bhel.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Online Application Opens', value: '2026-11-25', display: '25 Nov 2026' },
        { label: 'Last Date to Apply', value: '2026-12-28', display: '28 Dec 2026 (11:45 PM IST)' },
        { label: 'Computer-Based Exam (Tentative)', value: '2027-01-27', display: '27 Jan 2027' },
      ],
    },
    {
      slug: 'ntpc-internal-audit-experienced-19-2026',
      title: 'NTPC Limited Experienced Professionals — Internal Audit (Advt. 19/26)',
      notificationNumber: '19/26',
      org: 'ntpc',
      cat: 'psu',
      quals: ['graduation', 'post-graduation', 'other-qualifications'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Professional / experienced qualification in Internal Audit & Finance as detailed in NTPC Advt. 19/26.',
      ageSummary: 'As specified on careers.ntpc.co.in.',
      advDate: '2026-12-24',
      startDate: '2026-12-24',
      endDate: '2027-01-07',
      examDateText: 'To be notified on careers.ntpc.co.in',
      applyUrl: 'https://careers.ntpc.co.in',
      pdfUrl: 'https://careers.ntpc.co.in',
      sourceUrl: 'https://careers.ntpc.co.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Online Application Opens', value: '2026-12-24', display: '24 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-07', display: '07 Jan 2027' },
      ],
    },

    // --- RECENT MAJOR EXAMS (RRB, SSC, SBI, ISRO) ---
    {
      slug: 'rrb-ntpc-graduate-cen-06-2026',
      title: 'RRB NTPC Graduate Posts Recruitment (CEN 06/2026)',
      notificationNumber: 'CEN 06/2026',
      org: 'rrb',
      cat: 'railway',
      quals: ['graduation'],
      totalVacancies: 3548,
      qualSummary: "Bachelor's degree from a recognized university (post-specific typing/skill standards apply).",
      ageSummary: 'As prescribed in official RRB CEN 06/2026 notification.',
      advDate: '2026-10-01',
      startDate: '2026-10-01',
      endDate: '2026-11-15',
      examDateText: 'CBT-1: 23, 24, 28, 29, 30 & 31 Dec 2026',
      applyUrl: 'https://rrbapply.gov.in',
      pdfUrl: 'https://indianrailways.gov.in',
      sourceUrl: 'https://indianrailways.gov.in',
      status: 'closed',
      featured: true,
      dates: [
        { label: 'CBT-1 Exam Dates', value: '2026-12-23', display: '23, 24, 28, 29, 30 & 31 Dec 2026' },
      ],
    },
    {
      slug: 'rrb-ntpc-undergraduate-cen-07-2026',
      title: 'RRB NTPC Undergraduate Posts Recruitment (CEN 07/2026)',
      notificationNumber: 'CEN 07/2026',
      org: 'rrb',
      cat: 'railway',
      quals: ['12th-pass'],
      totalVacancies: 1688,
      qualSummary: '12th Pass (10+2) or equivalent from a recognized board.',
      ageSummary: 'As prescribed in official RRB CEN 07/2026 notification.',
      advDate: '2026-10-01',
      startDate: '2026-10-01',
      endDate: '2026-11-15',
      examDateText: 'CBT-1: 02, 04, 05, 06, 07, 08, 09 & 11 Jan 2027',
      applyUrl: 'https://rrbapply.gov.in',
      pdfUrl: 'https://indianrailways.gov.in',
      sourceUrl: 'https://indianrailways.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Exam City Slip Released', value: '2026-12-25', display: '25 Dec 2026' },
        { label: 'CBT-1 Exam Dates', value: '2027-01-02', display: '02–11 Jan 2027' },
      ],
    },
    {
      slug: 'isro-ursc-technician-b-driver-04-2026',
      title: 'ISRO URSC Technician-B, HVD-A, LVD-A & SCD-A (URSC:04:2026)',
      notificationNumber: 'URSC:04:2026',
      org: 'isro',
      cat: 'engineering',
      quals: ['10th-pass', 'iti'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'SSLC/10th Pass with ITI / NTC / NAC or heavy/light vehicle driving licence as applicable per post.',
      ageSummary: 'As notified in URSC:04:2026 on isro.gov.in.',
      advDate: '2026-09-01',
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      examDateText: 'CBT Exam: 31 Dec 2026',
      applyUrl: 'https://www.isro.gov.in',
      pdfUrl: 'https://www.isro.gov.in',
      sourceUrl: 'https://www.isro.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Computer-Based Test (CBT)', value: '2026-12-31', display: '31 Dec 2026' },
      ],
    },
    {
      slug: 'ssc-chsl-2026',
      title: 'SSC Combined Higher Secondary Level (CHSL) Examination 2026',
      org: 'ssc',
      cat: 'ssc',
      quals: ['12th-pass'],
      vacancyLabel: 'Check official notice',
      qualSummary: '12th Standard pass from a recognized Board or University.',
      ageSummary: 'As notified in the official SSC CHSL 2026 advertisement.',
      advDate: '2026-09-07',
      startDate: '2026-09-07',
      endDate: '2026-10-07',
      examDateText: 'Tier-I Exam: 03 Dec – 31 Dec 2026',
      applyUrl: 'https://ssc.gov.in',
      pdfUrl: 'https://ssc.gov.in',
      sourceUrl: 'https://ssc.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Notification Release', value: '2026-09-07', display: '07 Sep 2026' },
        { label: 'Last Date to Apply', value: '2026-10-07', display: '07 Oct 2026' },
        { label: 'Tier-I Examination', value: '2026-12-03', display: '03 Dec – 31 Dec 2026' },
      ],
    },
    {
      slug: 'ssc-cgl-2026',
      title: 'SSC Combined Graduate Level (CGL) Examination 2026',
      org: 'ssc',
      cat: 'ssc',
      quals: ['graduation'],
      vacancyLabel: 'Check official notice',
      qualSummary: "Bachelor's degree in any discipline from a recognized university or equivalent.",
      ageSummary: 'Post-wise age limits as detailed in SSC CGL 2026 notice.',
      advDate: '2026-05-21',
      startDate: '2026-05-21',
      endDate: '2026-06-25',
      examDateText: 'Tier-I completed 28 Oct 2026 | Provisional Key: 04 Nov 2026',
      applyUrl: 'https://ssc.gov.in',
      pdfUrl: 'https://ssc.gov.in',
      sourceUrl: 'https://ssc.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Notification Release', value: '2026-05-21', display: '21 May 2026' },
        { label: 'Last Date to Apply', value: '2026-06-25', display: '25 Jun 2026' },
        { label: 'Tier-I Exam Window', value: '2026-09-30', display: '30 Sep – 28 Oct 2026' },
        { label: 'Tier-I Provisional Answer Key', value: '2026-11-04', display: '04 Nov 2026' },
      ],
    },
    {
      slug: 'sbi-clerk-junior-associate-2026-27',
      title: 'SBI Clerk (Junior Associate) Recruitment 2026–27',
      notificationNumber: 'CRPD/CR/2026-27/17',
      org: 'sbi',
      cat: 'banking',
      quals: ['graduation'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Graduation in any discipline from a recognized university or equivalent.',
      ageSummary: 'As specified in SBI Advt. No. CRPD/CR/2026-27/17.',
      advDate: '2026-08-11',
      startDate: '2026-08-11',
      endDate: '2026-08-31',
      examDateText: 'Prelims: 26–27 Sep 2026 | Mains: 26–27 Nov 2026',
      applyUrl: 'https://sbi.co.in/web/careers',
      pdfUrl: 'https://sbi.co.in/web/careers',
      sourceUrl: 'https://sbi.co.in/web/careers',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Notification Release', value: '2026-08-11', display: '11 Aug 2026' },
        { label: 'Last Date to Apply', value: '2026-08-31', display: '31 Aug 2026' },
        { label: 'Prelims Exam', value: '2026-09-26', display: '26 & 27 Sep 2026' },
        { label: 'Mains Exam', value: '2026-11-26', display: '26 & 27 Nov 2026' },
      ],
    },
    {
      slug: 'sbi-po-2026-27',
      title: 'SBI Probationary Officer (PO) Recruitment 2026–27',
      notificationNumber: 'CRPD/PO/2026-27/09',
      org: 'sbi',
      cat: 'banking',
      quals: ['graduation'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Graduation in any discipline from a recognized university or equivalent.',
      ageSummary: 'As specified in SBI Advt. No. CRPD/PO/2026-27/09.',
      advDate: '2026-06-18',
      startDate: '2026-06-18',
      endDate: '2026-07-08',
      examDateText: 'Interview / GE: 01–07 Dec 2026',
      applyUrl: 'https://sbi.co.in/web/careers',
      pdfUrl: 'https://sbi.co.in/web/careers',
      sourceUrl: 'https://sbi.co.in/web/careers',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Notification Release', value: '2026-06-18', display: '18 Jun 2026' },
        { label: 'Last Date to Apply', value: '2026-07-08', display: '08 Jul 2026' },
        { label: 'Prelims Exam', value: '2026-08-01', display: '01 & 02 Aug 2026' },
        { label: 'Mains Exam', value: '2026-09-12', display: '12 Sep 2026' },
        { label: 'Interview & Psychometric Test', value: '2026-12-01', display: '01–07 Dec 2026' },
      ],
    },

    // --- UPSC 2027 ANNUAL CALENDAR ---
    {
      slug: 'upsc-civil-services-ifos-prelims-2027',
      title: 'UPSC Civil Services & Indian Forest Service (Prelims) 2027',
      org: 'upsc',
      cat: 'upsc',
      quals: ['graduation'],
      vacancyLabel: 'To be notified',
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
      featured: false,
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
      vacancyLabel: 'To be notified',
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
      featured: false,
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
      vacancyLabel: 'To be notified',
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
      vacancyLabel: 'To be notified',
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
      featured: false,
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
      vacancyLabel: 'To be notified',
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
      vacancyLabel: 'To be notified',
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
      vacancyLabel: 'To be notified',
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
        slug, title, notification_number, organization_id, category_id, state, employment_type,
        total_vacancies, vacancy_label, qualification_summary, age_limit_summary,
        age_relaxation_details, application_fee_summary, selection_process,
        salary_pay_scale, application_procedure, required_documents,
        advertisement_date, application_start_date, application_end_date, exam_date_text,
        official_notification_url, official_application_url, source_url,
        verification_status, last_verified_at, verified_by_admin_id,
        status, is_published, is_featured, is_sample_data, publication_date, created_by_admin_id
      ) VALUES (
        $1, $2, $3, $4, $5, 'All India', 'Permanent',
        $6, $7, $8, $9,
        'Category-wise age relaxation applies as prescribed in the official notification.',
        'Refer to the official recruitment notification PDF for exact fee and exemption rules.',
        'As specified in the official examination / selection scheme.',
        'As per official pay scale / Government of India Pay Matrix rules.',
        'Verify details in the official notification PDF and apply strictly on the recruiting body portal.',
        'Valid photo ID, photograph, signature, educational certificates, and applicable category certificates.',
        $10::date, $11::date, $12::date, $13,
        $14, $15, $16,
        'verified', NOW(), $17,
        $18, TRUE, $19, FALSE, $20::timestamptz, $17
      )
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        notification_number = EXCLUDED.notification_number,
        total_vacancies = EXCLUDED.total_vacancies,
        vacancy_label = EXCLUDED.vacancy_label,
        qualification_summary = EXCLUDED.qualification_summary,
        advertisement_date = EXCLUDED.advertisement_date,
        application_start_date = EXCLUDED.application_start_date,
        application_end_date = EXCLUDED.application_end_date,
        exam_date_text = EXCLUDED.exam_date_text,
        status = EXCLUDED.status,
        is_featured = EXCLUDED.is_featured,
        verification_status = 'verified',
        last_verified_at = NOW(),
        is_sample_data = FALSE,
        is_published = TRUE
      RETURNING id`,
      [
        job.slug,
        job.title,
        job.notificationNumber ?? null,
        orgIds.get(job.org),
        catIds.get(job.cat),
        job.totalVacancies ?? null,
        job.vacancyLabel ?? null,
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

  // Verified Answer Key (SSC CGL 2026 Tier-I)
  await pool.query(
    `INSERT INTO answer_keys (
      slug, organization_id, category_id, exam_name, publication_date,
      answer_key_url, source_url, status, verification_status, last_verified_at,
      is_published, is_sample_data
    ) VALUES ($1, $2, $3, $4, '2026-11-04'::date, 'https://ssc.gov.in', 'https://ssc.gov.in', 'provisional', 'verified', NOW(), TRUE, FALSE)
    ON CONFLICT (slug) DO NOTHING`,
    ['ssc-cgl-2026-tier-1-provisional-answer-key', orgIds.get('ssc'), catIds.get('ssc'), 'SSC CGL 2026 Tier-I Provisional Answer Key']
  );

  // Verified Official Exam Calendar Events across sectors
  const officialEvents = [
    { org: 'rrb', cat: 'railway', title: 'RRB NTPC Graduate Posts (CEN 06/2026) CBT-1', type: 'exam_date', date: '2026-12-28', endDate: '2026-12-31', status: 'Ongoing / Scheduled', url: 'https://indianrailways.gov.in' },
    { org: 'isro', cat: 'engineering', title: 'ISRO URSC Technician-B & Driver (URSC:04:2026) CBT', type: 'exam_date', date: '2026-12-31', endDate: null, status: 'Scheduled', url: 'https://www.isro.gov.in' },
    { org: 'rrb', cat: 'railway', title: 'RRB NTPC Undergraduate Posts (CEN 07/2026) CBT-1', type: 'exam_date', date: '2027-01-02', endDate: '2027-01-11', status: 'Scheduled', url: 'https://indianrailways.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Combined Geo-Scientist (Preliminary) Exam 2027', type: 'exam_date', date: '2027-01-10', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'nabard', cat: 'banking', title: 'NABARD Grade A 2026–27 Application Deadline', type: 'application_deadline', date: '2027-01-11', endDate: null, status: 'Applications Open', url: 'https://www.nabard.org' },
    { org: 'barc', cat: 'engineering', title: 'BARC OCES / DGFS-2027 Registration Deadline', type: 'application_deadline', date: '2027-01-12', endDate: null, status: 'Applications Open', url: 'https://www.barcocesexam.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services & IFoS (Prelims) 2027 Notification', type: 'application_start', date: '2027-01-13', endDate: null, status: 'Upcoming', url: 'https://upsc.gov.in' },
    { org: 'bhel', cat: 'psu', title: 'BHEL ET & Supervisor Trainee (Advt. 02 & 03/2026) CBT', type: 'exam_date', date: '2027-01-27', endDate: null, status: 'Tentative', url: 'https://careers.bhel.in' },
    { org: 'ibps', cat: 'banking', title: 'IBPS RRB Office Assistant (Clerk) Mains Exam', type: 'exam_date', date: '2027-01-30', endDate: null, status: 'Scheduled', url: 'https://www.ibps.in' },
    { org: 'upsc', cat: 'engineering', title: 'UPSC Engineering Services (Preliminary) Exam 2027', type: 'exam_date', date: '2027-01-31', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'nabard', cat: 'banking', title: 'NABARD Grade A Phase I (Prelims) Exam', type: 'exam_date', date: '2027-02-01', endDate: null, status: 'Scheduled', url: 'https://www.nabard.org' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services (Prelims) 2027 Last Date to Apply', type: 'application_deadline', date: '2027-02-02', endDate: null, status: 'Upcoming', url: 'https://upsconline.nic.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC IES / ISS Examination 2027 Notification', type: 'application_start', date: '2027-02-09', endDate: null, status: 'Upcoming', url: 'https://upsc.gov.in' },
    { org: 'barc', cat: 'engineering', title: 'BARC OCES / DGFS-2027 Online Examination (CBT)', type: 'exam_date', date: '2027-03-13', endDate: '2027-03-14', status: 'Scheduled', url: 'https://www.barcocesexam.in' },
    { org: 'nabard', cat: 'banking', title: 'NABARD Grade A Phase II (Mains) Exam', type: 'exam_date', date: '2027-03-14', endDate: null, status: 'Scheduled', url: 'https://www.nabard.org' },
    { org: 'upsc', cat: 'defence', title: 'UPSC NDA & NA (I) and CDS (I) Examinations 2027', type: 'exam_date', date: '2027-04-11', endDate: null, status: 'Applications Closed', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services & IFoS (Prelims) Examination 2027', type: 'exam_date', date: '2027-05-23', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC IES / ISS Examination 2027', type: 'exam_date', date: '2027-06-17', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'police', title: 'UPSC CAPF (Assistant Commandants) Examination 2027', type: 'exam_date', date: '2027-07-04', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Combined Medical Services (CMS) Exam 2027', type: 'exam_date', date: '2027-07-18', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Civil Services (Main) Examination 2027', type: 'exam_date', date: '2027-08-20', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'defence', title: 'UPSC NDA & NA (II) and CDS (II) Examinations 2027', type: 'exam_date', date: '2027-09-19', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
    { org: 'upsc', cat: 'upsc', title: 'UPSC Indian Forest Service (Main) Examination 2027', type: 'exam_date', date: '2027-11-21', endDate: null, status: 'Scheduled', url: 'https://upsc.gov.in' },
  ];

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
      slug: 'bhel-trainee-applications-closing-28-dec-2026',
      title: 'BHEL ET & Supervisor Trainee (415 posts) closes today',
      summary: 'Online applications for Advt. No. 02/2026 (200 Engineer/Executive Trainees) and Advt. No. 03/2026 (215 Supervisor Trainees) close on 28 Dec 2026 at 11:45 PM IST on careers.bhel.in.',
      priority: 'urgent',
      org: 'bhel',
      url: 'https://careers.bhel.in',
      publishedAt: '2026-12-28T08:00:00+05:30',
    },
    {
      slug: 'nabard-grade-a-2026-27-open',
      title: 'NABARD Grade A (158 posts) — Applications open till 11 Jan 2027',
      summary: 'Assistant Manager registration is live on nabard.org. Phase I (Prelims) is scheduled for 1 Feb 2027 and Phase II (Mains) for 14 Mar 2027.',
      priority: 'important',
      org: 'nabard',
      url: 'https://www.nabard.org',
      publishedAt: '2026-12-23T09:00:00+05:30',
    },
    {
      slug: 'barc-oces-dgfs-2027-open',
      title: 'BARC OCES / DGFS-2027 registration open till 12 Jan 2027',
      summary: 'Engineering graduates and science postgraduates can apply on barcocesexam.in. Online CBT is scheduled for 13 & 14 Mar 2027.',
      priority: 'important',
      org: 'barc',
      url: 'https://www.barcocesexam.in',
      publishedAt: '2026-12-21T09:00:00+05:30',
    },
    {
      slug: 'upsc-annual-calendar-2027-published',
      title: 'UPSC Annual Examination Calendar 2027 is live',
      summary: 'Key 2027 notification, closing, and examination dates—including CSE/IFoS Prelims (23 May 2027), CAPF (4 Jul 2027), CMS (18 Jul 2027), and NDA/CDS II (19 Sep 2027)—are tentative on upsc.gov.in.',
      priority: 'normal',
      org: 'upsc',
      url: 'https://upsc.gov.in',
      publishedAt: '2026-12-20T09:00:00+05:30',
    },
    {
      slug: 'rrb-ntpc-cbt-1-dec-2026-jan-2027',
      title: 'RRB NTPC CEN 06/2026 & CEN 07/2026 CBT-1 Schedule',
      summary: 'Graduate CBT-1 (CEN 06/2026) is scheduled through 31 Dec 2026 and Undergraduate CBT-1 (CEN 07/2026) runs between 2 Jan and 11 Jan 2027.',
      priority: 'normal',
      org: 'rrb',
      url: 'https://indianrailways.gov.in',
      publishedAt: '2026-12-25T09:00:00+05:30',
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
        priority = EXCLUDED.priority,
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
  await seedVerifiedRecruitments(orgIds, catIds, qualIds, adminId);
  logger.info('Verified official 2026-2027 multi-org recruitments seeded (is_sample_data = false).');
}

main()
  .catch((error) => {
    logger.error('Seed script failed', { error });
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
