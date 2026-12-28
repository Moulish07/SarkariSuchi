import {
  Bell,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Settings,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ApiClientError,
  changeUserPassword,
  fetchTaxonomyStates,
  fetchUserDashboard,
  removeExamBookmark,
  removeJobBookmark,
  updateSavedJob,
  updateUserProfile,
} from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/context/AuthContext';
import { deadlineBadgeTone, formatDaysRemaining, formatVacancies } from '@/lib/format';
import type { UserDashboardPayload } from '@/types';

type TabKey = 'saved-jobs' | 'saved-exams' | 'deadlines' | 'reminders' | 'profile';

export function UserDashboardPage() {
  const { refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('saved-jobs');
  const [data, setData] = useState<UserDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [states, setStates] = useState<string[]>([]);

  // Profile form
  const [fullName, setFullName] = useState('');
  const [preferredState, setPreferredState] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchUserDashboard();
      setData(payload);
      if (payload.profile) {
        setFullName(payload.profile.fullName);
        setPreferredState(payload.profile.preferredState ?? '');
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    fetchTaxonomyStates().then(setStates).catch(() => undefined);
  }, [loadDashboard]);

  function flash(msg: string) {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  }

  async function handleRemoveJob(jobId: string) {
    await removeJobBookmark(jobId);
    await Promise.all([loadDashboard(), refreshUser()]);
    flash('Removed notification from Saved Jobs.');
  }

  async function handleToggleReminder(jobId: string, nextEnabled: boolean, daysBefore: number) {
    await updateSavedJob(jobId, { reminderEnabled: nextEnabled, reminderDaysBefore: daysBefore });
    await loadDashboard();
    flash(nextEnabled ? `Reminder enabled (${daysBefore}d before deadline).` : 'Reminder disabled.');
  }

  async function handleRemoveExam(examEventId: string) {
    await removeExamBookmark(examEventId);
    await loadDashboard();
    flash('Removed examination from Saved Examinations.');
  }

  async function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile({
        fullName: fullName.trim(),
        preferredState: preferredState || null,
      });
      await Promise.all([loadDashboard(), refreshUser()]);
      flash('Profile settings saved.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent) {
    event.preventDefault();
    setPasswordMessage(null);
    if (newPassword.length < 8) {
      setPasswordMessage({ kind: 'err', text: 'New password must be at least 8 characters.' });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await changeUserPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMessage({ kind: 'ok', text: res.message });
    } catch (err) {
      setPasswordMessage({
        kind: 'err',
        text: err instanceof ApiClientError ? err.message : 'Unable to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
  }

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Bookmark; count?: number }> = [
    { key: 'saved-jobs', label: 'Saved Jobs', icon: Bookmark, count: data?.summary.savedJobsCount },
    { key: 'saved-exams', label: 'Saved Exams', icon: Calendar, count: data?.summary.savedExamsCount },
    { key: 'deadlines', label: 'Upcoming Deadlines', icon: Clock, count: data?.summary.upcomingDeadlinesCount },
    { key: 'reminders', label: 'Application Reminders', icon: Bell, count: data?.summary.activeRemindersCount },
    { key: 'profile', label: 'Profile Settings', icon: Settings },
  ];

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead title="My Dashboard — SarkariSuchi" canonicalPath="/dashboard" />

      <div className="border-b border-line pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-saffron-dark">
          Aspirant Workspace
        </p>
        <h1 className="font-editorial mt-1 text-3xl font-bold text-navy">
          {data?.profile ? `Welcome, ${data.profile.fullName}` : 'My Dashboard'}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Track bookmarked notifications, examination schedules, approaching deadlines, and profile
          preferences.
        </p>
      </div>

      {/* Summary Metrics */}
      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded border border-line bg-surface p-4 shadow-subtle">
          <dt className="text-xs text-ink-secondary">Saved Jobs</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-navy">
            {data?.summary.savedJobsCount ?? '—'}
          </dd>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-subtle">
          <dt className="text-xs text-ink-secondary">Saved Examinations</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-navy">
            {data?.summary.savedExamsCount ?? '—'}
          </dd>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-subtle">
          <dt className="text-xs text-ink-secondary">Open Deadlines</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-navy">
            {data?.summary.upcomingDeadlinesCount ?? '—'}
          </dd>
        </div>
        <div className="rounded border border-line bg-surface p-4 shadow-subtle">
          <dt className="text-xs text-ink-secondary">Active Reminders</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-navy">
            {data?.summary.activeRemindersCount ?? '—'}
          </dd>
        </div>
      </dl>

      {feedback ? (
        <div className="mt-5 flex items-center gap-2 rounded border border-[#C1DFCF] bg-status-active-bg px-4 py-2.5 text-xs font-medium text-status-active">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {error ? (
        <div className="mt-5">
          <EmptyState variant="error" title="Error Loading Dashboard" description={error} />
        </div>
      ) : null}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 border-b border-line" role="tablist">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors sm:text-[13px] ${
                active
                  ? 'border-saffron bg-surface text-navy'
                  : 'border-transparent text-ink-secondary hover:text-navy'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
              {tab.count !== undefined ? (
                <span className="rounded-sm border border-line bg-canvas px-1.5 py-0.5 text-[10px] tabular-nums text-ink-subtle">
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {loading ? (
          <div className="h-48 animate-pulse rounded border border-line bg-surface" />
        ) : activeTab === 'saved-jobs' ? (
          data && data.savedJobs.length > 0 ? (
            <div className="space-y-3.5">
              {data.savedJobs.map((job) => {
                const tone = deadlineBadgeTone(job.deadlineBucket);
                return (
                  <article
                    key={job.jobId}
                    className="rounded border border-line bg-surface p-4 shadow-subtle sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold uppercase text-navy">
                            {job.organization.shortName}
                          </span>
                          <Badge className={tone.className}>{tone.label}</Badge>
                          {job.isSampleData ? <SampleDataTag /> : null}
                        </div>
                        <Link
                          to={`/jobs/${job.slug}`}
                          className="mt-1 block text-base font-semibold text-ink hover:text-navy hover:underline"
                        >
                          {job.title}
                        </Link>
                        <p className="mt-1 text-xs tabular-nums text-ink-secondary">
                          Vacancies: <strong className="text-ink">{formatVacancies(job.totalVacancies, job.vacancyLabel)}</strong>
                          {' · '}Last Date: <strong className="text-ink">{job.applicationEndDateFormatted ?? 'TBA'}</strong>
                          {' · '}{formatDaysRemaining(job.daysRemaining)}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleReminder(
                              job.jobId,
                              !job.reminderEnabled,
                              job.reminderDaysBefore
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium ${
                            job.reminderEnabled
                              ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                              : 'border-line bg-canvas text-ink-subtle hover:border-navy'
                          }`}
                        >
                          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                          {job.reminderEnabled ? `Reminder (${job.reminderDaysBefore}d)` : 'Set Reminder'}
                        </button>
                        {job.reminderEnabled ? (
                          <select
                            aria-label="Reminder lead time"
                            value={job.reminderDaysBefore}
                            onChange={(e) =>
                              void handleToggleReminder(job.jobId, true, Number(e.target.value))
                            }
                            className="rounded border border-line-strong bg-surface px-2 py-1.5 text-xs"
                          >
                            <option value={1}>1d before</option>
                            <option value={3}>3d before</option>
                            <option value={7}>7d before</option>
                            <option value={14}>14d before</option>
                          </select>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void handleRemoveJob(job.jobId)}
                          className="inline-flex items-center gap-1 rounded border border-line px-2.5 py-1.5 text-xs text-status-urgent hover:border-[#E8C5C5] hover:bg-status-urgent-bg"
                          title="Remove bookmark"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No saved jobs yet"
              description="Bookmark recruitment notifications from Latest Jobs or Job Details to track deadlines here."
              action={
                <Link
                  to="/jobs"
                  className="inline-flex rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
                >
                  Browse Latest Jobs
                </Link>
              }
            />
          )
        ) : activeTab === 'saved-exams' ? (
          data && data.savedExams.length > 0 ? (
            <div className="divide-y divide-line rounded border border-line bg-surface shadow-subtle">
              {data.savedExams.map((exam) => (
                <div key={exam.examEventId} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase text-navy">
                        {exam.organizationShort ?? 'Exam'}
                      </span>
                      {exam.isSampleData ? <SampleDataTag /> : null}
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-ink">{exam.title}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-ink-secondary">
                      Date: <strong className="text-ink">{exam.eventDateFormatted ?? 'TBA'}</strong> ({formatDaysRemaining(exam.daysRemaining)})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveExam(exam.examEventId)}
                    className="inline-flex items-center gap-1 self-start rounded border border-line px-2.5 py-1.5 text-xs text-status-urgent hover:bg-status-urgent-bg sm:self-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No saved examinations yet"
              description="Bookmark upcoming exam milestones from the Examination Calendar (full calendar UI arrives in Phase 5)."
              action={
                <Link
                  to="/jobs"
                  className="inline-flex rounded border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                >
                  Explore Notifications
                </Link>
              }
            />
          )
        ) : activeTab === 'deadlines' ? (
          data && data.upcomingDeadlines.length > 0 ? (
            <div className="divide-y divide-line rounded border border-line bg-surface shadow-subtle">
              {data.upcomingDeadlines.map((job) => {
                const tone = deadlineBadgeTone(job.deadlineBucket);
                return (
                  <div key={job.jobId} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <span className="text-[11px] font-semibold uppercase text-navy">
                        {job.organization.shortName}
                      </span>
                      <Link to={`/jobs/${job.slug}`} className="block text-sm font-semibold text-ink hover:text-navy hover:underline">
                        {job.title}
                      </Link>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs tabular-nums text-ink-secondary">
                        {job.applicationEndDateFormatted}
                      </span>
                      <Badge className={tone.className}>{formatDaysRemaining(job.daysRemaining)}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No upcoming saved deadlines"
              description="Bookmark active job notifications to monitor their closing dates in Indian Standard Time."
            />
          )
        ) : activeTab === 'reminders' ? (
          data && data.reminders.length > 0 ? (
            <div className="divide-y divide-line rounded border border-line bg-surface shadow-subtle">
              {data.reminders.map((rem) => {
                const tone = deadlineBadgeTone(rem.deadlineBucket);
                return (
                  <div key={`${rem.kind}-${rem.id}`} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge className="border-line bg-canvas text-ink-subtle capitalize">
                          {rem.kind}
                        </Badge>
                        <span className="text-[11px] font-semibold uppercase text-navy">
                          {rem.organizationShort}
                        </span>
                      </div>
                      {rem.slug ? (
                        <Link to={`/jobs/${rem.slug}`} className="mt-1 block text-sm font-semibold text-ink hover:underline">
                          {rem.title}
                        </Link>
                      ) : (
                        <p className="mt-1 text-sm font-semibold text-ink">{rem.title}</p>
                      )}
                      <p className="mt-0.5 text-xs tabular-nums text-ink-secondary">
                        Alert preference: <strong>{rem.reminderDaysBefore} days</strong> before {rem.targetDateFormatted ?? 'TBA'}
                      </p>
                    </div>
                    <Badge className={tone.className}>{formatDaysRemaining(rem.daysRemaining)}</Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No active reminders"
              description="Enable a reminder on any saved job to track it prominently in this view."
            />
          )
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded border border-line bg-surface p-5 shadow-subtle sm:p-6">
              <h2 className="font-editorial text-xl font-bold text-navy">Profile Details</h2>
              <form onSubmit={handleProfileSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="prof-email" className="block text-xs font-semibold text-ink">
                    Email Address (read-only)
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    readOnly
                    value={data?.profile?.email ?? ''}
                    className="mt-1 w-full rounded border border-line bg-canvas px-3 py-2 text-sm text-ink-secondary"
                  />
                </div>
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-semibold text-ink">
                    Full Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm focus:border-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prof-state" className="block text-xs font-semibold text-ink">
                    Preferred State / Region
                  </label>
                  <select
                    id="prof-state"
                    value={preferredState}
                    onChange={(e) => setPreferredState(e.target.value)}
                    className="mt-1 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm focus:border-navy focus:outline-none"
                  >
                    <option value="">Not specified</option>
                    {states.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </section>

            <section className="rounded border border-line bg-surface p-5 shadow-subtle sm:p-6">
              <h2 className="font-editorial text-xl font-bold text-navy">Change Password</h2>
              {passwordMessage ? (
                <div
                  className={`mt-3 rounded border px-3 py-2 text-xs ${
                    passwordMessage.kind === 'ok'
                      ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                      : 'border-[#E8C5C5] bg-status-urgent-bg text-status-urgent'
                  }`}
                >
                  {passwordMessage.text}
                </div>
              ) : null}
              <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="cp-current" className="block text-xs font-semibold text-ink">
                    Current Password
                  </label>
                  <input
                    id="cp-current"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="mt-1 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm focus:border-navy focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cp-new" className="block text-xs font-semibold text-ink">
                    New Password
                  </label>
                  <input
                    id="cp-new"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm focus:border-navy focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="rounded border border-navy bg-surface px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white disabled:opacity-60"
                >
                  {savingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
