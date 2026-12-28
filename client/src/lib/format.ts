import type { DeadlineBucket } from '@/types';

export function formatNumberIN(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Not specified';
  return new Intl.NumberFormat('en-IN').format(value);
}

export function formatVacancies(count: number | null, label: string | null): string {
  if (label && label.trim().length > 0) return label;
  if (count !== null && count !== undefined) return formatNumberIN(count);
  return 'To be notified';
}

export function formatDaysRemaining(days: number | null): string {
  if (days === null) return 'Date TBA';
  if (days < 0) return `Closed ${Math.abs(days)}d ago`;
  if (days === 0) return 'Closes today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function formatEventRelativeDate(days: number | null, eventType: string): string {
  if (days === null) return 'Date TBA';
  if (eventType === 'application_deadline') {
    return formatDaysRemaining(days);
  }
  if (eventType === 'application_start') {
    if (days < 0) return `Opened ${Math.abs(days)}d ago`;
    if (days === 0) return 'Opens today';
    if (days === 1) return 'Opens tomorrow';
    return `Opens in ${days}d`;
  }
  if (eventType === 'exam_date') {
    if (days < 0) return `Held ${Math.abs(days)}d ago`;
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return `In ${days}d`;
  }
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days}d`;
}

export function deadlineBadgeTone(bucket: DeadlineBucket): {
  label: string;
  className: string;
} {
  switch (bucket) {
    case 'due_3':
      return {
        label: 'Urgent',
        className: 'bg-status-urgent-bg text-status-urgent border-[#E8C5C5]',
      };
    case 'due_7':
      return {
        label: 'Closing Soon',
        className: 'bg-status-soon-bg text-status-soon border-[#EED3AC]',
      };
    case 'due_15':
      return {
        label: 'Within 15 Days',
        className: 'bg-status-upcoming-bg text-status-upcoming border-[#C5D3E6]',
      };
    case 'expired':
      return {
        label: 'Expired',
        className: 'bg-status-closed-bg text-status-closed border-line',
      };
    case 'open_later':
      return {
        label: 'Open',
        className: 'bg-status-active-bg text-status-active border-[#C1DFCF]',
      };
    default:
      return {
        label: 'TBA',
        className: 'bg-status-closed-bg text-status-closed border-line',
      };
  }
}

export function formatTodayHeaderIST(): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

export const EMPLOYMENT_TYPES = [
  'Permanent',
  'Contractual',
  'Apprenticeship',
  'Fellowship',
  'Deputation',
  'Temporary',
] as const;

/**
 * Prevents javascript:/data: schemes from ever being rendered as outbound hrefs.
 */
export function isSafeHttpUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const POPULAR_CATEGORY_FALLBACK = [
  { slug: 'banking', name: 'Banking', description: 'IBPS, SBI, RBI & public sector banks' },
  { slug: 'railway', name: 'Railway', description: 'RRB, RRC technical & non-technical' },
  { slug: 'ssc', name: 'SSC', description: 'CGL, CHSL, MTS, GD & JE exams' },
  { slug: 'upsc', name: 'UPSC', description: 'Civil Services, NDA, CDS & CAPF' },
  { slug: 'defence', name: 'Defence', description: 'Army, Navy, Air Force & Coast Guard' },
  { slug: 'teaching', name: 'Teaching', description: 'KVS, NVS, CTET, DSSSB & state TET' },
  { slug: 'state-government', name: 'State Government', description: 'State PSCs & subordinate boards' },
  { slug: 'engineering', name: 'Engineering', description: 'PSU GATE hiring & Junior Engineer' },
  { slug: 'police', name: 'Police', description: 'Constable, SI & armed police boards' },
];
