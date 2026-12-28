import { AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiClientError, resetPassword } from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!token) {
      setError('Reset token is missing. Please request a new reset link.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPassword({ token, newPassword });
      setDoneMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <DocumentHead title="Set New Password — SarkariSuchi" canonicalPath="/reset-password" />

      <div className="rounded border border-line bg-surface p-6 shadow-subtle sm:p-8">
        <div className="border-b border-line pb-4">
          <h1 className="font-editorial text-2xl font-bold text-navy">Set a new password</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Choose a strong password of at least 8 characters. All active sessions will be signed
            out after resetting.
          </p>
        </div>

        {error ? (
          <div className="mt-4 flex items-start gap-2 rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2.5 text-xs text-status-urgent">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {doneMessage ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-2 rounded border border-[#C1DFCF] bg-status-active-bg px-3 py-3 text-xs text-status-active">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{doneMessage}</span>
            </div>
            <Link
              to="/login"
              className="block w-full rounded bg-navy px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-navy-dark"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="rp-password" className="block text-xs font-semibold text-ink">
                New Password
              </label>
              <input
                id="rp-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="rp-confirm" className="block text-xs font-semibold text-ink">
                Confirm New Password
              </label>
              <input
                id="rp-confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !token}
              className="inline-flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Updating password...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
