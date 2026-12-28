import {
  ArrowLeft,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ApiClientError,
  fetchJobs,
  fetchTaxonomyCategories,
  fetchTaxonomyOrganizations,
  fetchTaxonomyQualifications,
  fetchTaxonomyStates,
  type JobsQueryParams,
} from '@/api/client';
import { JobCard } from '@/components/jobs/JobCard';
import { AdSlot } from '@/components/layout/AdSlot';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { EMPLOYMENT_TYPES } from '@/lib/format';
import type {
  JobSummary,
  PaginationMeta,
  TaxonomyCategory,
  TaxonomyOrganization,
  TaxonomyQualification,
} from '@/types';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'open', label: 'Applications Open' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'closed', label: 'Closed / Expired' },
] as const;

const DEADLINE_OPTIONS = [
  { value: 'all', label: 'Any Deadline' },
  { value: 'due_3', label: 'Closing within 3 days' },
  { value: 'due_7', label: 'Closing within 7 days' },
  { value: 'due_15', label: 'Closing within 15 days' },
  { value: 'open_only', label: 'Not yet expired' },
  { value: 'expired', label: 'Expired' },
] as const;

const SORT_OPTIONS = [
  { value: 'latest', label: 'Latest Published' },
  { value: 'deadline', label: 'Closing Soonest' },
  { value: 'vacancies', label: 'Most Vacancies' },
] as const;

export function LatestJobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? '';
  const organization = searchParams.get('organization') ?? '';
  const qualification = searchParams.get('qualification') ?? '';
  const state = searchParams.get('state') ?? '';
  const employmentType = searchParams.get('employmentType') ?? '';
  const status = (searchParams.get('status') ?? 'all') as NonNullable<JobsQueryParams['status']>;
  const deadline = (searchParams.get('deadline') ?? 'all') as NonNullable<JobsQueryParams['deadline']>;
  const sort = (searchParams.get('sort') ?? 'latest') as NonNullable<JobsQueryParams['sort']>;
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [draftQuery, setDraftQuery] = useState(q);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<TaxonomyCategory[]>([]);
  const [organizations, setOrganizations] = useState<TaxonomyOrganization[]>([]);
  const [qualifications, setQualifications] = useState<TaxonomyQualification[]>([]);
  const [states, setStates] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([
      fetchTaxonomyCategories().catch(() => []),
      fetchTaxonomyOrganizations().catch(() => []),
      fetchTaxonomyQualifications().catch(() => []),
      fetchTaxonomyStates().catch(() => []),
    ]).then(([cats, orgs, quals, stList]) => {
      setCategories(cats);
      setOrganizations(orgs);
      setQualifications(quals);
      setStates(stList);
    });
  }, []);

  useEffect(() => {
    setDraftQuery(q);
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchJobs({
      q: q || undefined,
      category: category || undefined,
      organization: organization || undefined,
      qualification: qualification || undefined,
      state: state || undefined,
      employmentType: employmentType || undefined,
      status,
      deadline,
      sort,
      page,
      limit: 10,
    })
      .then((res) => {
        if (!cancelled) {
          setJobs(res.data);
          setPagination(res.pagination);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to load job listings.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, category, organization, qualification, state, employmentType, status, deadline, sort, page]);

  function updateParam(key: string, value: string, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    if (!value || (value === 'all' && (key === 'status' || key === 'deadline')) || (value === 'latest' && key === 'sort')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (resetPage) next.delete('page');
    setSearchParams(next);
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    updateParam('q', draftQuery.trim());
  }

  function clearAllFilters() {
    setDraftQuery('');
    setSearchParams(new URLSearchParams());
    setMobileFiltersOpen(false);
  }

  const activeFilters: Array<{ key: string; label: string }> = [];
  if (q) activeFilters.push({ key: 'q', label: `Search: "${q}"` });
  if (category) {
    const match = categories.find((c) => c.slug === category);
    activeFilters.push({ key: 'category', label: `Category: ${match?.name ?? category}` });
  }
  if (organization) {
    const match = organizations.find((o) => o.slug === organization);
    activeFilters.push({ key: 'organization', label: `Org: ${match?.shortName ?? organization}` });
  }
  if (qualification) {
    const match = qualifications.find((ql) => ql.slug === qualification);
    activeFilters.push({ key: 'qualification', label: `Qualification: ${match?.name ?? qualification}` });
  }
  if (state) activeFilters.push({ key: 'state', label: `State: ${state}` });
  if (employmentType) activeFilters.push({ key: 'employmentType', label: `Type: ${employmentType}` });
  if (status !== 'all') {
    const match = STATUS_OPTIONS.find((s) => s.value === status);
    activeFilters.push({ key: 'status', label: `Status: ${match?.label ?? status}` });
  }
  if (deadline !== 'all') {
    const match = DEADLINE_OPTIONS.find((d) => d.value === deadline);
    activeFilters.push({ key: 'deadline', label: `Deadline: ${match?.label ?? deadline}` });
  }

  const filterControls = (
    <div className="space-y-4">
      <div>
        <label htmlFor="filter-org" className="block text-xs font-semibold text-ink">
          Organization
        </label>
        <select
          id="filter-org"
          value={organization}
          onChange={(e) => updateParam('organization', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          <option value="">All Organizations</option>
          {organizations.map((org) => (
            <option key={org.slug} value={org.slug}>
              {org.shortName} — {org.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-category" className="block text-xs font-semibold text-ink">
          Job Category
        </label>
        <select
          id="filter-category"
          value={category}
          onChange={(e) => updateParam('category', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-qual" className="block text-xs font-semibold text-ink">
          Qualification
        </label>
        <select
          id="filter-qual"
          value={qualification}
          onChange={(e) => updateParam('qualification', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          <option value="">All Qualifications</option>
          {qualifications.map((ql) => (
            <option key={ql.slug} value={ql.slug}>
              {ql.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-state" className="block text-xs font-semibold text-ink">
          State / Region
        </label>
        <select
          id="filter-state"
          value={state}
          onChange={(e) => updateParam('state', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          <option value="">All States &amp; All India</option>
          {states.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-type" className="block text-xs font-semibold text-ink">
          Employment Type
        </label>
        <select
          id="filter-type"
          value={employmentType}
          onChange={(e) => updateParam('employmentType', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          <option value="">All Types</option>
          {EMPLOYMENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-status" className="block text-xs font-semibold text-ink">
          Application Status
        </label>
        <select
          id="filter-status"
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-deadline" className="block text-xs font-semibold text-ink">
          Application Deadline
        </label>
        <select
          id="filter-deadline"
          value={deadline}
          onChange={(e) => updateParam('deadline', e.target.value)}
          className="mt-1.5 w-full min-w-0 rounded border border-line-strong bg-surface px-2.5 py-2 text-xs text-ink focus:border-navy focus:outline-none"
        >
          {DEADLINE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {activeFilters.length > 0 ? (
        <button
          type="button"
          onClick={clearAllFilters}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-line bg-canvas px-3 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset All Filters
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead
        title="Latest Government Jobs — Search & Filter | SarkariSuchi"
        description="Search and filter Indian central and state government job notifications by organization, qualification, state, category, employment type, and application deadline."
        canonicalPath="/jobs"
      />

      {/* Page Header */}
      <div className="border-b border-line pb-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-editorial text-3xl font-bold text-navy">
              Latest Government Jobs
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Filter recruitment notifications across UPSC, SSC, RRB, IBPS, SBI, Defence, Teaching,
              State PSCs, Police, and PSUs.
            </p>
          </div>
          {pagination ? (
            <p className="shrink-0 text-xs font-semibold tabular-nums text-navy">
              {pagination.total} notification{pagination.total === 1 ? '' : 's'} found
            </p>
          ) : null}
        </div>
      </div>

      {/* Search + Sort + Mobile filter toggle */}
      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <form onSubmit={handleSearch} className="flex min-w-0 flex-1 gap-2" role="search">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
              aria-hidden="true"
            />
            <input
              id="jobs-search"
              name="q"
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Title, org, or state..."
              className="w-full rounded border border-line-strong bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded bg-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-surface px-3 py-2.5 text-xs font-semibold text-navy lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters
            {activeFilters.length > 0 ? (
              <span className="rounded-sm bg-navy px-1.5 py-0.5 text-[10px] text-white">
                {activeFilters.length}
              </span>
            ) : null}
          </button>

          <label htmlFor="sort-jobs" className="sr-only">
            Sort notifications
          </label>
          <select
            id="sort-jobs"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="min-w-0 flex-1 rounded border border-line-strong bg-surface px-3 py-2.5 text-xs font-medium text-ink focus:border-navy focus:outline-none sm:flex-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Sort: {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active filter pills */}
      {activeFilters.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {activeFilters.map((af) => (
            <button
              key={af.key}
              type="button"
              onClick={() => updateParam(af.key, '')}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#C5D3E6] bg-navy-tint px-2.5 py-1 text-xs font-medium text-navy hover:border-navy"
            >
              {af.label}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : null}

      {/* Mobile collapsible filters */}
      {mobileFiltersOpen ? (
        <div className="mt-4 rounded border border-line bg-surface p-4 shadow-subtle lg:hidden">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
            <h2 className="flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-wide text-navy">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filter Notifications
            </h2>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="text-xs font-medium text-ink-secondary hover:text-navy"
            >
              Done
            </button>
          </div>
          {filterControls}
        </div>
      ) : null}

      {/* Two-column layout: Sidebar filters + Results feed */}
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <aside className="hidden min-w-0 lg:col-span-3 lg:block">
          <div className="sticky top-24 rounded border border-line bg-surface p-4 shadow-subtle">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-2.5">
              <h2 className="flex items-center gap-1.5 font-sans text-xs font-semibold uppercase tracking-[0.06em] text-navy">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                Filters
              </h2>
              {activeFilters.length > 0 ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[11px] font-medium text-saffron-dark hover:underline"
                >
                  Clear all
                </button>
              ) : null}
            </div>
            {filterControls}
          </div>
        </aside>

        <div className="min-w-0 lg:col-span-9">
          {error ? (
            <EmptyState variant="database" title="Unable to Load Jobs" description={error} />
          ) : loading ? (
            <div className="space-y-3.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-36 animate-pulse rounded border border-line bg-surface" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <EmptyState
              title="No matching recruitment notifications"
              description="Try adjusting your filters or clearing your search keywords to see more results."
              action={
                activeFilters.length > 0 ? (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="rounded border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                  >
                    Clear All Filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="space-y-3.5">
                {jobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
              {pagination ? (
                <Pagination
                  pagination={pagination}
                  onPageChange={(nextPage) => {
                    updateParam('page', String(nextPage), false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              ) : null}
            </>
          )}

          <AdSlot
            slotId="jobs-listing-bottom"
            categorySlug={category || undefined}
            state={state || undefined}
          />
        </div>
      </div>
    </div>
  );
}
