import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError, requestPasswordReset } from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; devResetUrl?: string } | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to process request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <DocumentHead title="Forgot Password — SarkariSuchi" canonicalPath="/forgot-password" />

      <div className="rounded border border-line bg-surface p-6 shadow-subtle sm:p-8">
        <div className="border-b border-line pb-4">
          <h1 className="font-editorial text-2xl font-bold text-navy">Reset your password</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Enter your registered email address to request a secure 1-hour password reset link.
          </p>
        </div>

        {error ? (
          <div className="mt-4 flex items-start gap-2 rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2.5 text-xs text-status-urgent">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {result ? (
          <div className="mt-5 space-y-3">
            <div className="flex items-start gap-2 rounded border border-[#C1DFCF] bg-status-active-bg px-3 py-3 text-xs text-status-active">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{result.message}</span>
            </div>

            {result.devResetUrl ? (
              <div className="rounded border border-[#EED3AC] bg-saffron-tint p-3 text-xs text-[#6E450A]">
                <p className="font-semibold">Development Mode Reset Link (SMTP not configured):</p>
                <a
                  href={result.devResetUrl}
                  className="mt-1 block break-all font-medium text-navy underline"
                >
                  {result.devResetUrl}
                </a>
              </div>
            ) : null}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="fp-email" className="block text-xs font-semibold text-ink">
                Email Address
              </label>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-navy focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded bg-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-dark disabled:opacity-60"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Requesting link...' : 'Request Reset Link'}
            </button>
          </form>
        )}

        <p className="mt-6 border-t border-line pt-4 text-center text-xs text-ink-secondary">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-navy hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
