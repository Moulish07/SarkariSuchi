const IST_TIMEZONE = 'Asia/Kolkata';

const istDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Returns today's calendar date in Indian Standard Time (YYYY-MM-DD).
 */
export function todayIST(): string {
  return istDateFormatter.format(new Date());
}

/**
 * Formats a Date or ISO date string into IST human-readable form (e.g. "27 Dec 2026").
 */
export function formatDateIST(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Computes signed days remaining from IST today to an ISO YYYY-MM-DD target date.
 * Positive => days left, 0 => today, negative => expired.
 */
export function daysUntilIST(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const targetIso = dateStr.slice(0, 10);
  const todayIso = todayIST();
  const targetMs = Date.parse(`${targetIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return null;
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function classifyDeadlineBucket(
  daysRemaining: number | null
): 'expired' | 'due_3' | 'due_7' | 'due_15' | 'open_later' | 'tba' {
  if (daysRemaining === null) return 'tba';
  if (daysRemaining < 0) return 'expired';
  if (daysRemaining <= 3) return 'due_3';
  if (daysRemaining <= 7) return 'due_7';
  if (daysRemaining <= 15) return 'due_15';
  return 'open_later';
}
