import { Database, AlertCircle } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  variant?: 'default' | 'database' | 'error';
  action?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  variant = 'default',
  action,
}: EmptyStateProps) {
  const Icon = variant === 'database' ? Database : AlertCircle;

  return (
    <div className="rounded border border-dashed border-line-strong bg-surface px-6 py-8 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded border border-line bg-canvas text-navy">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-lg text-sm text-ink-secondary">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
