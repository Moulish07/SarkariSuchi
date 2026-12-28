import { AlertCircle, Shield } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginAdmin } from '@/api/admin';
import { ApiClientError } from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { useAuth } from '@/context/AuthContext';

export function AdminLoginPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginAdmin(email.trim(), password);
      await refreshUser();
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to authenticate administrator.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <DocumentHead title="Administrator Sign In — SarkariSuchi" canonicalPath="/admin/login" />

      <div className="rounded border border-navy/25 bg-surface p-6 shadow-subtle sm:p-8">
        <div className="border-b border-line pb-4">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-navy">
            <Shield className="h-3.5 w-3.5 text-saffron-dark" aria-hidden="true" />
            Restricted Editorial Console
          </div>
          <h1 className="font-editorial mt-1.5 text-2xl font-bold text-navy">
            Administrator Sign In
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Only pre-authorized administrator accounts may sign in here.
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
            <label htmlFor="admin-email" className="block text-xs font-semibold text-ink">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded border border-line-strong px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-ink">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded border border-line-strong px-3 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark disabled:opacity-60"
          >
            {submitting ? 'Verifying...' : 'Sign In to Admin Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
