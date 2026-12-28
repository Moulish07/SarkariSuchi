import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  FileText,
  HardHat,
  Landmark,
  Scale,
  Shield,
  ShieldAlert,
  Stethoscope,
  TrainFront,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError, fetchTaxonomyCategories } from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { EmptyState } from '@/components/ui/EmptyState';
import type { TaxonomyCategory } from '@/types';

const CATEGORY_ICONS: Record<string, typeof Landmark> = {
  banking: Landmark,
  railway: TrainFront,
  ssc: FileText,
  upsc: Building2,
  defence: Shield,
  teaching: BookOpen,
  'state-government': Users,
  engineering: HardHat,
  police: ShieldAlert,
  psu: Briefcase,
  medical: Stethoscope,
  judiciary: Scale,
};

export function CategoriesPage() {
  const [categories, setCategories] = useState<TaxonomyCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTaxonomyCategories()
      .then((res) => setCategories(res))
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : 'Unable to load categories.');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead
        title="Recruitment Categories Directory | SarkariSuchi"
        description="Browse Indian government recruitment sectors including Banking, Railway, SSC, UPSC, Defence, Teaching, State Government, Engineering, Police, and PSUs."
        canonicalPath="/categories"
      />

      <div className="border-b border-line pb-5">
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-navy">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
        <h1 className="font-editorial mt-2 text-3xl font-bold text-navy">
          Recruitment Categories
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Explore central, state, technical, and uniformed service recruitment sectors.
        </p>
      </div>

      <div className="mt-6">
        {error ? (
          <EmptyState variant="database" title="Unable to Load Categories" description={error} />
        ) : loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded border border-line bg-surface" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.slug] ?? FileText;
              return (
                <Link
                  key={cat.slug}
                  to={`/jobs?category=${cat.slug}`}
                  className="group flex flex-col justify-between rounded border border-line bg-surface p-5 shadow-subtle transition-colors hover:border-navy"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-line bg-canvas text-navy transition-colors group-hover:bg-navy group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded-sm border border-line bg-canvas px-2 py-0.5 text-xs font-semibold tabular-nums text-navy">
                        {cat.activeJobsCount} open
                      </span>
                    </div>
                    <h2 className="mt-4 font-editorial text-xl font-bold text-navy">
                      {cat.name}
                    </h2>
                    {cat.description ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                        {cat.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-navy group-hover:text-saffron-dark">
                    Browse Notifications
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
