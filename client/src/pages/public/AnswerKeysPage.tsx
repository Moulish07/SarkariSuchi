import { ArrowLeft, Clock, ExternalLink, KeyRound, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ApiClientError,
  fetchAnswerKeys,
  fetchTaxonomyCategories,
  fetchTaxonomyOrganizations,
} from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { formatDaysRemaining, isSafeHttpUrl } from '@/lib/format';
import type { AnswerKeyItem, PaginationMeta, TaxonomyCategory, TaxonomyOrganization } from '@/types';

export function AnswerKeysPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const organization = searchParams.get('organization') ?? '';
  const category = searchParams.get('category') ?? '';
  const status = searchParams.get('status') ?? 'all';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [draftQuery, setDraftQuery] = useState(q);
  const [items, setItems] = useState<AnswerKeyItem[]>([]);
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

    fetchAnswerKeys({ q: q || undefined, organization: organization || undefined, category: category || undefined, status, page, limit: 12 })
      .then((res) => {
        if (!cancelled) {
          setItems(res.data);
          setPagination(res.pagination);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to load answer keys.');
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
        title="Official Answer Keys & Objection Windows | SarkariSuchi"
        description="Download provisional and final government examination answer keys and track objection submission deadlines."
        canonicalPath="/answer-keys"
      />

      <div className="border-b border-line pb-5">
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="mt-2 flex items-center gap-2.5">
          <KeyRound className="h-6 w-6 text-navy" aria-hidden="true" />
          <h1 className="font-editorial text-3xl font-bold text-navy">Answer Keys</h1>
        </div>
        <p className="mt-1 text-sm text-ink-secondary">
          Provisional and final answer keys with objection deadline tracking (IST).
        </p>
      </div>

      {/* Filters */}
      <div className="mt-6 grid grid-cols-1 gap-3 rounded border border-line bg-surface p-4 shadow-subtle md:grid-cols-12">
        <form onSubmit={handleSearch} className="flex min-w-0 gap-2 md:col-span-5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              id="answer-keys-search"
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
          id="answer-keys-organization"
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
          id="answer-keys-category"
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
          id="answer-keys-status"
          name="status"
          aria-label="Filter by key status"
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          className="w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs md:col-span-2"
        >
          <option value="all">All Types</option>
          <option value="provisional">Provisional</option>
          <option value="final">Final</option>
        </select>
      </div>

      {/* Listing */}
      <div className="mt-6">
        {error ? (
          <EmptyState variant="database" title="Unable to Load Answer Keys" description={error} />
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded border border-line bg-surface" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No answer keys found"
            description="No provisional or final answer keys match your current filters."
          />
        ) : (
          <div className="overflow-hidden rounded border border-line bg-surface shadow-subtle">
            <div className="divide-y divide-line">
              {items.map((item) => {
                const objectionOpen =
                  item.objectionDaysRemaining !== null && item.objectionDaysRemaining >= 0;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-navy">
                          {item.organization.shortName}
                        </span>
                        <Badge
                          className={
                            item.status === 'final'
                              ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                              : 'border-[#EED3AC] bg-status-soon-bg text-status-soon'
                          }
                        >
                          {item.status === 'final' ? 'Final Key' : 'Provisional Key'}
                        </Badge>
                        {item.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <h2 className="mt-1 font-sans text-base font-semibold text-ink">
                        {item.examName}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-ink-secondary">
                        <span>
                          Published:{' '}
                          <strong className="text-ink">{item.publicationDateFormatted ?? 'TBA'}</strong>
                        </span>
                        {item.objectionDeadlineFormatted ? (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              objectionOpen ? 'text-status-urgent' : 'text-ink-secondary'
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Objection Deadline:{' '}
                            <strong>{item.objectionDeadlineFormatted}</strong>
                            {item.objectionDaysRemaining !== null
                              ? ` (${formatDaysRemaining(item.objectionDaysRemaining)})`
                              : ''}
                          </span>
                        ) : (
                          <span>Objection window: Not applicable / closed</span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isSafeHttpUrl(item.answerKeyUrl) ? (
                        <a
                          href={item.answerKeyUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
                        >
                          {item.isSampleData ? 'Sample Link' : 'Open Answer Key'}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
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
