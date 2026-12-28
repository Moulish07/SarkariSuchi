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
  { name: 'Medical & Healthcare', slug: 'medical', desc: 'AIIMS NORCET, ESIC, medical officers and nursing recruitments.', order: 11, popular: false },
  { name: 'Judiciary', slug: 'judiciary', desc: 'State judicial services, civil judge and legal officer examinations.', order: 12, popular: false },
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
  { name: 'Indian Navy', short: 'Indian Navy', slug: 'indian-navy', type: 'defence', state: 'All India', site: 'https://www.joinindiannavy.gov.in' },
  { name: 'Indian Air Force', short: 'IAF', slug: 'iaf', type: 'defence', state: 'All India', site: 'https://afcat.cdac.in' },
  { name: 'Indian Coast Guard', short: 'ICG', slug: 'icg', type: 'defence', state: 'All India', site: 'https://joinindiancoastguard.cdac.in' },
  { name: 'Reserve Bank of India', short: 'RBI', slug: 'rbi', type: 'banking', state: 'All India', site: 'https://www.rbi.org.in' },
  { name: 'Small Industries Development Bank of India', short: 'SIDBI', slug: 'sidbi', type: 'banking', state: 'All India', site: 'https://www.sidbi.in' },
  { name: 'Power Grid Corporation of India', short: 'POWERGRID', slug: 'powergrid', type: 'psu', state: 'All India', site: 'https://www.powergrid.in' },
  { name: 'Employees State Insurance Corporation', short: 'ESIC', slug: 'esic', type: 'central', state: 'All India', site: 'https://www.esic.gov.in' },
  { name: 'All India Institute of Medical Sciences', short: 'AIIMS', slug: 'aiims', type: 'central', state: 'All India', site: 'https://www.aiimsexams.ac.in' },
  { name: 'Bihar Public Service Commission', short: 'BPSC', slug: 'bpsc', type: 'state', state: 'Bihar', site: 'https://bpsc.bihar.gov.in' },
  { name: 'Madhya Pradesh Public Service Commission', short: 'MPPSC', slug: 'mppsc', type: 'state', state: 'Madhya Pradesh', site: 'https://mppsc.mp.gov.in' },
  { name: 'Maharashtra Public Service Commission', short: 'MPSC', slug: 'mpsc', type: 'state', state: 'Maharashtra', site: 'https://mpsc.gov.in' },
  { name: 'Tamil Nadu Public Service Commission', short: 'TNPSC', slug: 'tnpsc', type: 'state', state: 'Tamil Nadu', site: 'https://www.tnpsc.gov.in' },
  { name: 'Uttar Pradesh Police Recruitment & Promotion Board', short: 'UP Police', slug: 'up-police', type: 'police', state: 'Uttar Pradesh', site: 'https://uppbpb.gov.in' },
  { name: 'Uttarakhand Subordinate Service Selection Commission', short: 'UKSSSC', slug: 'uksssc', type: 'state', state: 'Uttarakhand', site: 'https://sssc.uk.gov.in' },
  { name: 'West Bengal Public Service Commission', short: 'WBPSC', slug: 'wbpsc', type: 'state', state: 'West Bengal', site: 'https://psc.wb.gov.in' },
  { name: 'West Bengal Police Recruitment Board', short: 'WBPRB', slug: 'wbprb', type: 'police', state: 'West Bengal', site: 'https://prb.wb.gov.in' },
  { name: 'Calcutta High Court', short: 'Calcutta HC', slug: 'calcutta-high-court', type: 'state', state: 'West Bengal', site: 'https://www.calcuttahighcourt.gov.in' },
  { name: 'West Bengal State Electricity Distribution Company Limited', short: 'WBSEDCL', slug: 'wbsedcl', type: 'psu', state: 'West Bengal', site: 'https://www.wbsedcl.in' },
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
  state?: string;
  employmentType?: 'Permanent' | 'Contractual' | 'Apprenticeship' | 'Fellowship' | 'Deputation' | 'Temporary';
  quals: string[];
  totalVacancies?: number | null;
  vacancyLabel?: string;
  qualSummary: string;
  ageSummary: string;
  advDate: string | null;
  startDate: string | null;
  endDate: string | null;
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

    // --- REGIONAL STATE PSC, POLICE, JUDICIARY, DEFENCE, MEDICAL & BANKING ---
    {
      slug: 'uksssc-police-constable-fireman-2026',
      title: 'UKSSSC Police Constable, PAC/IRB & Fireman Recruitment (Uttarakhand)',
      org: 'uksssc',
      cat: 'police',
      state: 'Uttarakhand',
      quals: ['12th-pass'],
      totalVacancies: 1694,
      qualSummary: '12th Pass (Intermediate) from a recognized board as per UKSSSC official advertisement.',
      ageSummary: 'As specified in the official UKSSSC notification.',
      advDate: '2026-12-01',
      startDate: '2026-12-01',
      endDate: '2026-12-30',
      examDateText: 'Written Exam: 04 Apr 2027 (Tentative)',
      applyUrl: 'https://sssc.uk.gov.in',
      pdfUrl: 'https://sssc.uk.gov.in',
      sourceUrl: 'https://sssc.uk.gov.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Last Date to Apply', value: '2026-12-30', display: '30 Dec 2026' },
        { label: 'Written Examination (Tentative)', value: '2027-04-04', display: '04 Apr 2027' },
      ],
    },
    {
      slug: 'uppsc-judicial-service-civil-judge-2026',
      title: 'UPPSC Judicial Service Civil Judge (Junior Division) 2026',
      org: 'uppsc',
      cat: 'judiciary',
      state: 'Uttar Pradesh',
      quals: ['graduation', 'other-qualifications'],
      vacancyLabel: 'Check official notice',
      qualSummary: "Bachelor's degree in Law (LL.B.) from a recognized university as prescribed by UPPSC.",
      ageSummary: 'As specified on uppsc.up.nic.in.',
      advDate: '2026-12-01',
      startDate: '2026-12-01',
      endDate: '2027-01-02',
      examDateText: 'Modification window closes 08 Jan 2027',
      applyUrl: 'https://uppsc.up.nic.in',
      pdfUrl: 'https://uppsc.up.nic.in',
      sourceUrl: 'https://uppsc.up.nic.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Extended Last Date to Apply / Fee', value: '2027-01-02', display: '02 Jan 2027' },
        { label: 'Form Modification Window Closes', value: '2027-01-08', display: '08 Jan 2027' },
      ],
    },
    {
      slug: 'tnpsc-combined-technical-services-non-interview-ii-2026',
      title: 'TNPSC Combined Technical Services (Non-Interview) II — Notif. 14/2026',
      notificationNumber: '14/2026',
      org: 'tnpsc',
      cat: 'state-government',
      state: 'Tamil Nadu',
      quals: ['btech-be', 'diploma', 'graduation'],
      totalVacancies: 1166,
      qualSummary: 'Post-specific Engineering / Science / Technical degree or diploma as notified in TNPSC Notification No. 14/2026.',
      ageSummary: 'As specified in TNPSC Notification No. 14/2026.',
      advDate: '2026-12-04',
      startDate: '2026-12-08',
      endDate: '2027-01-06',
      examDateText: 'Correction Window: 10–12 Jan 2027',
      applyUrl: 'https://www.tnpsc.gov.in',
      pdfUrl: 'https://www.tnpsc.gov.in',
      sourceUrl: 'https://www.tnpsc.gov.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Notification Date', value: '2026-12-04', display: '04 Dec 2026' },
        { label: 'Online Application Opens', value: '2026-12-08', display: '08 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-06', display: '06 Jan 2027' },
        { label: 'Correction Window', value: '2027-01-10', display: '10 Jan – 12 Jan 2027' },
      ],
    },
    {
      slug: 'mppsc-state-service-forest-service-2027',
      title: 'MPPSC State Service & State Forest Service Exam 2027 (Advt. 15/2026)',
      notificationNumber: '15/2026',
      org: 'mppsc',
      cat: 'state-government',
      state: 'Madhya Pradesh',
      quals: ['graduation'],
      totalVacancies: 361,
      qualSummary: "Bachelor's degree from a recognized university (relevant science/engineering degree for Forest Service posts).",
      ageSummary: 'As specified in MPPSC Advt. No. 15/2026.',
      advDate: '2026-12-24',
      startDate: '2026-12-26',
      endDate: '2027-01-08',
      examDateText: 'Preliminary Exam: 07 Feb 2027',
      applyUrl: 'https://mppsc.mp.gov.in',
      pdfUrl: 'https://mppsc.mp.gov.in',
      sourceUrl: 'https://mppsc.mp.gov.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Notification Date', value: '2026-12-24', display: '24 Dec 2026' },
        { label: 'Online Application Opens', value: '2026-12-26', display: '26 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-08', display: '08 Jan 2027' },
        { label: 'Correction Window', value: '2026-12-28', display: '28 Dec 2026 – 13 Jan 2027' },
        { label: 'Preliminary Examination', value: '2027-02-07', display: '07 Feb 2027' },
      ],
    },
    {
      slug: 'up-police-constable-2026-27',
      title: 'UP Police Constable Recruitment (Civil Police & SSF) 2026–27',
      org: 'up-police',
      cat: 'police',
      state: 'Uttar Pradesh',
      quals: ['12th-pass'],
      totalVacancies: 2954,
      qualSummary: '12th Pass (Intermediate) from a recognized board in India.',
      ageSummary: 'As prescribed in the official UPPRPB notification.',
      advDate: '2026-12-10',
      startDate: '2026-12-11',
      endDate: '2027-01-10',
      examDateText: 'Fee reconciliation till 13 Jan 2027',
      applyUrl: 'https://uppbpb.gov.in',
      pdfUrl: 'https://uppbpb.gov.in',
      sourceUrl: 'https://uppbpb.gov.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Notification Release', value: '2026-12-10', display: '10 Dec 2026' },
        { label: 'Online Application Opens', value: '2026-12-11', display: '11 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-10', display: '10 Jan 2027' },
        { label: 'Fee Reconciliation Last Date', value: '2027-01-13', display: '13 Jan 2027' },
      ],
    },
    {
      slug: 'indian-navy-10-plus-2-btech-cadet-july-2027',
      title: 'Indian Navy 10+2 (B.Tech) Cadet Entry Scheme — July 2027 Course',
      org: 'indian-navy',
      cat: 'defence',
      state: 'All India',
      quals: ['12th-pass'],
      vacancyLabel: 'Check official notice',
      qualSummary: '12th Pass (PCM) with valid JEE Main score; permanent commission entry.',
      ageSummary: 'As notified on joinindiannavy.gov.in.',
      advDate: '2026-12-18',
      startDate: '2026-12-18',
      endDate: '2027-01-11',
      examDateText: 'Shortlisting via JEE Main score (SSB follows)',
      applyUrl: 'https://www.joinindiannavy.gov.in',
      pdfUrl: 'https://www.joinindiannavy.gov.in',
      sourceUrl: 'https://www.joinindiannavy.gov.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Online Application Opens', value: '2026-12-18', display: '18 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-11', display: '11 Jan 2027' },
      ],
    },
    {
      slug: 'bpsc-assistant-director-agriculture-2026',
      title: 'BPSC Assistant Director (Agriculture Dept.) Recruitment 2026',
      org: 'bpsc',
      cat: 'state-government',
      state: 'Bihar',
      quals: ['graduation', 'post-graduation'],
      totalVacancies: 147,
      qualSummary: 'Degree in Agriculture / allied discipline as specified in the official BPSC advertisement.',
      ageSummary: 'As specified on bpsc.bihar.gov.in.',
      advDate: '2026-12-15',
      startDate: '2026-12-15',
      endDate: '2027-01-12',
      examDateText: 'To be notified on bpsc.bihar.gov.in',
      applyUrl: 'https://bpsc.bihar.gov.in',
      pdfUrl: 'https://bpsc.bihar.gov.in',
      sourceUrl: 'https://bpsc.bihar.gov.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Online Application Opens', value: '2026-12-15', display: '15 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-12', display: '12 Jan 2027' },
      ],
    },
    {
      slug: 'bpsc-research-officer-08-2026',
      title: 'BPSC Research Officer (Revenue & Land Reforms) — Advt. 08/2026',
      notificationNumber: '08/2026',
      org: 'bpsc',
      cat: 'state-government',
      state: 'Bihar',
      quals: ['post-graduation', 'graduation'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'As prescribed in BPSC Advertisement No. 08/2026 on bpsc.bihar.gov.in.',
      ageSummary: 'As prescribed in BPSC Advt. 08/2026.',
      advDate: '2026-12-29',
      startDate: '2026-12-29',
      endDate: '2027-01-28',
      examDateText: 'To be notified on bpsc.bihar.gov.in',
      applyUrl: 'https://bpsc.bihar.gov.in',
      pdfUrl: 'https://bpsc.bihar.gov.in',
      sourceUrl: 'https://bpsc.bihar.gov.in',
      status: 'upcoming',
      featured: false,
      dates: [
        { label: 'Online Application Opens', value: '2026-12-29', display: '29 Dec 2026' },
        { label: 'Last Date to Apply', value: '2027-01-28', display: '28 Jan 2027' },
      ],
    },
    {
      slug: 'indian-navy-ssc-officer-st-28-2027',
      title: 'Indian Navy Short Service Commission (SSC) Officer Entry — Jan 2028',
      org: 'indian-navy',
      cat: 'defence',
      state: 'All India',
      quals: ['graduation', 'btech-be', 'post-graduation'],
      totalVacancies: 270,
      qualSummary: 'Executive, Education & Technical branch degrees as detailed on joinindiannavy.gov.in.',
      ageSummary: 'Branch-wise age criteria per official Navy notification.',
      advDate: '2027-01-01',
      startDate: '2027-01-01',
      endDate: '2027-02-04',
      examDateText: 'Shortlisting followed by SSB Interview',
      applyUrl: 'https://www.joinindiannavy.gov.in',
      pdfUrl: 'https://www.joinindiannavy.gov.in',
      sourceUrl: 'https://www.joinindiannavy.gov.in',
      status: 'upcoming',
      featured: false,
      dates: [
        { label: 'Online Application Opens', value: '2027-01-01', display: '01 Jan 2027' },
        { label: 'Last Date to Apply', value: '2027-02-04', display: '04 Feb 2027' },
      ],
    },
    {
      slug: 'esic-insurance-medical-officer-grade-ii-2026',
      title: 'ESIC Insurance Medical Officer (IMO) Grade-II Recruitment 2026',
      org: 'esic',
      cat: 'medical',
      state: 'All India',
      quals: ['other-qualifications'],
      totalVacancies: 871,
      qualSummary: 'MBBS / recognized medical qualification mapped via UPSC CMSE scores; offline submission via Speed Post.',
      ageSummary: 'As specified in the official ESIC IMO Grade-II notification.',
      advDate: '2026-12-03',
      startDate: '2026-12-03',
      endDate: '2027-02-01',
      examDateText: 'Remote area receipt deadline: 08 Feb 2027',
      applyUrl: 'https://www.esic.gov.in',
      pdfUrl: 'https://www.esic.gov.in',
      sourceUrl: 'https://www.esic.gov.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Notification Release', value: '2026-12-03', display: '03 Dec 2026' },
        { label: 'Last Date (Speed Post Receipt)', value: '2027-02-01', display: '01 Feb 2027' },
        { label: 'Remote Areas Last Date', value: '2027-02-08', display: '08 Feb 2027' },
      ],
    },
    {
      slug: 'powergrid-engineer-trainee-gate-2027',
      title: 'POWERGRID Engineer Trainee via GATE 2027 (Advt. CC/03/2026)',
      notificationNumber: 'CC/03/2026',
      org: 'powergrid',
      cat: 'engineering',
      state: 'All India',
      quals: ['btech-be'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Full-time B.E. / B.Tech / B.Sc. (Engg.) in notified disciplines with valid GATE 2027 score.',
      ageSummary: 'As specified in POWERGRID Advt. CC/03/2026.',
      advDate: '2026-12-01',
      startDate: '2026-12-01',
      endDate: '2027-04-30',
      examDateText: 'Selection based on GATE 2027 score',
      applyUrl: 'https://www.powergrid.in',
      pdfUrl: 'https://www.powergrid.in',
      sourceUrl: 'https://www.powergrid.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Extended Last Date to Apply', value: '2027-04-30', display: '30 Apr 2027' },
      ],
    },
    {
      slug: 'mpsc-maharashtra-group-c-combined-2026-27',
      title: 'MPSC Maharashtra Group-C Services Combined Examination',
      org: 'mpsc',
      cat: 'state-government',
      state: 'Maharashtra',
      quals: ['graduation'],
      totalVacancies: 16717,
      qualSummary: 'Graduation in any discipline (post-specific typing / technical qualifications apply per MPSC).',
      ageSummary: 'As notified on mpsc.gov.in.',
      advDate: '2026-10-01',
      startDate: '2026-10-01',
      endDate: '2026-11-15',
      examDateText: 'Preliminary Exam: 24 Jan 2027',
      applyUrl: 'https://mpsc.gov.in',
      pdfUrl: 'https://mpsc.gov.in',
      sourceUrl: 'https://mpsc.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Preliminary Examination (Rescheduled)', value: '2027-01-24', display: '24 Jan 2027' },
      ],
    },
    {
      slug: 'iaf-afcat-01-2027',
      title: 'Indian Air Force AFCAT (01/2027 Batch)',
      org: 'iaf',
      cat: 'defence',
      state: 'All India',
      quals: ['graduation', 'btech-be'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Graduation / B.E. / B.Tech as required for Flying and Ground Duty (Technical / Non-Technical) branches.',
      ageSummary: 'Branch-wise limits per official AFCAT 01/2027 notice.',
      advDate: '2026-11-12',
      startDate: '2026-11-12',
      endDate: '2026-12-18',
      examDateText: 'AFCAT Exam: 31 Jan 2027 (Sunday)',
      applyUrl: 'https://afcat.cdac.in',
      pdfUrl: 'https://afcat.cdac.in',
      sourceUrl: 'https://afcat.cdac.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Online Application Window', value: '2026-11-12', display: '12 Nov – 18 Dec 2026' },
        { label: 'Online Examination', value: '2027-01-31', display: '31 Jan 2027' },
      ],
    },
    {
      slug: 'icg-assistant-commandant-01-2028',
      title: 'Indian Coast Guard Assistant Commandant (01/2028 Batch)',
      org: 'icg',
      cat: 'defence',
      state: 'All India',
      quals: ['graduation', 'btech-be'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Graduate / Engineering degree as per branch requirements on joinindiancoastguard.cdac.in.',
      ageSummary: 'As notified by Indian Coast Guard.',
      advDate: '2026-12-14',
      startDate: '2026-12-14',
      endDate: '2026-12-27',
      examDateText: 'Stage-I (CGCAT): 16 Jan 2027 (Tentative)',
      applyUrl: 'https://joinindiancoastguard.cdac.in',
      pdfUrl: 'https://joinindiancoastguard.cdac.in',
      sourceUrl: 'https://joinindiancoastguard.cdac.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Online Application Window', value: '2026-12-14', display: '14 Dec – 27 Dec 2026' },
        { label: 'Stage-I CGCAT (Tentative)', value: '2027-01-16', display: '16 Jan 2027' },
      ],
    },
    {
      slug: 'sidbi-grade-a-b-officers-2026',
      title: 'SIDBI Grade A & Grade B Officers Recruitment 2026',
      org: 'sidbi',
      cat: 'banking',
      state: 'All India',
      quals: ['graduation', 'post-graduation'],
      totalVacancies: 68,
      qualSummary: 'Stream-specific Graduation / Post Graduation / professional qualification per SIDBI official notification.',
      ageSummary: 'As notified on sidbi.in.',
      advDate: '2026-11-20',
      startDate: '2026-11-20',
      endDate: '2026-12-11',
      examDateText: 'Online Exam: 27 Dec 2026 | Interviews: Feb 2027',
      applyUrl: 'https://www.sidbi.in',
      pdfUrl: 'https://www.sidbi.in',
      sourceUrl: 'https://www.sidbi.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Last Date to Apply', value: '2026-12-11', display: '11 Dec 2026' },
        { label: 'Online Examination', value: '2026-12-27', display: '27 Dec 2026' },
      ],
    },
    {
      slug: 'rbi-grade-b-2027',
      title: 'RBI Grade B Officer Examination (Panel Year 2027)',
      org: 'rbi',
      cat: 'banking',
      state: 'All India',
      quals: ['graduation', 'post-graduation'],
      vacancyLabel: 'To be notified',
      qualSummary: 'Graduate / Postgraduate with prescribed minimum percentage (exact criteria released with formal notification in Feb 2027).',
      ageSummary: 'As per RBI Annual Recruitment Calendar 2027.',
      advDate: null,
      startDate: null,
      endDate: null,
      examDateText: 'Notification: Feb 2027 | Phase I: Apr 2027 | Phase II: May/Jun 2027',
      applyUrl: 'https://www.rbi.org.in',
      pdfUrl: 'https://www.rbi.org.in',
      sourceUrl: 'https://www.rbi.org.in',
      status: 'upcoming',
      featured: false,
      dates: [
        { label: 'Expected Notification', value: '2027-02-01', display: 'February 2027 (Tentative)' },
        { label: 'Phase I Exam', value: '2027-04-01', display: 'April 2027 (Tentative)' },
        { label: 'Phase II Exam', value: '2027-05-01', display: 'May / June 2027 (Tentative)' },
      ],
    },
    {
      slug: 'aiims-norcet-12-2027',
      title: 'AIIMS NORCET-12 (Nursing Officer Common Eligibility Test) 2027',
      org: 'aiims',
      cat: 'medical',
      state: 'All India',
      quals: ['graduation', 'diploma'],
      vacancyLabel: 'To be notified',
      qualSummary: 'B.Sc. Nursing / Diploma in GNM with registration & experience as specified in AIIMS NORCET notification.',
      ageSummary: 'As specified on aiimsexams.ac.in.',
      advDate: null,
      startDate: null,
      endDate: null,
      examDateText: 'Stage-I CBT: 10 Apr 2027 | Stage-II: 30 Apr 2027 (Tentative)',
      applyUrl: 'https://www.aiimsexams.ac.in',
      pdfUrl: 'https://www.aiimsexams.ac.in',
      sourceUrl: 'https://www.aiimsexams.ac.in',
      status: 'upcoming',
      featured: false,
      dates: [
        { label: 'Expected Notification', value: '2027-02-15', display: 'Feb / Mar 2027 (Tentative)' },
        { label: 'Stage-I CBT', value: '2027-04-10', display: '10 Apr 2027 (Tentative)' },
        { label: 'Stage-II CBT', value: '2027-04-30', display: '30 Apr 2027 (Tentative)' },
      ],
    },

    // --- WEST BENGAL ---
    {
      slug: 'wbsedcl-chief-security-officer-rmp-2026-01',
      title: 'WBSEDCL Security Posts Recruitment — Advt. RMP/2026/01 (West Bengal)',
      notificationNumber: 'RMP/2026/01',
      org: 'wbsedcl',
      cat: 'psu',
      state: 'West Bengal',
      employmentType: 'Contractual',
      quals: ['graduation', 'other-qualifications'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Contractual Chief Security Officer & allied security roles per WBSEDCL Notification RMP/2026/01 (apply via email as notified).',
      ageSummary: 'As specified in WBSEDCL Notification RMP/2026/01.',
      advDate: '2026-12-02',
      startDate: '2026-12-02',
      endDate: '2026-12-31',
      examDateText: 'Email application deadline: 31 Dec 2026 (5:00 PM IST)',
      applyUrl: 'https://www.wbsedcl.in',
      pdfUrl: 'https://www.wbsedcl.in',
      sourceUrl: 'https://www.wbsedcl.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Email Application Opens', value: '2026-12-02', display: '02 Dec 2026' },
        { label: 'Last Date (Chief Security Officer)', value: '2026-12-31', display: '31 Dec 2026 (5:00 PM IST)' },
      ],
    },
    {
      slug: 'calcutta-high-court-district-judge-direct-5851-rg',
      title: 'Calcutta High Court District Judge (Entry Level — Direct Recruitment)',
      notificationNumber: '5851-RG',
      org: 'calcutta-high-court',
      cat: 'judiciary',
      state: 'West Bengal',
      quals: ['graduation', 'other-qualifications'],
      totalVacancies: 11,
      qualSummary: 'West Bengal Judicial Service — Direct Recruitment for eligible advocates / judicial officers (offline application via Registered / Speed Post).',
      ageSummary: 'As specified in Calcutta High Court Advt. No. 5851-RG.',
      advDate: '2026-12-07',
      startDate: '2026-12-07',
      endDate: '2027-01-14',
      examDateText: 'Preliminary Exam date to be notified later',
      applyUrl: 'https://www.calcuttahighcourt.gov.in',
      pdfUrl: 'https://www.calcuttahighcourt.gov.in',
      sourceUrl: 'https://www.calcuttahighcourt.gov.in',
      status: 'open',
      featured: true,
      dates: [
        { label: 'Notification Date', value: '2026-12-07', display: '07 Dec 2026' },
        { label: 'Last Date (Offline Receipt)', value: '2027-01-14', display: '14 Jan 2027 (4:30 PM IST)' },
      ],
    },
    {
      slug: 'calcutta-high-court-district-judge-lce-5852-rg',
      title: 'Calcutta High Court District Judge (Limited Competitive Exam — LCE)',
      notificationNumber: '5852-RG',
      org: 'calcutta-high-court',
      cat: 'judiciary',
      state: 'West Bengal',
      quals: ['graduation', 'other-qualifications'],
      totalVacancies: 20,
      qualSummary: 'West Bengal Judicial Service — LCE for serving Civil Judges (Senior Division); submit through proper channel.',
      ageSummary: 'As specified in Calcutta High Court Advt. No. 5852-RG.',
      advDate: '2026-12-07',
      startDate: '2026-12-07',
      endDate: '2027-01-14',
      examDateText: 'Preliminary Exam date to be notified later',
      applyUrl: 'https://www.calcuttahighcourt.gov.in',
      pdfUrl: 'https://www.calcuttahighcourt.gov.in',
      sourceUrl: 'https://www.calcuttahighcourt.gov.in',
      status: 'open',
      featured: false,
      dates: [
        { label: 'Notification Date', value: '2026-12-07', display: '07 Dec 2026' },
        { label: 'Last Date (Offline Receipt)', value: '2027-01-14', display: '14 Jan 2027 (4:30 PM IST)' },
      ],
    },
    {
      slug: 'wbpsc-industrial-development-officer-15-2024',
      title: 'WBPSC Industrial Development Officer (IDO) — Advt. 15/2024',
      notificationNumber: '15/2024',
      org: 'wbpsc',
      cat: 'state-government',
      state: 'West Bengal',
      quals: ['graduation', 'diploma'],
      totalVacancies: 247,
      qualSummary: 'Degree / Diploma as specified in official WBPSC Advt. No. 15/2024 on psc.wb.gov.in.',
      ageSummary: 'As specified in WBPSC Advt. No. 15/2024.',
      advDate: null,
      startDate: null,
      endDate: null,
      examDateText: 'Written Examination: February 2027',
      applyUrl: 'https://psc.wb.gov.in',
      pdfUrl: 'https://psc.wb.gov.in',
      sourceUrl: 'https://psc.wb.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Written Examination (Scheduled)', value: '2027-02-01', display: 'February 2027' },
      ],
    },
    {
      slug: 'wbpsc-clerkship-examination-12-2024',
      title: 'WBPSC Clerkship Examination (LDA / LDC) — Advt. 12/2024',
      notificationNumber: '12/2024',
      org: 'wbpsc',
      cat: 'state-government',
      state: 'West Bengal',
      quals: ['10th-pass'],
      vacancyLabel: 'Check official notice',
      qualSummary: 'Madhyamik (10th Pass) from WBBSE or equivalent with computer typing proficiency.',
      ageSummary: 'As specified in WBPSC Advt. No. 12/2024.',
      advDate: null,
      startDate: null,
      endDate: null,
      examDateText: 'Part-I Objective Exam held 26 & 27 Dec 2026',
      applyUrl: 'https://psc.wb.gov.in',
      pdfUrl: 'https://psc.wb.gov.in',
      sourceUrl: 'https://psc.wb.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Part-I Objective Exam', value: '2026-12-26', display: '26 & 27 Dec 2026' },
      ],
    },
    {
      slug: 'wbprb-warder-female-warder-2023',
      title: 'WBPRB Jail Warder & Female Warder Examination (2023 Cycle)',
      org: 'wbprb',
      cat: 'police',
      state: 'West Bengal',
      quals: ['10th-pass'],
      totalVacancies: 130,
      qualSummary: 'Madhyamik (10th Pass) from WBBSE or equivalent; written test scheduled under WBPRB/NOTICE-2026/35.',
      ageSummary: 'As specified in the original WBPRB Warder advertisement.',
      advDate: '2026-12-23',
      startDate: null,
      endDate: null,
      examDateText: 'Written Test: 21 Feb 2027 (Sunday, 12:00 PM – 1:00 PM IST)',
      applyUrl: 'https://prb.wb.gov.in',
      pdfUrl: 'https://prb.wb.gov.in',
      sourceUrl: 'https://prb.wb.gov.in',
      status: 'closed',
      featured: false,
      dates: [
        { label: 'Exam Schedule Notice (2026/35)', value: '2026-12-23', display: '23 Dec 2026' },
        { label: 'Written Examination', value: '2027-02-21', display: '21 Feb 2027 (12:00–1:00 PM IST)' },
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
        $1, $2, $3, $4, $5, $6, $22,
        $7, $8, $9, $10,
        'Category-wise age relaxation applies as prescribed in the official notification.',
        'Refer to the official recruitment notification PDF for exact fee and exemption rules.',
        'As specified in the official examination / selection scheme.',
        'As per official pay scale / Government of India Pay Matrix rules.',
        'Verify details in the official notification PDF and apply strictly on the recruiting body portal.',
        'Valid photo ID, photograph, signature, educational certificates, and applicable category certificates.',
        $11::date, $12::date, $13::date, $14,
        $15, $16, $17,
        'verified', NOW(), $18,
        $19, TRUE, $20, FALSE, COALESCE($21::timestamptz, NOW()), $18
      )
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        state = EXCLUDED.state,
        employment_type = EXCLUDED.employment_type,
        category_id = EXCLUDED.category_id,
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
        job.state ?? 'All India',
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
        job.advDate ? `${job.advDate}T09:00:00+05:30` : null,
        job.employmentType ?? 'Permanent',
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
    { org: 'icg', cat: 'defence', title: 'Indian Coast Guard Assistant Commandant (01/2028) Stage-I CGCAT', type: 'exam_date', date: '2027-01-16', endDate: null, status: 'Tentative', url: 'https://joinindiancoastguard.cdac.in' },
    { org: 'bpsc', cat: 'state-government', title: 'BPSC 72nd CCE Preliminary Examination', type: 'exam_date', date: '2027-01-17', endDate: null, status: 'Scheduled', url: 'https://bpsc.bihar.gov.in' },
    { org: 'mpsc', cat: 'state-government', title: 'MPSC Maharashtra Group-C Combined Prelims (16,717 posts)', type: 'exam_date', date: '2027-01-24', endDate: null, status: 'Scheduled', url: 'https://mpsc.gov.in' },
    { org: 'iaf', cat: 'defence', title: 'Indian Air Force AFCAT (01/2027) Online Examination', type: 'exam_date', date: '2027-01-31', endDate: null, status: 'Scheduled', url: 'https://afcat.cdac.in' },
    { org: 'mppsc', cat: 'state-government', title: 'MPPSC State Service & Forest Service 2027 Prelims', type: 'exam_date', date: '2027-02-07', endDate: null, status: 'Scheduled', url: 'https://mppsc.mp.gov.in' },
    { org: 'uksssc', cat: 'police', title: 'UKSSSC Police Constable & Fireman Written Exam', type: 'exam_date', date: '2027-04-04', endDate: null, status: 'Tentative', url: 'https://sssc.uk.gov.in' },
    { org: 'aiims', cat: 'medical', title: 'AIIMS NORCET-12 Stage-I CBT', type: 'exam_date', date: '2027-04-10', endDate: null, status: 'Tentative', url: 'https://www.aiimsexams.ac.in' },
    { org: 'aiims', cat: 'medical', title: 'AIIMS NORCET-12 Stage-II CBT', type: 'exam_date', date: '2027-04-30', endDate: null, status: 'Tentative', url: 'https://www.aiimsexams.ac.in' },
    { org: 'wbsedcl', cat: 'psu', title: 'WBSEDCL Chief Security Officer (RMP/2026/01) Deadline', type: 'application_deadline', date: '2026-12-31', endDate: null, status: 'Applications Open', url: 'https://www.wbsedcl.in' },
    { org: 'calcutta-high-court', cat: 'judiciary', title: 'Calcutta HC District Judge (5851-RG & 5852-RG) Offline Deadline', type: 'application_deadline', date: '2027-01-14', endDate: null, status: 'Applications Open', url: 'https://www.calcuttahighcourt.gov.in' },
    { org: 'wbprb', cat: 'police', title: 'WBPRB Jail Warder & Female Warder Written Test', type: 'exam_date', date: '2027-02-21', endDate: null, status: 'Scheduled', url: 'https://prb.wb.gov.in' },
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
      slug: 'wbprb-advance-notice-2026-33',
      title: 'WBPRB Advance Notice (2026/33): Upcoming West Bengal Police recruitment',
      summary: 'WBPRB issued document readiness guidelines on 21 Dec 2026 ahead of upcoming uniformed-department notifications. Keep age, education, caste/EWS, domicile & sports certificates ready. Warder written test is set for 21 Feb 2027.',
      priority: 'important',
      org: 'wbprb',
      url: 'https://prb.wb.gov.in',
      publishedAt: '2026-12-23T10:00:00+05:30',
    },
    {
      slug: 'state-police-psc-dec-2026-jan-2027',
      title: 'Regional openings live: UP Police, TNPSC, MPPSC, BPSC & UKSSSC',
      summary: 'Active regional drives include UP Police Constable (2,954 posts, till 10 Jan), UKSSSC Police (1,694 posts, till 30 Dec), TNPSC Technical II (1,166 posts, till 6 Jan), MPPSC SSE 2027 (361 posts, till 8 Jan), and BPSC Asst. Director (147 posts, till 12 Jan).',
      priority: 'important',
      org: 'up-police',
      url: 'https://uppbpb.gov.in',
      publishedAt: '2026-12-28T09:00:00+05:30',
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
