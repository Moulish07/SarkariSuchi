import { Clock } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { formatDaysRemaining } from '@/lib/format';
import type { HomepagePayload, JobSummary } from '@/types';

type TabKey = 'due3' | 'due7' | 'due15' | 'expired';

interface DeadlineTrackerProps {
  deadlines: HomepagePayload['deadlines'];
}

export function DeadlineTracker({ deadlines }: DeadlineTrackerProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('due3');

  const tabs: Array<{
    key: TabKey;
    label: string;
    items: JobSummary[];
    accentClass: string;
    badgeClass: string;
  }> = [
    {
      key: 'due3',
      label: 'Within 3 Days',
      items: deadlines.dueWithin3Days,
      accentClass: 'border-status-urgent text-status-urgent',
      badgeClass: 'bg-status-urgent-bg text-status-urgent border-[#E8C5C5]',
    },
    {
      key: 'due7',
      label: 'Within 7 Days',
      items: deadlines.dueWithin7Days,
      accentClass: 'border-status-soon text-status-soon',
      badgeClass: 'bg-status-soon-bg text-status-soon border-[#EED3AC]',
    },
    {
      key: 'due15',
      label: 'Within 15 Days',
      items: deadlines.dueWithin15Days,
      accentClass: 'border-status-upcoming text-status-upcoming',
      badgeClass: 'bg-status-upcoming-bg text-status-upcoming border-[#C5D3E6]',
    },
    {
      key: 'expired',
      label: 'Expired',
      items: deadlines.expired,
      accentClass: 'border-ink-subtle text-ink-subtle',
      badgeClass: 'bg-status-closed-bg text-status-closed border-line',
    },
  ];

  const currentTab = tabs.find((tab) => tab.key === activeTab) ?? tabs[0];

  return (
    <div className="rounded border border-line bg-surface shadow-subtle">
      <div className="grid grid-cols-2 border-b border-line bg-canvas/60 sm:flex sm:flex-wrap" role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`flex min-w-0 items-center justify-center gap-1.5 border-b-2 px-2.5 py-3 text-xs font-semibold transition-colors sm:justify-start sm:gap-2 sm:px-4 sm:text-[13px] ${
                isActive
                  ? `${tab.accentClass} bg-surface`
                  : 'border-transparent text-ink-secondary hover:text-navy'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-sm border px-1.5 py-0.5 text-[10px] tabular-nums ${
                  isActive ? tab.badgeClass : 'border-line bg-surface text-ink-secondary'
                }`}
              >
                {tab.items.length}
              </span>
            </button>
          );
        })}
      </div>

      <div className="divide-y divide-line">
        {currentTab.items.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-ink-secondary">
            No notifications currently in the <strong>{currentTab.label}</strong> window.
          </div>
        ) : (
          currentTab.items.map((job) => (
            <div
              key={job.id}
              className={`flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                currentTab.key === 'expired' ? 'bg-canvas/40 text-ink-secondary' : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-navy">
                    {job.organization.shortName}
                  </span>
                  {job.isSampleData ? <SampleDataTag /> : null}
                </div>
                <Link
                  to={`/jobs/${job.slug}`}
                  className={`mt-0.5 block truncate text-sm font-medium hover:underline ${
                    currentTab.key === 'expired' ? 'text-ink-subtle line-through decoration-line-strong' : 'text-ink hover:text-navy'
                  }`}
                >
                  {job.title}
                </Link>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:gap-3">
                <span className="flex items-center gap-1 text-xs tabular-nums text-ink-secondary">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {job.applicationEndDateFormatted ?? 'TBA'}
                </span>
                <Badge className={currentTab.badgeClass}>
                  {formatDaysRemaining(job.daysRemaining)}
                </Badge>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
