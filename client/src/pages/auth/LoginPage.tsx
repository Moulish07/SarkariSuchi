import { AlertCircle, LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiClientError } from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { useAuth } from '@/context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');
  const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(safeNext, { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <DocumentHead
        title="Sign In — SarkariSuchi"
        description="Sign in to your SarkariSuchi account to manage saved government jobs, examination reminders, and deadlines."
        canonicalPath="/login"
      />

      <div className="rounded border border-line bg-surface p-6 shadow-subtle sm:p-8">
        <div className="border-b border-line pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-saffron-dark">
            Aspirant Account
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-navy">Sign in to SarkariSuchi</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Access your saved notifications, tracked deadlines, and application reminders.
          </p>
        </div>

        {error ? (
          <div className="mt-4 flex items-start gap-2 rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2.5 text-xs text-status-urgent">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-ink">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-semibold text-ink">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-navy hover:text-saffron-dark hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 border-t border-line pt-4 text-center text-xs text-ink-secondary">
          New to SarkariSuchi?{' '}
          <Link to="/register" className="font-semibold text-navy hover:underline">
            Create a free account
          </Link>
        </p>
      </div>
    </div>
  );
}
