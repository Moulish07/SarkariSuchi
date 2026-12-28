import { ArrowRight, Bookmark, Calendar, GraduationCap, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import { deadlineBadgeTone, formatDaysRemaining, formatVacancies } from '@/lib/format';
import type { JobSummary } from '@/types';

interface JobCardProps {
  job: JobSummary;
}

export function JobCard({ job }: JobCardProps) {
  const { savedJobIds, toggleSavedJob } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const isSaved = savedJobIds.has(job.id);
  const tone = deadlineBadgeTone(job.deadlineBucket);
  const isExpired = job.status === 'closed' || job.deadlineBucket === 'expired';

  async function handleBookmark() {
    setSaving(true);
    try {
      const outcome = await toggleSavedJob(job.id);
      if (outcome === 'auth_required') {
        navigate(`/login?next=${encodeURIComponent(`/jobs/${job.slug}`)}`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <article
      className={`rounded border bg-surface p-4 shadow-subtle transition-colors sm:p-5 ${
        isExpired
          ? 'border-line bg-canvas/70'
          : 'border-line hover:border-line-strong'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-navy">
              {job.organization.shortName}
            </span>
            <span className="text-line-strong" aria-hidden="true">
              •
            </span>
            <span className="text-xs text-ink-secondary">{job.category.name}</span>
            {job.isSampleData ? <SampleDataTag /> : null}
          </div>

          <h3 className="mt-1.5 text-base font-semibold leading-snug text-ink sm:text-[17px]">
            <Link
              to={`/jobs/${job.slug}`}
              className="transition-colors hover:text-navy hover:underline decoration-saffron underline-offset-4"
            >
              {job.title}
            </Link>
          </h3>

          <p className="mt-1 text-xs text-ink-secondary">{job.organization.name}</p>
        </div>

        <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
          <Badge className={tone.className}>{tone.label}</Badge>
          {job.daysRemaining !== null ? (
            <span
              className={`text-[11px] font-medium tabular-nums ${
                job.deadlineBucket === 'due_3'
                  ? 'text-status-urgent'
                  : job.deadlineBucket === 'due_7'
                    ? 'text-status-soon'
                    : 'text-ink-secondary'
              }`}
            >
              {formatDaysRemaining(job.daysRemaining)}
            </span>
          ) : null}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-line pt-3.5 text-xs sm:grid-cols-4">
        <div className="min-w-0">
          <dt className="flex items-center gap-1 text-ink-secondary">
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Vacancies
          </dt>
          <dd className="mt-0.5 truncate font-semibold tabular-nums text-ink">
            {formatVacancies(job.totalVacancies, job.vacancyLabel)}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="flex items-center gap-1 text-ink-secondary">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Last Date (IST)
          </dt>
          <dd className="mt-0.5 truncate font-semibold tabular-nums text-ink">
            {job.applicationEndDateFormatted ?? 'To be notified'}
          </dd>
        </div>

        <div className="col-span-2 min-w-0 sm:col-span-1">
          <dt className="flex items-center gap-1 text-ink-secondary">
            <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Qualification
          </dt>
          <dd className="mt-0.5 line-clamp-1 font-medium text-ink" title={job.qualificationSummary}>
            {job.qualificationSummary}
          </dd>
        </div>

        <div className="col-span-2 min-w-0 sm:col-span-1">
          <dt className="flex items-center gap-1 text-ink-secondary">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Location
          </dt>
          <dd className="mt-0.5 truncate font-medium text-ink">{job.state}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
        <span className="text-[11px] tabular-nums text-ink-secondary">
          {job.publicationDateFormatted
            ? `Notified: ${job.publicationDateFormatted}`
            : 'Notification date on official notice'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleBookmark()}
            aria-pressed={isSaved}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
              isSaved
                ? 'border-saffron bg-saffron-tint text-[#7A4D08]'
                : 'border-line bg-canvas text-ink-subtle hover:border-navy hover:text-navy'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
            {isSaved ? 'Saved' : 'Save'}
          </button>
          <Link
            to={`/jobs/${job.slug}`}
            className="inline-flex items-center gap-1 rounded border border-navy bg-surface px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
