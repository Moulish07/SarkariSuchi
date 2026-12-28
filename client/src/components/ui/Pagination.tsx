import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '@/types';

interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
}

export function Pagination({ pagination, onPageChange }: PaginationProps) {
  const { page, totalPages, total, limit } = pagination;
  if (totalPages <= 1) return null;

  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);

  const pages: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }

  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 sm:flex-row"
    >
      <p className="text-xs tabular-nums text-ink-secondary">
        Showing <strong className="font-semibold text-ink">{startItem}</strong>–
        <strong className="font-semibold text-ink">{endItem}</strong> of{' '}
        <strong className="font-semibold text-ink">{total}</strong> records
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-2.5 text-xs font-medium text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </button>

        {start > 1 ? (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              className="inline-flex h-8 min-w-[32px] items-center justify-center rounded border border-line bg-surface px-2 text-xs font-medium tabular-nums text-ink-subtle hover:border-navy"
            >
              1
            </button>
            {start > 2 ? <span className="px-1 text-xs text-ink-secondary">…</span> : null}
          </>
        ) : null}

        {pages.map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => onPageChange(num)}
            aria-current={num === page ? 'page' : undefined}
            className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded border px-2 text-xs font-semibold tabular-nums transition-colors ${
              num === page
                ? 'border-navy bg-navy text-white'
                : 'border-line bg-surface text-ink-subtle hover:border-navy hover:text-navy'
            }`}
          >
            {num}
          </button>
        ))}

        {end < totalPages ? (
          <>
            {end < totalPages - 1 ? <span className="px-1 text-xs text-ink-secondary">…</span> : null}
            <button
              type="button"
              onClick={() => onPageChange(totalPages)}
              className="inline-flex h-8 min-w-[32px] items-center justify-center rounded border border-line bg-surface px-2 text-xs font-medium tabular-nums text-ink-subtle hover:border-navy"
            >
              {totalPages}
            </button>
          </>
        ) : null}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex h-8 items-center gap-1 rounded border border-line bg-surface px-2.5 text-xs font-medium text-navy transition-colors hover:border-navy disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
