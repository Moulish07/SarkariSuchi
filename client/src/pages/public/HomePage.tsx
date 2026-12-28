import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  ExternalLink,
  FileCheck2,
  FileText,
  HardHat,
  Landmark,
  Search,
  Shield,
  ShieldAlert,
  TrainFront,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError, fetchHomepageData } from '@/api/client';
import { DeadlineTracker } from '@/components/jobs/DeadlineTracker';
import { JobCard } from '@/components/jobs/JobCard';
import { AdSlot } from '@/components/layout/AdSlot';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { formatNumberIN, POPULAR_CATEGORY_FALLBACK } from '@/lib/format';
import type { HomepagePayload } from '@/types';

const QUICK_CATEGORIES = [
  { label: 'Banking', slug: 'banking' },
  { label: 'Railway (RRB)', slug: 'railway' },
  { label: 'SSC', slug: 'ssc' },
  { label: 'UPSC', slug: 'upsc' },
  { label: 'Defence', slug: 'defence' },
  { label: 'Teaching', slug: 'teaching' },
  { label: 'State Govt', slug: 'state-government' },
  { label: 'Police', slug: 'police' },
];

const CATEGORY_ICONS: Record<string, typeof Landmark> = {
  banking: Landmark,
  railway: TrainFront,
  ssc: FileText,
  upsc: Building2,
  defence: Shield,
  teaching: BookOpen,
  'state-government': Users,
  engineering: HardHat,
  police: ShieldAlert,
};

const RESULT_STATUS_LABELS: Record<string, string> = {
  declared: 'Declared',
  awaited: 'Awaited',
  revised: 'Revised',
  final_merit: 'Final Merit',
};

const HOME_CACHE_KEY = 'sarkarisuchi_home_cache_v1';

function readCachedHome(): HomepagePayload | null {
  try {
    const raw = sessionStorage.getItem(HOME_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: HomepagePayload };
    if (Date.now() - parsed.ts > 15 * 60 * 1000) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function HomePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<HomepagePayload | null>(() => readCachedHome());
  const [loading, setLoading] = useState(() => readCachedHome() === null);
  const [errorState, setErrorState] = useState<{ code: string; message: string } | null>(null);
  const navigate = useNavigate();

  async function loadHome(attempt = 0) {
    if (!data && attempt === 0) setLoading(true);
    setErrorState(null);
    try {
      const payload = await fetchHomepageData();
      setData(payload);
      try {
        sessionStorage.setItem(HOME_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: payload }));
      } catch {
        // Ignore storage quota issues
      }
      setLoading(false);
    } catch (error) {
      const isTransient =
        !(error instanceof ApiClientError) ||
        error.status === 502 ||
        error.status === 503 ||
        error.status === 504;

      // Silently retry cold-start wakeups in the background before showing an error state
      if (isTransient && attempt < 3) {
        const delayMs = [1500, 3000, 5000][attempt] ?? 3000;
        window.setTimeout(() => void loadHome(attempt + 1), delayMs);
        return;
      }

      if (!data) {
        if (error instanceof ApiClientError) {
          setErrorState({ code: error.code, message: error.message });
        } else {
          setErrorState({
            code: 'NETWORK_ERROR',
            message: 'Unable to reach the SarkariSuchi API server. Please try again shortly.',
          });
        }
      }
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadHome(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleHeroSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/jobs?q=${encodeURIComponent(trimmed)}` : '/jobs');
  }

  const isDbSetupError =
    errorState?.code === 'DATABASE_UNAVAILABLE' || errorState?.code === 'SCHEMA_NOT_INITIALIZED';

  const popularCategories =
    data && data.popularCategories.length > 0
      ? data.popularCategories
      : POPULAR_CATEGORY_FALLBACK.map((cat, idx) => ({
          id: idx + 1,
          ...cat,
          activeJobsCount: 0,
        }));

  return (
    <>
      <DocumentHead
        title="SarkariSuchi — Indian Government Job Notifications, Admit Cards & Results"
        description="Track verified Indian government recruitment notifications, application deadlines, eligibility rules, admit cards, answer keys, and official examination results."
        canonicalPath="/"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'SarkariSuchi',
          url: import.meta.env.VITE_SITE_URL || window.location.origin,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${import.meta.env.VITE_SITE_URL || window.location.origin}/jobs?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />

      {/* 1. Editorial Hero Section */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-editorial px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="min-w-0 lg:col-span-8">
              <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-saffron-dark">
                <span className="h-[2px] w-6 bg-saffron" aria-hidden="true" />
                All-India &amp; State Recruitment Index
              </p>
              <h1 className="font-editorial text-3xl font-bold leading-tight tracking-tight text-navy sm:text-4xl lg:text-[42px]">
                Find Your Next Government Opportunity
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-subtle">
                Structured notifications from UPSC, SSC, RRB, IBPS, SBI, State PSCs, Defence,
                Police, PSUs, and Teaching boards—organized with clear deadlines, eligibility
                criteria, and official portal links.
              </p>

              <form
                onSubmit={handleHeroSearch}
                className="mt-6 flex flex-col gap-2 rounded border border-line-strong bg-canvas p-1.5 sm:flex-row"
                role="search"
                aria-label="Search government recruitments"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-job-search"
                    name="q"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Job title, department, or state..."
                    className="w-full rounded-sm border border-transparent bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="shrink-0 rounded-sm bg-navy px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark"
                >
                  Search Jobs
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-ink-secondary">Quick Browse:</span>
                {QUICK_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/jobs?category=${cat.slug}`}
                    className="rounded-sm border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink-subtle transition-colors hover:border-navy hover:bg-navy-tint hover:text-navy"
                  >
                    {cat.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Restrained editorial summary ledger */}
            <aside className="min-w-0 rounded border border-line bg-canvas p-5 lg:col-span-4">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-navy">
                Portal Snapshot (IST)
              </h2>
              <dl className="mt-4 divide-y divide-line">
                <div className="flex items-baseline justify-between py-2.5">
                  <dt className="text-sm text-ink-subtle">Active Notifications</dt>
                  <dd className="text-xl font-bold tabular-nums text-navy">
                    {data ? formatNumberIN(data.stats.activeJobs) : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between py-2.5">
                  <dt className="text-sm text-ink-subtle">Upcoming Drives</dt>
                  <dd className="text-xl font-bold tabular-nums text-navy">
                    {data ? formatNumberIN(data.stats.upcomingJobs) : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between py-2.5">
                  <dt className="text-sm text-ink-subtle">Notified Vacancies</dt>
                  <dd className="text-xl font-bold tabular-nums text-navy">
                    {data ? formatNumberIN(data.stats.totalOpenVacancies) : '—'}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 border-t border-line pt-3">
                <Link
                  to="/exam-calendar"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:text-saffron-dark"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  View Monthly Exam Calendar
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
        {/* Transparent dev/sample or DB setup notice */}
        {data?.hasSampleData ? (
          <div className="mb-8 flex items-start gap-3 rounded border border-[#EED3AC] bg-saffron-tint px-4 py-3 text-sm text-[#6E450A]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong>Development Mode Notice:</strong> Records tagged <strong>Dev Sample</strong>{' '}
              are illustrative placeholder entries stored in your local database—not live government
              recruitment announcements. Production builds enforce verified official sources only.
            </p>
          </div>
        ) : null}

        {errorState ? (
          <div className="mb-10">
            <EmptyState
              variant={isDbSetupError ? 'database' : 'error'}
              title={
                isDbSetupError
                  ? 'PostgreSQL Database Not Connected Yet'
                  : 'Unable to Load Live Portal Data'
              }
              description={
                isDbSetupError
                  ? 'The Express backend is running properly, but PostgreSQL has not been connected or migrated yet. Set DATABASE_URL in server/.env, run `npm run db:migrate`, and optionally `npm run db:seed` for labelled development sample records.'
                  : errorState.message
              }
              action={
                <button
                  type="button"
                  onClick={() => void loadHome()}
                  className="rounded border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                >
                  Retry Connection
                </button>
              }
            />
          </div>
        ) : null}

        {/* Main 2-column editorial layout: Jobs + Deadlines vs Announcements/Admit Cards/Results */}
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="min-w-0 space-y-10 lg:col-span-8">
            {/* 2. Latest Government Jobs */}
            <section aria-labelledby="latest-jobs-heading">
              <SectionHeading
                eyebrow="Recently Published"
                title="Latest Government Jobs"
                subtitle="Central, state, banking, railway, defence and PSU recruitment notifications."
                action={
                  <Link
                    to="/jobs"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-saffron-dark"
                  >
                    Browse All Jobs
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />

              <div className="mt-5 space-y-3.5">
                {loading ? (
                  Array.from({ length: 3 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-36 animate-pulse rounded border border-line bg-surface p-5"
                    />
                  ))
                ) : data && data.latestJobs.length > 0 ? (
                  data.latestJobs.map((job) => <JobCard key={job.id} job={job} />)
                ) : !errorState ? (
                  <EmptyState
                    title="No published job notifications yet"
                    description="New verified recruitment announcements will appear here once published from the Admin Dashboard."
                  />
                ) : null}
              </div>
            </section>

            {/* 3. Application Deadline Tracker */}
            <section aria-labelledby="deadline-tracker-heading">
              <SectionHeading
                eyebrow="Closing Windows"
                title="Application Deadline Tracker"
                subtitle="Applications grouped by days remaining in Indian Standard Time (IST)."
              />
              <div className="mt-5">
                {loading ? (
                  <div className="h-44 animate-pulse rounded border border-line bg-surface" />
                ) : (
                  <DeadlineTracker
                    deadlines={
                      data?.deadlines ?? {
                        dueWithin3Days: [],
                        dueWithin7Days: [],
                        dueWithin15Days: [],
                        expired: [],
                      }
                    }
                  />
                )}
              </div>
            </section>

            {/* Unobtrusive reserved monetization placement */}
            <AdSlot slotId="home-mid-feed" />

            {/* 6. Popular Categories */}
            <section aria-labelledby="popular-categories-heading">
              <SectionHeading
                eyebrow="Browse by Sector"
                title="Popular Categories"
                subtitle="Jump straight to recruitment boards aligned with your examination track."
                action={
                  <Link
                    to="/categories"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-saffron-dark"
                  >
                    All Categories
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {popularCategories.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.slug] ?? FileText;
                  return (
                    <Link
                      key={cat.slug}
                      to={`/jobs?category=${cat.slug}`}
                      className="group flex items-start gap-3 rounded border border-line bg-surface p-4 shadow-subtle transition-colors hover:border-navy"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-line bg-canvas text-navy transition-colors group-hover:bg-navy group-hover:text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink group-hover:text-navy">
                            {cat.name}
                          </h3>
                          {data && cat.activeJobsCount > 0 ? (
                            <span className="text-[11px] font-semibold tabular-nums text-saffron-dark">
                              ({cat.activeJobsCount})
                            </span>
                          ) : null}
                        </div>
                        {cat.description ? (
                          <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">
                            {cat.description}
                          </p>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Editorial Rail */}
          <aside className="min-w-0 space-y-8 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
            {/* 8. Important Announcements */}
            <section className="rounded border border-line bg-surface shadow-subtle">
              <div className="flex items-center justify-between border-b border-line bg-navy px-4 py-3 text-white">
                <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em]">
                  Important Announcements
                </h2>
                <span className="h-2 w-2 rounded-full bg-saffron" aria-hidden="true" />
              </div>
              <div className="divide-y divide-line">
                {loading ? (
                  <div className="h-28 animate-pulse bg-canvas/60" />
                ) : data && data.announcements.length > 0 ? (
                  data.announcements.map((ann) => (
                    <article key={ann.id} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ann.priority === 'urgent' ? (
                          <Badge className="border-[#E8C5C5] bg-status-urgent-bg text-status-urgent">
                            Urgent
                          </Badge>
                        ) : ann.priority === 'important' ? (
                          <Badge className="border-[#EED3AC] bg-status-soon-bg text-status-soon">
                            Important
                          </Badge>
                        ) : null}
                        {ann.organizationShort ? (
                          <span className="text-[11px] font-semibold text-navy">
                            {ann.organizationShort}
                          </span>
                        ) : null}
                        {ann.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold leading-snug text-ink">
                        {ann.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                        {ann.summary}
                      </p>
                      {ann.publishedAtFormatted ? (
                        <p className="mt-1.5 text-[11px] tabular-nums text-ink-secondary">
                          {ann.publishedAtFormatted}
                        </p>
                      ) : null}
                    </article>
                  ))
                ) : (
                  <p className="px-4 py-6 text-xs text-ink-secondary">
                    No active announcements to display.
                  </p>
                )}
              </div>
            </section>

            {/* 4. Latest Admit Cards */}
            <section className="rounded border border-line bg-surface shadow-subtle">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-navy" aria-hidden="true" />
                  <h2 className="font-editorial text-lg font-bold text-navy">Latest Admit Cards</h2>
                </div>
                <Link to="/admit-cards" className="text-xs font-semibold text-navy hover:underline">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-line">
                {loading ? (
                  <div className="h-28 animate-pulse bg-canvas/60" />
                ) : data && data.latestAdmitCards.length > 0 ? (
                  data.latestAdmitCards.map((ac) => (
                    <div key={ac.id} className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold uppercase text-navy">
                          {ac.organizationShort}
                        </span>
                        {ac.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-ink">{ac.examName}</p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                        <span className="tabular-nums">
                          Released: {ac.releaseDateFormatted ?? 'TBA'}
                        </span>
                        {ac.downloadUrl ? (
                          <a
                            href={ac.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-navy hover:text-saffron-dark"
                          >
                            {ac.isSampleData ? 'Sample Link' : 'Official Link'}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-4 py-6 text-xs text-ink-secondary">
                    No admit cards published yet.
                  </p>
                )}
              </div>
            </section>

            {/* 5. Latest Results */}
            <section className="rounded border border-line bg-surface shadow-subtle">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-navy" aria-hidden="true" />
                  <h2 className="font-editorial text-lg font-bold text-navy">Latest Results</h2>
                </div>
                <Link to="/results" className="text-xs font-semibold text-navy hover:underline">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-line">
                {loading ? (
                  <div className="h-28 animate-pulse bg-canvas/60" />
                ) : data && data.latestResults.length > 0 ? (
                  data.latestResults.map((res) => (
                    <div key={res.id} className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold uppercase text-navy">
                          {res.organizationShort}
                        </span>
                        <Badge className="border-line bg-canvas text-ink-subtle">
                          {RESULT_STATUS_LABELS[res.resultStatus] ?? res.resultStatus}
                        </Badge>
                        {res.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-ink">{res.examName}</p>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-secondary">
                        <span className="tabular-nums">
                          Announced: {res.resultDateFormatted ?? 'TBA'}
                        </span>
                        {res.resultUrl ? (
                          <a
                            href={res.resultUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-navy hover:text-saffron-dark"
                          >
                            {res.isSampleData ? 'Sample Link' : 'Official Result'}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-4 py-6 text-xs text-ink-secondary">
                    No results announced yet.
                  </p>
                )}
              </div>
            </section>
          </aside>
        </div>

        {/* 7. Upcoming Examinations Schedule Table */}
        <section className="mt-12" aria-labelledby="upcoming-exams-heading">
          <SectionHeading
            eyebrow="Schedule Overview"
            title="Upcoming Examinations"
            subtitle="Key examination and registration milestones sourced from official calendars."
            action={
              <Link
                to="/exam-calendar"
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-saffron-dark"
              >
                Open Full Calendar
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-5 overflow-hidden rounded border border-line bg-surface shadow-subtle">
            {/* Mobile stacked card view — shows Date & Status without horizontal scrolling */}
            <div className="divide-y divide-line sm:hidden">
              {loading ? (
                <div className="px-4 py-6 text-center text-xs text-ink-secondary">
                  Loading examination schedule...
                </div>
              ) : data && data.upcomingExams.length > 0 ? (
                data.upcomingExams.map((ev) => (
                  <article key={ev.id} className="space-y-1.5 px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-navy">
                        {ev.organizationShort ?? ev.organizationName ?? '—'}
                      </span>
                      <Badge className="border-[#C5D3E6] bg-status-upcoming-bg text-status-upcoming">
                        {ev.applicationStatus ?? ev.eventType.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-ink">
                      <span className="mr-2">{ev.title}</span>
                      {ev.isSampleData ? <SampleDataTag /> : null}
                    </p>
                    <p className="text-xs font-medium tabular-nums text-ink-secondary">
                      Date (IST): <strong className="text-ink">{ev.eventDateFormatted ?? ev.eventDate}</strong>
                    </p>
                  </article>
                ))
              ) : (
                <div className="px-4 py-8 text-center text-sm text-ink-secondary">
                  No upcoming examination events are currently scheduled.
                </div>
              )}
            </div>

            {/* Tablet / Desktop structured table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead className="border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Examination / Event</th>
                    <th className="px-4 py-3">Organization</th>
                    <th className="px-4 py-3">Date (IST)</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-secondary">
                        Loading examination schedule...
                      </td>
                    </tr>
                  ) : data && data.upcomingExams.length > 0 ? (
                    data.upcomingExams.map((ev) => (
                      <tr key={ev.id} className="hover:bg-canvas/50">
                        <td className="px-4 py-3 font-medium text-ink">
                          <span className="mr-2">{ev.title}</span>
                          {ev.isSampleData ? <SampleDataTag /> : null}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-navy">
                          {ev.organizationShort ?? ev.organizationName ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium tabular-nums text-ink-subtle">
                          {ev.eventDateFormatted ?? ev.eventDate}
                        </td>
                        <td className="px-4 py-3">
                          <Badge className="border-[#C5D3E6] bg-status-upcoming-bg text-status-upcoming">
                            {ev.applicationStatus ?? ev.eventType.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-sm text-ink-secondary">
                        No upcoming examination events are currently scheduled.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
