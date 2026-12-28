import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  IndianRupee,
  ListChecks,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiClientError, fetchJobDetail } from '@/api/client';
import { JobCard } from '@/components/jobs/JobCard';
import { AdSlot } from '@/components/layout/AdSlot';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/context/AuthContext';
import {
  deadlineBadgeTone,
  formatDaysRemaining,
  formatVacancies,
  isSafeHttpUrl,
} from '@/lib/format';
import type { JobDetail } from '@/types';

function DetailSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof FileText;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded border border-line bg-surface p-5 shadow-subtle sm:p-6">
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <Icon className="h-4 w-4 shrink-0 text-navy" aria-hidden="true" />
        <h2 className="font-editorial text-xl font-bold text-navy">{title}</h2>
      </div>
      <div className="mt-4 text-sm leading-relaxed text-ink">{children}</div>
    </section>
  );
}

export function JobDetailsPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { savedJobIds, toggleSavedJob } = useAuth();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setBookmarkFeedback(null);

    fetchJobDetail(slug)
      .then((payload) => {
        if (!cancelled) setJob(payload);
      })
      .catch((err) => {
        if (!cancelled) {
          if (err instanceof ApiClientError) {
            setError({ code: err.code, message: err.message });
          } else {
            setError({ code: 'NETWORK_ERROR', message: 'Unable to load recruitment notification.' });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const jsonLd = useMemo(() => {
    if (!job || job.isSampleData) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: job.title,
      description: job.qualificationSummary,
      datePosted: job.advertisementDate ?? job.publicationDate ?? undefined,
      validThrough: job.applicationEndDate ?? undefined,
      employmentType: job.employmentType,
      hiringOrganization: {
        '@type': 'Organization',
        name: job.organization.name,
        sameAs: job.organization.officialWebsite ?? undefined,
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressRegion: job.state,
          addressCountry: 'IN',
        },
      },
    };
  }, [job]);

  if (loading) {
    return (
      <div className="mx-auto max-w-editorial px-4 py-10 sm:px-6">
        <div className="h-10 w-40 animate-pulse rounded bg-line/60" />
        <div className="mt-4 h-44 animate-pulse rounded border border-line bg-surface" />
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded border border-line bg-surface lg:col-span-8" />
          <div className="h-64 animate-pulse rounded border border-line bg-surface lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="mx-auto max-w-editorial px-4 py-12 sm:px-6">
        <DocumentHead title="Notification Not Found — SarkariSuchi" canonicalPath={`/jobs/${slug}`} />
        <EmptyState
          variant={error?.code === 'JOB_NOT_FOUND' ? 'default' : 'error'}
          title={error?.code === 'JOB_NOT_FOUND' ? 'Notification Not Found' : 'Unable to Load Details'}
          description={error?.message ?? 'This recruitment notification may have been removed or unpublished.'}
          action={
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Browse All Jobs
            </Link>
          }
        />
      </div>
    );
  }

  const tone = deadlineBadgeTone(job.deadlineBucket);
  const isExpired = job.status === 'closed' || job.deadlineBucket === 'expired';
  const hasSafeApplyUrl = isSafeHttpUrl(job.officialApplicationUrl);
  const hasSafePdfUrl = isSafeHttpUrl(job.officialNotificationUrl);
  const hasSafeSourceUrl = isSafeHttpUrl(job.sourceUrl);
  const hasSafeOrgUrl = isSafeHttpUrl(job.organization.officialWebsite);

  const isSaved = job ? savedJobIds.has(job.id) : false;

  async function handleSaveJob() {
    if (!job) return;
    setSavingBookmark(true);
    setBookmarkFeedback(null);
    try {
      const outcome = await toggleSavedJob(job.id);
      if (outcome === 'auth_required') {
        navigate(`/login?next=${encodeURIComponent(`/jobs/${job.slug}`)}`);
      } else {
        setBookmarkFeedback(
          outcome === 'saved'
            ? 'Saved to your dashboard. You can enable deadline reminders there.'
            : 'Removed from your saved jobs.'
        );
      }
    } catch {
      setBookmarkFeedback('Unable to update bookmark. Please try again.');
    } finally {
      setSavingBookmark(false);
    }
  }

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead
        title={`${job.title} — ${job.organization.shortName} | SarkariSuchi`}
        description={`${job.organization.name}: ${job.title}. Vacancies: ${formatVacancies(job.totalVacancies, job.vacancyLabel)}. Qualification: ${job.qualificationSummary}`}
        canonicalPath={`/jobs/${job.slug}`}
        ogType="article"
        jsonLd={jsonLd}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
        <Link to="/" className="hover:text-navy">Home</Link>
        <span>/</span>
        <Link to="/jobs" className="hover:text-navy">Latest Jobs</Link>
        <span>/</span>
        <Link to={`/jobs?category=${job.category.slug}`} className="hover:text-navy">
          {job.category.name}
        </Link>
        <span>/</span>
        <span className="truncate text-ink">{job.organization.shortName}</span>
      </nav>

      {/* Sample Mode Warning */}
      {job.isSampleData ? (
        <div className="mb-5 flex items-start gap-3 rounded border border-[#EED3AC] bg-saffron-tint px-4 py-3 text-sm text-[#6E450A]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Development Sample Record:</strong> This entry uses illustrative placeholder data
            and non-live <code>example.org</code> URLs. Do not treat it as an active government
            recruitment notification.
          </p>
        </div>
      ) : null}

      {/* Top Editorial Summary Header */}
      <header className="min-w-0 overflow-hidden rounded border border-line bg-surface p-5 shadow-subtle sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={tone.className}>{tone.label}</Badge>
          <span className="rounded-sm border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-subtle">
            {job.category.name}
          </span>
          <span className="rounded-sm border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-subtle">
            {job.employmentType}
          </span>
          <span className="rounded-sm border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-subtle">
            {job.state}
          </span>
          {job.isSampleData ? <SampleDataTag /> : null}
        </div>

        <h1 className="font-editorial mt-3 text-2xl font-bold leading-snug text-navy sm:text-3xl">
          {job.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-subtle">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <Building2 className="h-4 w-4 text-navy" aria-hidden="true" />
            {job.organization.name} ({job.organization.shortName})
          </span>
          {job.notificationNumber ? (
            <span className="tabular-nums text-xs text-ink-secondary">
              Advt / Notification No.: <strong className="text-ink">{job.notificationNumber}</strong>
            </span>
          ) : null}
          {job.advertisementDateFormatted ? (
            <span className="tabular-nums text-xs text-ink-secondary">
              Advt Date: <strong className="text-ink">{job.advertisementDateFormatted}</strong>
            </span>
          ) : null}
        </div>

        {/* Key Metric Strip */}
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
              Total Vacancies
            </dt>
            <dd className="mt-1 text-lg font-bold tabular-nums text-navy">
              {formatVacancies(job.totalVacancies, job.vacancyLabel)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
              Application Starts
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-ink">
              {job.applicationStartDateFormatted ?? 'To be notified'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
              Last Date (IST)
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-ink">
              {job.applicationEndDateFormatted ?? 'To be notified'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
              Deadline Status
            </dt>
            <dd
              className={`mt-1 text-sm font-semibold tabular-nums ${
                job.deadlineBucket === 'due_3'
                  ? 'text-status-urgent'
                  : job.deadlineBucket === 'due_7'
                    ? 'text-status-soon'
                    : isExpired
                      ? 'text-status-closed'
                      : 'text-status-active'
              }`}
            >
              {formatDaysRemaining(job.daysRemaining)}
            </dd>
          </div>
        </dl>

        {/* Primary Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          {hasSafeApplyUrl ? (
            <a
              href={job.officialApplicationUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold transition-colors ${
                isExpired
                  ? 'border border-line-strong bg-status-closed-bg text-status-closed'
                  : 'bg-navy text-white hover:bg-navy-dark'
              }`}
            >
              {isExpired
                ? 'Application Window Closed'
                : job.isSampleData
                  ? 'Apply Online (Sample URL)'
                  : 'Apply Online'}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : null}

          {hasSafePdfUrl ? (
            <a
              href={job.officialNotificationUrl!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded border border-navy bg-surface px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy-tint"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {job.isSampleData ? 'Notification PDF (Sample)' : 'Official Notification PDF'}
            </a>
          ) : null}

          <button
            type="button"
            disabled={savingBookmark}
            onClick={() => void handleSaveJob()}
            aria-pressed={isSaved}
            className={`inline-flex items-center gap-2 rounded border px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
              isSaved
                ? 'border-saffron bg-saffron-tint text-[#7A4D08]'
                : 'border-line-strong bg-canvas text-ink hover:border-navy hover:text-navy'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
            {isSaved ? 'Saved' : 'Save Job'}
          </button>
        </div>

        {bookmarkFeedback ? (
          <p className="mt-3 rounded border border-line bg-canvas px-3 py-2 text-xs text-ink-subtle">
            {bookmarkFeedback}{' '}
            {isSaved ? (
              <Link to="/dashboard" className="font-semibold text-navy underline">
                Open Dashboard
              </Link>
            ) : null}
          </p>
        ) : null}
      </header>

      {/* Main Content + Verification Sidebar */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          {/* Important Dates Table */}
          <DetailSection title="Important Dates (IST)" icon={Calendar}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                    <th className="px-3 py-2.5">Event / Milestone</th>
                    <th className="px-3 py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {job.advertisementDateFormatted ? (
                    <tr>
                      <td className="px-3 py-2.5 text-ink-subtle">Advertisement Date</td>
                      <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                        {job.advertisementDateFormatted}
                      </td>
                    </tr>
                  ) : null}
                  {job.importantDates.length > 0 ? (
                    job.importantDates.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2.5 text-ink-subtle">{item.label}</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {item.dateDisplay}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <>
                      <tr>
                        <td className="px-3 py-2.5 text-ink-subtle">Application Opening Date</td>
                        <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                          {job.applicationStartDateFormatted ?? 'To be notified'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2.5 text-ink-subtle">Application Closing Date</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {job.applicationEndDateFormatted ?? 'To be notified'}
                        </td>
                      </tr>
                    </>
                  )}
                  {job.examDateText ? (
                    <tr>
                      <td className="px-3 py-2.5 text-ink-subtle">Examination Schedule</td>
                      <td className="px-3 py-2.5 text-right font-medium tabular-nums">
                        {job.examDateText}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </DetailSection>

          {/* Educational Qualification & Eligibility */}
          <DetailSection title="Educational Qualification" icon={GraduationCap}>
            <p className="whitespace-pre-line">{job.qualificationSummary}</p>
            {job.qualifications.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {job.qualifications.map((q) => (
                  <Link
                    key={q.slug}
                    to={`/jobs?qualification=${q.slug}`}
                    className="rounded-sm border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-navy hover:border-navy"
                  >
                    {q.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </DetailSection>

          {/* Age Limit & Category Relaxation */}
          <DetailSection title="Age Limit & Category-wise Relaxation" icon={Clock}>
            <div className="space-y-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  Prescribed Age Limit
                </h3>
                <p className="mt-1 font-medium text-ink">
                  {job.ageLimitSummary ??
                    (job.ageMin !== null || job.ageMax !== null
                      ? `${job.ageMin ?? '—'} to ${job.ageMax ?? '—'} years`
                      : 'Refer to the official recruitment notification.')}
                </p>
              </div>
              <div className="border-t border-line pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  Category-wise Relaxation
                </h3>
                <p className="mt-1 whitespace-pre-line text-ink-subtle">
                  {job.ageRelaxationDetails ??
                    'Age relaxation for SC, ST, OBC-NCL, EWS, PwBD, and Ex-Servicemen applies as specified in the official notification.'}
                </p>
              </div>
            </div>
          </DetailSection>

          {/* Application Fee & Salary */}
          <DetailSection title="Application Fee & Pay Scale" icon={IndianRupee}>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded border border-line bg-canvas p-3.5">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                  Application Fee
                </dt>
                <dd className="mt-1.5 whitespace-pre-line text-sm text-ink">
                  {job.applicationFeeSummary ?? 'Refer to the official notification.'}
                </dd>
              </div>
              <div className="rounded border border-line bg-canvas p-3.5">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                  Salary / Pay Scale
                </dt>
                <dd className="mt-1.5 whitespace-pre-line text-sm text-ink">
                  {job.salaryPayScale ?? 'As per notified pay matrix / official advertisement.'}
                </dd>
              </div>
            </dl>
          </DetailSection>

          {/* Vacancy Distribution */}
          <DetailSection title="Vacancy Distribution" icon={Users}>
            {job.vacancyDistribution.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-canvas font-semibold uppercase tracking-wide text-ink-secondary">
                      <th className="px-3 py-2.5">Post / Category</th>
                      <th className="px-3 py-2.5">UR</th>
                      <th className="px-3 py-2.5">OBC</th>
                      <th className="px-3 py-2.5">EWS</th>
                      <th className="px-3 py-2.5">SC</th>
                      <th className="px-3 py-2.5">ST</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line tabular-nums">
                    {job.vacancyDistribution.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2.5 font-medium text-ink">
                          {row.post ?? row.category ?? `Row ${idx + 1}`}
                        </td>
                        <td className="px-3 py-2.5">{row.ur ?? '—'}</td>
                        <td className="px-3 py-2.5">{row.obc ?? '—'}</td>
                        <td className="px-3 py-2.5">{row.ews ?? '—'}</td>
                        <td className="px-3 py-2.5">{row.sc ?? '—'}</td>
                        <td className="px-3 py-2.5">{row.st ?? '—'}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-navy">
                          {row.total ?? row.vacancies ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-ink-subtle">
                Total notified vacancies:{' '}
                <strong className="tabular-nums text-ink">
                  {formatVacancies(job.totalVacancies, job.vacancyLabel)}
                </strong>
                . Detailed post-wise / reservation breakdown is published in the official
                notification PDF.
              </p>
            )}
          </DetailSection>

          {/* Selection Process, Application Procedure & Required Documents */}
          <DetailSection title="Selection Process, Application Procedure & Documents" icon={ListChecks}>
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  Selection Process
                </h3>
                <p className="mt-1 whitespace-pre-line text-ink">
                  {job.selectionProcess ?? 'Refer to the official recruitment notification.'}
                </p>
              </div>
              <div className="border-t border-line pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  How to Apply
                </h3>
                <p className="mt-1 whitespace-pre-line text-ink">
                  {job.applicationProcedure ??
                    'Submit applications strictly through the recruiting organization’s official portal before the closing date.'}
                </p>
              </div>
              <div className="border-t border-line pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  Required Documents
                </h3>
                <p className="mt-1 whitespace-pre-line text-ink-subtle">
                  {job.requiredDocuments ??
                    'Recent photograph, signature scan, educational mark sheets, valid photo ID proof, and applicable category / experience certificates.'}
                </p>
              </div>
            </div>
          </DetailSection>
        </div>

        {/* Right Sidebar: Official Links + Source Verification + Disclaimer */}
        <aside className="min-w-0 space-y-5 lg:col-span-4">
          <section className="rounded border border-line bg-surface p-5 shadow-subtle">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-navy">
              Official Links &amp; Source
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {hasSafeApplyUrl ? (
                <li>
                  <a
                    href={job.officialApplicationUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded border border-navy bg-navy px-3.5 py-2.5 font-semibold text-white hover:bg-navy-dark"
                  >
                    <span>{job.isSampleData ? 'Sample Application Portal' : 'Official Apply Portal'}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ) : null}
              {hasSafePdfUrl ? (
                <li>
                  <a
                    href={job.officialNotificationUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded border border-line-strong bg-canvas px-3.5 py-2.5 font-medium text-navy hover:border-navy"
                  >
                    <span>{job.isSampleData ? 'Sample Notification PDF' : 'Notification PDF'}</span>
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ) : null}
              {hasSafeOrgUrl ? (
                <li>
                  <a
                    href={job.organization.officialWebsite!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded border border-line bg-surface px-3.5 py-2.5 font-medium text-ink-subtle hover:border-navy hover:text-navy"
                  >
                    <span>{job.organization.shortName} Website</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ) : null}
            </ul>

            <dl className="mt-5 space-y-2.5 border-t border-line pt-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <dt className="text-ink-secondary">Verification Status</dt>
                <dd className="inline-flex items-center gap-1 font-semibold capitalize text-navy">
                  {job.verificationStatus === 'verified' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-status-active" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-saffron-dark" aria-hidden="true" />
                  )}
                  {job.verificationStatus.replace(/_/g, ' ')}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-ink-secondary">Last Verified (IST)</dt>
                <dd className="font-medium tabular-nums text-ink">
                  {job.lastVerifiedFormatted ?? 'Pending verification'}
                </dd>
              </div>
              <div className="pt-1">
                <dt className="text-ink-secondary">Recorded Source URL</dt>
                <dd className="mt-0.5 break-all">
                  {hasSafeSourceUrl ? (
                    <a
                      href={job.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-navy underline decoration-line-strong hover:decoration-navy"
                    >
                      {job.sourceUrl}
                    </a>
                  ) : (
                    <span className="text-ink-subtle">{job.sourceUrl}</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded border border-[#EED3AC] bg-saffron-tint p-4 text-xs leading-relaxed text-[#6E450A]">
            <p className="font-semibold uppercase tracking-wide">Verification Disclaimer</p>
            <p className="mt-1.5">
              Please verify all dates, age limits, reservation rules, fees, and eligibility
              requirements directly in the official recruitment notification published by{' '}
              <strong>{job.organization.name}</strong> before submitting an application or fee.
            </p>
          </section>

          <AdSlot slotId="job-detail-rail" categorySlug={job.category.slug} state={job.state} />
        </aside>
      </div>

      {/* Related Jobs */}
      {job.relatedJobs.length > 0 ? (
        <section className="mt-12 border-t border-line pt-8">
          <h2 className="font-editorial text-2xl font-bold text-navy">
            Related Recruitment Notifications
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {job.relatedJobs.map((related) => (
              <JobCard key={related.id} job={related} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
