import {
  ArrowLeft,
  Bookmark,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ApiClientError,
  fetchExamCalendar,
  fetchTaxonomyCategories,
  fetchTaxonomyOrganizations,
  removeExamBookmark,
  saveExamBookmark,
} from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { formatEventRelativeDate, isSafeHttpUrl } from '@/lib/format';
import type {
  CalendarEventItem,
  CalendarPayload,
  TaxonomyCategory,
  TaxonomyOrganization,
} from '@/types';

const EVENT_TYPE_META: Record<string, { label: string; dotClass: string; badgeClass: string }> = {
  exam_date: {
    label: 'Exam Date',
    dotClass: 'bg-navy',
    badgeClass: 'border-[#C5D3E6] bg-navy-tint text-navy',
  },
  application_deadline: {
    label: 'Deadline',
    dotClass: 'bg-status-urgent',
    badgeClass: 'border-[#E8C5C5] bg-status-urgent-bg text-status-urgent',
  },
  application_start: {
    label: 'Opens',
    dotClass: 'bg-status-active',
    badgeClass: 'border-[#C1DFCF] bg-status-active-bg text-status-active',
  },
  admit_card: {
    label: 'Admit Card',
    dotClass: 'bg-saffron-dark',
    badgeClass: 'border-[#EED3AC] bg-saffron-tint text-[#7A4D08]',
  },
  result_date: {
    label: 'Result',
    dotClass: 'bg-[#2C4A7C]',
    badgeClass: 'border-[#C5D3E6] bg-status-upcoming-bg text-status-upcoming',
  },
  answer_key: {
    label: 'Answer Key',
    dotClass: 'bg-status-soon',
    badgeClass: 'border-[#EED3AC] bg-status-soon-bg text-status-soon',
  },
  other: {
    label: 'Other',
    dotClass: 'bg-ink-secondary',
    badgeClass: 'border-line bg-canvas text-ink-subtle',
  },
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getInitialISTYearMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  return {
    year: Number(parts.slice(0, 4)),
    month: Number(parts.slice(5, 7)),
  };
}

export function ExamCalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const defaults = useMemo(() => getInitialISTYearMonth(), []);
  const year = Number(searchParams.get('year')) || defaults.year;
  const month = Number(searchParams.get('month')) || defaults.month;
  const eventType = searchParams.get('eventType') ?? 'all';
  const organization = searchParams.get('organization') ?? '';
  const category = searchParams.get('category') ?? '';

  const [payload, setPayload] = useState<CalendarPayload | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<TaxonomyOrganization[]>([]);
  const [cats, setCats] = useState<TaxonomyCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchTaxonomyOrganizations().catch(() => []),
      fetchTaxonomyCategories().catch(() => []),
    ]).then(([o, c]) => {
      setOrgs(o);
      setCats(c);
    });
  }, []);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchExamCalendar({
        year,
        month,
        eventType,
        organization: organization || undefined,
        category: category || undefined,
      });
      setPayload(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load examination calendar.');
    } finally {
      setLoading(false);
    }
  }, [year, month, eventType, organization, category]);

  useEffect(() => {
    setSelectedDay(null);
    void loadCalendar();
  }, [loadCalendar]);

  function setMonthYear(nextYear: number, nextMonth: number) {
    const next = new URLSearchParams(searchParams);
    next.set('year', String(nextYear));
    next.set('month', String(nextMonth));
    setSearchParams(next);
  }

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (!value || (key === 'eventType' && value === 'all')) next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  }

  function shiftMonth(delta: number) {
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    setMonthYear(date.getUTCFullYear(), date.getUTCMonth() + 1);
  }

  async function handleToggleExamSave(event: CalendarEventItem) {
    if (!user || user.principalType !== 'user') {
      navigate(`/login?next=${encodeURIComponent(`/exam-calendar?year=${year}&month=${month}`)}`);
      return;
    }
    setSavingId(event.id);
    try {
      if (event.isSaved) {
        await removeExamBookmark(event.id);
      } else {
        await saveExamBookmark({ examEventId: event.id, reminderEnabled: true, reminderDaysBefore: 3 });
      }
      await loadCalendar();
    } finally {
      setSavingId(null);
    }
  }

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of payload?.events ?? []) {
      const list = map.get(ev.eventDate) ?? [];
      list.push(ev);
      map.set(ev.eventDate, list);
    }
    return map;
  }, [payload?.events]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        iso: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
      });
    }
    while (cells.length % 7 !== 0) cells.push({ iso: null, day: null });
    return cells;
  }, [year, month]);

  const visibleAgenda = useMemo(() => {
    if (!payload) return [];
    if (selectedDay) return eventsByDate.get(selectedDay) ?? [];
    return payload.events;
  }, [payload, selectedDay, eventsByDate]);

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead
        title={`Exam Calendar — ${MONTH_NAMES[month - 1]} ${year} | SarkariSuchi`}
        description="Monthly Indian government examination calendar tracking application deadlines, admit card releases, exam dates, answer keys, and result dates in IST."
        canonicalPath="/exam-calendar"
      />

      <div className="border-b border-line pb-5">
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="mt-2 flex items-center gap-2.5">
          <CalendarIcon className="h-6 w-6 text-navy" aria-hidden="true" />
          <h1 className="font-editorial text-3xl font-bold text-navy">Examination Calendar</h1>
        </div>
        <p className="mt-1 text-sm text-ink-secondary">
          Monthly schedule of examinations, application openings, closing deadlines, admit cards,
          and results (Indian Standard Time).
        </p>
      </div>

      {/* Controls */}
      <div className="mt-6 flex flex-col gap-3 rounded border border-line bg-surface p-4 shadow-subtle lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-line text-navy hover:border-navy"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-0 flex-1 text-center font-editorial text-lg font-bold text-navy sm:min-w-[165px] sm:flex-none sm:text-xl">
            {MONTH_NAMES[month - 1]} {year}
          </h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-line text-navy hover:border-navy"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setMonthYear(defaults.year, defaults.month)}
            className="shrink-0 rounded border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy sm:ml-1"
          >
            Today
          </button>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            id="calendar-event-type"
            name="eventType"
            aria-label="Filter by event type"
            value={eventType}
            onChange={(e) => updateFilter('eventType', e.target.value)}
            className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs"
          >
            <option value="all">All Event Types</option>
            {Object.entries(EVENT_TYPE_META).map(([key, meta]) => (
              <option key={key} value={key}>{meta.label}</option>
            ))}
          </select>
          <select
            id="calendar-organization"
            name="organization"
            autoComplete="off"
            aria-label="Filter by organization"
            value={organization}
            onChange={(e) => updateFilter('organization', e.target.value)}
            className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs"
          >
            <option value="">All Organizations</option>
            {orgs.map((o) => <option key={o.slug} value={o.slug}>{o.shortName}</option>)}
          </select>
          <select
            id="calendar-category"
            name="category"
            aria-label="Filter by category"
            value={category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs"
          >
            <option value="">All Categories</option>
            {cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-ink-subtle">
        {Object.entries(EVENT_TYPE_META).filter(([k]) => k !== 'other').map(([key, meta]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
            {meta.label}
          </span>
        ))}
      </div>

      {error ? (
        <div className="mt-6">
          <EmptyState variant="database" title="Unable to Load Calendar" description={error} />
        </div>
      ) : (
        <div className="mt-5 grid items-start gap-8 lg:grid-cols-12">
          {/* Monthly Grid (desktop / tablet) */}
          <div className="hidden min-w-0 overflow-hidden rounded border border-line bg-surface shadow-subtle sm:block lg:sticky lg:top-24 lg:col-span-8">
            <div className="grid grid-cols-7 border-b border-line bg-canvas text-center text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2.5">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-line">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={idx} className="min-h-[92px] bg-canvas/40" />;
                }
                const dayEvents = eventsByDate.get(cell.iso) ?? [];
                const isToday = cell.iso === payload?.todayIST;
                const isSelected = cell.iso === selectedDay;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDay(isSelected ? null : cell.iso)}
                    className={`flex min-h-[92px] min-w-0 flex-col items-start overflow-hidden p-2 text-left transition-colors ${
                      isSelected ? 'bg-navy-tint ring-2 ring-inset ring-navy' : 'hover:bg-canvas/70'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-sm text-xs font-semibold tabular-nums ${
                        isToday ? 'bg-navy text-white' : 'text-ink-subtle'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="mt-1.5 w-full space-y-1">
                      {dayEvents.slice(0, 2).map((ev) => {
                        const meta = EVENT_TYPE_META[ev.eventType] ?? EVENT_TYPE_META.other;
                        return (
                          <div
                            key={ev.id}
                            className="flex items-center gap-1 truncate rounded-sm bg-canvas px-1 py-0.5 text-[10px] font-medium text-ink"
                            title={ev.title}
                          >
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`} />
                            <span className="truncate">{ev.organizationShort ?? ev.title}</span>
                          </div>
                        );
                      })}
                      {dayEvents.length > 2 ? (
                        <span className="block pl-1 text-[10px] font-semibold text-navy">
                          +{dayEvents.length - 2} more
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chronological Agenda List (mobile primary + desktop side rail) */}
          <aside className="min-w-0 rounded border border-line bg-surface shadow-subtle lg:col-span-4">
            <div className="flex items-center justify-between border-b border-line bg-navy px-4 py-3 text-white">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.06em]">
                {selectedDay ? `Events on ${selectedDay}` : `${MONTH_NAMES[month - 1]} Agenda`}
              </h2>
              {selectedDay ? (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="text-[11px] font-medium text-saffron hover:underline"
                >
                  Show month
                </button>
              ) : (
                <span className="text-[11px] tabular-nums text-white/80">
                  {visibleAgenda.length} events
                </span>
              )}
            </div>

            <div className="divide-y divide-line">
              {loading ? (
                <div className="p-6 text-center text-xs text-ink-secondary">Loading events...</div>
              ) : visibleAgenda.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-secondary">
                  No scheduled events match this view.
                </div>
              ) : (
                visibleAgenda.map((ev) => {
                  const meta = EVENT_TYPE_META[ev.eventType] ?? EVENT_TYPE_META.other;
                  return (
                    <article key={ev.id} className="p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className={meta.badgeClass}>{meta.label}</Badge>
                        {ev.organizationShort ? (
                          <span className="text-[11px] font-semibold uppercase text-navy">
                            {ev.organizationShort}
                          </span>
                        ) : null}
                        {ev.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold leading-snug text-ink">
                        {ev.jobSlug ? (
                          <Link to={`/jobs/${ev.jobSlug}`} className="hover:text-navy hover:underline">
                            {ev.title}
                          </Link>
                        ) : (
                          ev.title
                        )}
                      </h3>
                      <p className="mt-1 text-xs tabular-nums text-ink-secondary">
                        {ev.eventDateFormatted ?? ev.eventDate}
                        {ev.daysRemaining !== null
                          ? ` · ${formatEventRelativeDate(ev.daysRemaining, ev.eventType)}`
                          : ''}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {ev.bookmarkable ? (
                          <button
                            type="button"
                            disabled={savingId === ev.id}
                            onClick={() => void handleToggleExamSave(ev)}
                            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                              ev.isSaved
                                ? 'border-saffron bg-saffron-tint text-[#7A4D08]'
                                : 'border-line bg-canvas text-ink-subtle hover:border-navy'
                            }`}
                          >
                            <Bookmark className={`h-3 w-3 ${ev.isSaved ? 'fill-current' : ''}`} />
                            {ev.isSaved ? 'Saved' : 'Save Exam'}
                          </button>
                        ) : null}
                        {ev.jobSlug ? (
                          <Link
                            to={`/jobs/${ev.jobSlug}`}
                            className="text-[11px] font-semibold text-navy hover:underline"
                          >
                            View Job
                          </Link>
                        ) : isSafeHttpUrl(ev.officialUrl) ? (
                          <a
                            href={ev.officialUrl!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-navy hover:underline"
                          >
                            Official Link
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
