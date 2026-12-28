import { ArrowLeft, ExternalLink, Search, Trophy } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ApiClientError,
  fetchResults,
  fetchTaxonomyCategories,
  fetchTaxonomyOrganizations,
} from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { isSafeHttpUrl } from '@/lib/format';
import type { PaginationMeta, ResultItem, TaxonomyCategory, TaxonomyOrganization } from '@/types';

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  declared: {
    label: 'Declared',
    className: 'border-[#C1DFCF] bg-status-active-bg text-status-active',
  },
  final_merit: {
    label: 'Final Merit',
    className: 'border-[#C5D3E6] bg-status-upcoming-bg text-status-upcoming',
  },
  revised: {
    label: 'Revised',
    className: 'border-[#EED3AC] bg-status-soon-bg text-status-soon',
  },
  awaited: {
    label: 'Awaited',
    className: 'border-line bg-status-closed-bg text-status-closed',
  },
};

export function ResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const organization = searchParams.get('organization') ?? '';
  const category = searchParams.get('category') ?? '';
  const status = searchParams.get('status') ?? 'all';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [draftQuery, setDraftQuery] = useState(q);
  const [items, setItems] = useState<ResultItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [orgs, setOrgs] = useState<TaxonomyOrganization[]>([]);
  const [cats, setCats] = useState<TaxonomyCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchTaxonomyOrganizations().catch(() => []),
      fetchTaxonomyCategories().catch(() => []),
    ]).then(([o, c]) => {
      setOrgs(o);
      setCats(c);
    });
  }, []);

  useEffect(() => {
    setDraftQuery(q);
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchResults({ q: q || undefined, organization: organization || undefined, category: category || undefined, status, page, limit: 12 })
      .then((res) => {
        if (!cancelled) {
          setItems(res.data);
          setPagination(res.pagination);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to load results.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, organization, category, status, page]);

  function updateParam(key: string, value: string, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    if (!value || (key === 'status' && value === 'all')) next.delete(key);
    else next.set(key, value);
    if (resetPage) next.delete('page');
    setSearchParams(next);
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    updateParam('q', draftQuery.trim());
  }

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead
        title="Latest Examination Results & Merit Lists | SarkariSuchi"
        description="Browse declared, revised, and final merit list examination results from central and state government recruitment boards."
        canonicalPath="/results"
      />

      <div className="border-b border-line pb-5">
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="mt-2 flex items-center gap-2.5">
          <Trophy className="h-6 w-6 text-navy" aria-hidden="true" />
          <h1 className="font-editorial text-3xl font-bold text-navy">Examination Results</h1>
        </div>
        <p className="mt-1 text-sm text-ink-secondary">
          Declared examination results, revised scorecards, and final merit lists with official
          links.
        </p>
      </div>

      {/* Filters */}
      <div className="mt-6 grid grid-cols-1 gap-3 rounded border border-line bg-surface p-4 shadow-subtle md:grid-cols-12">
        <form onSubmit={handleSearch} className="flex min-w-0 gap-2 md:col-span-5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              id="results-search"
              name="q"
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Search exam name or organization..."
              className="w-full min-w-0 rounded border border-line-strong bg-canvas py-2 pl-9 pr-3 text-xs focus:border-navy focus:bg-surface focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
          >
            Search
          </button>
        </form>

        <select
          id="results-organization"
          name="organization"
          autoComplete="off"
          aria-label="Filter by organization"
          value={organization}
          onChange={(e) => updateParam('organization', e.target.value)}
          className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs md:col-span-3"
        >
          <option value="">All Organizations</option>
          {orgs.map((o) => (
            <option key={o.slug} value={o.slug}>{o.shortName} — {o.name}</option>
          ))}
        </select>

        <select
          id="results-category"
          name="category"
          aria-label="Filter by category"
          value={category}
          onChange={(e) => updateParam('category', e.target.value)}
          className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs md:col-span-2"
        >
          <option value="">All Categories</option>
          {cats.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>

        <select
          id="results-status"
          name="status"
          aria-label="Filter by result status"
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs md:col-span-2"
        >
          <option value="all">All Statuses</option>
          <option value="declared">Declared</option>
          <option value="final_merit">Final Merit</option>
          <option value="revised">Revised</option>
          <option value="awaited">Awaited</option>
        </select>
      </div>

      {/* Table/List */}
      <div className="mt-6">
        {error ? (
          <EmptyState variant="database" title="Unable to Load Results" description={error} />
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded border border-line bg-surface" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No examination results found"
            description="Adjust your search or filters to view other announced results."
          />
        ) : (
          <div className="overflow-hidden rounded border border-line bg-surface shadow-subtle">
            {/* Mobile stacked card view — avoids horizontal scrolling */}
            <div className="divide-y divide-line sm:hidden">
              {items.map((item) => {
                const badge = STATUS_BADGES[item.resultStatus] ?? STATUS_BADGES.awaited;
                return (
                  <article key={item.id} className="space-y-2.5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-navy">
                        {item.organization.shortName}
                      </span>
                      <Badge className={badge.className}>{badge.label}</Badge>
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold leading-snug text-ink">
                        {item.examName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
                        {item.category ? <span>{item.category.name}</span> : null}
                        {item.isSampleData ? <SampleDataTag /> : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                      <span className="text-xs tabular-nums text-ink-secondary">
                        Announced: <strong className="text-ink">{item.resultDateFormatted ?? 'TBA'}</strong>
                      </span>
                      {isSafeHttpUrl(item.resultUrl) ? (
                        <a
                          href={item.resultUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                        >
                          {item.isSampleData ? 'Sample Link' : 'Check Result'}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-xs text-ink-secondary">Pending</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Tablet / Desktop table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead className="border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Examination</th>
                    <th className="px-4 py-3">Organization</th>
                    <th className="px-4 py-3">Announcement Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Official Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => {
                    const badge = STATUS_BADGES[item.resultStatus] ?? STATUS_BADGES.awaited;
                    return (
                      <tr key={item.id} className="hover:bg-canvas/50">
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-ink">{item.examName}</span>
                            {item.isSampleData ? <SampleDataTag /> : null}
                          </div>
                          {item.category ? (
                            <span className="mt-0.5 block text-[11px] text-ink-secondary">
                              {item.category.name}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-navy">
                          {item.organization.shortName}
                        </td>
                        <td className="px-4 py-3.5 text-xs tabular-nums text-ink-subtle">
                          {item.resultDateFormatted ?? 'TBA'}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge className={badge.className}>{badge.label}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {isSafeHttpUrl(item.resultUrl) ? (
                            <a
                              href={item.resultUrl!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                            >
                              {item.isSampleData ? 'Sample Link' : 'Check Result'}
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="text-xs text-ink-secondary">Pending</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {pagination ? (
          <Pagination pagination={pagination} onPageChange={(p) => updateParam('page', String(p), false)} />
        ) : null}
      </div>
    </div>
  );
}
