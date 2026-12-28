import { AlertCircle, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { useAuth } from '@/context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register(fullName.trim(), email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <DocumentHead
        title="Register — SarkariSuchi"
        description="Create a free SarkariSuchi aspirant account to bookmark government jobs and track application deadlines."
        canonicalPath="/register"
      />

      <div className="rounded border border-line bg-surface p-6 shadow-subtle sm:p-8">
        <div className="border-b border-line pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-saffron-dark">
            Free Aspirant Account
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-navy">Create your account</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Bookmark recruitment notifications, track upcoming exams, and set deadline reminders.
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
            <label htmlFor="reg-name" className="block text-xs font-semibold text-ink">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-ink">
              Email Address
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="block text-xs font-semibold text-ink">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-ink">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 border-t border-line pt-4 text-center text-xs text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-navy hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
