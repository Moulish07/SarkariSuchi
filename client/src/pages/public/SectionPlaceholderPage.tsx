import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DocumentHead } from '@/components/seo/DocumentHead';

interface SectionPlaceholderPageProps {
  title: string;
  phase: string;
  description: string;
  canonicalPath: string;
}

export function SectionPlaceholderPage({
  title,
  phase,
  description,
  canonicalPath,
}: SectionPlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-editorial px-4 py-12 sm:px-6">
      <DocumentHead title={`${title} — SarkariSuchi`} description={description} canonicalPath={canonicalPath} />
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-navy"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Homepage
      </Link>
      <div className="mt-4 max-w-2xl rounded border border-line bg-surface p-6 shadow-subtle sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-saffron-dark">
          Scheduled for {phase}
        </p>
        <h1 className="font-editorial mt-2 text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-subtle">{description}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
          >
            Return to Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
