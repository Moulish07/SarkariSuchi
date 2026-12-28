import {
  Bell,
  Briefcase,
  Calendar,
  Database,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchAdminOverview,
  fetchAdminStorageStats,
  runAdminStorageCleanup,
  type AdminOverview,
  type AdminStorageStats,
} from '@/api/admin';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  fetchTaxonomyCategories,
  fetchTaxonomyOrganizations,
  fetchTaxonomyQualifications,
} from '@/api/client';
import { DocumentHead } from '@/components/seo/DocumentHead';
import { useAuth } from '@/context/AuthContext';
import type { TaxonomyCategory, TaxonomyOrganization, TaxonomyQualification } from '@/types';
import { AdminGenericTab } from './AdminGenericTab';
import { AdminJobsTab } from './AdminJobsTab';
import { AdminUsersTab } from './AdminUsersTab';

type AdminTab =
  | 'overview'
  | 'jobs'
  | 'admit-cards'
  | 'results'
  | 'answer-keys'
  | 'exam-events'
  | 'announcements'
  | 'users';

const VERIFICATION_OPTIONS = [
  { value: 'pending_review', label: 'Pending Review' },
  { value: 'verified', label: 'Verified' },
  { value: 'needs_update', label: 'Needs Update' },
  { value: 'rejected', label: 'Rejected' },
];

export function AdminDashboardPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [storage, setStorage] = useState<AdminStorageStats | null>(null);
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<TaxonomyOrganization[]>([]);
  const [cats, setCats] = useState<TaxonomyCategory[]>([]);
  const [quals, setQuals] = useState<TaxonomyQualification[]>([]);

  const loadOverview = useCallback(async () => {
    try {
      const [ov, st] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminStorageStats().catch(() => null),
      ]);
      setOverview(ov);
      setStorage(st);
    } catch {
      // handled cleanly by empty metrics
    }
  }, []);

  async function handleRunCleanup() {
    setCleaning(true);
    setCleanupNotice(null);
    try {
      const res = await runAdminStorageCleanup();
      setStorage(res.stats);
      setConfirmCleanup(false);
      setCleanupNotice(
        `Cleanup finished — removed ${res.cleanup.totalDeleted} expired/aged row(s). Current DB size: ${res.stats.totalPretty}.`
      );
      await loadOverview();
    } finally {
      setCleaning(false);
    }
  }

  useEffect(() => {
    void loadOverview();
    Promise.all([
      fetchTaxonomyOrganizations().catch(() => []),
      fetchTaxonomyCategories().catch(() => []),
      fetchTaxonomyQualifications().catch(() => []),
    ]).then(([o, c, q]) => {
      setOrgs(o);
      setCats(c);
      setQuals(q);
    });
  }, [loadOverview]);

  const orgOptions = useMemo(
    () => orgs.map((o) => ({ value: String(o.id), label: `${o.shortName} — ${o.name}` })),
    [orgs]
  );
  const catOptions = useMemo(
    () => cats.map((c) => ({ value: String(c.id), label: c.name })),
    [cats]
  );

  const navItems: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'jobs', label: 'Jobs', icon: Briefcase },
    { key: 'admit-cards', label: 'Admit Cards', icon: FileCheck2 },
    { key: 'results', label: 'Results', icon: Trophy },
    { key: 'answer-keys', label: 'Answer Keys', icon: KeyRound },
    { key: 'exam-events', label: 'Exam Calendar', icon: Calendar },
    { key: 'announcements', label: 'Announcements', icon: Bell },
    { key: 'users', label: 'Users', icon: Users },
  ];

  return (
    <div className="mx-auto max-w-editorial px-4 py-8 sm:px-6 sm:py-10">
      <DocumentHead title="Admin Dashboard — SarkariSuchi" canonicalPath="/admin" />

      <div className="flex flex-col gap-2 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-saffron-dark">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Editorial Administration · {user?.role}
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-bold text-navy">Admin Dashboard</h1>
        </div>
        <p className="text-xs text-ink-secondary">
          Signed in as <strong className="text-ink">{user?.email}</strong>
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-5 flex flex-wrap gap-1 border-b border-line" role="tablist">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.key === tab;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-saffron bg-surface text-navy'
                  : 'border-transparent text-ink-secondary hover:text-navy'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === 'overview' ? (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Total Jobs', value: overview?.totalJobs, target: 'jobs' as AdminTab },
                { label: 'Active Jobs', value: overview?.activeJobs, target: 'jobs' as AdminTab },
                { label: 'Expired Jobs', value: overview?.expiredJobs, target: 'jobs' as AdminTab },
                { label: 'Admit Cards', value: overview?.totalAdmitCards, target: 'admit-cards' as AdminTab },
                { label: 'Results', value: overview?.totalResults, target: 'results' as AdminTab },
                { label: 'Registered Users', value: overview?.totalUsers, target: 'users' as AdminTab },
              ].map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setTab(stat.target)}
                  className="rounded border border-line bg-surface p-4 text-left shadow-subtle transition-colors hover:border-navy"
                >
                  <dt className="text-[11px] font-medium text-ink-secondary">{stat.label}</dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-navy">
                    {stat.value ?? '—'}
                  </dd>
                </button>
              ))}
            </dl>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded border border-line bg-surface p-5 shadow-subtle">
                <h2 className="font-editorial text-lg font-bold text-navy">Editorial Verification Queue</h2>
                <p className="mt-2 text-sm text-ink-subtle">
                  <strong className="tabular-nums text-navy">
                    {overview?.pendingReviewJobs ?? 0}
                  </strong>{' '}
                  job notification(s) currently marked <strong>pending review</strong>. Non-sample
                  records cannot be published until verified against an official source URL.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('jobs')}
                  className="mt-4 rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
                >
                  Manage Jobs
                </button>
              </div>
              <div className="rounded border border-line bg-surface p-5 shadow-subtle">
                <h2 className="font-editorial text-lg font-bold text-navy">Additional Content</h2>
                <ul className="mt-2 space-y-1.5 text-sm text-ink-subtle tabular-nums">
                  <li>Answer Keys: <strong>{overview?.totalAnswerKeys ?? '—'}</strong></li>
                  <li>Calendar Events: <strong>{overview?.totalExamEvents ?? '—'}</strong></li>
                  <li>Announcements: <strong>{overview?.totalAnnouncements ?? '—'}</strong></li>
                  <li>Suspended Users: <strong>{overview?.suspendedUsers ?? '—'}</strong></li>
                </ul>
              </div>
            </div>

            {storage ? (
              <section className="rounded border border-line bg-surface p-5 shadow-subtle">
                <div className="flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-navy" aria-hidden="true" />
                    <h2 className="font-editorial text-lg font-bold text-navy">
                      Database Storage &amp; Auto-Retention
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmCleanup(true)}
                    className="self-start rounded border border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white sm:self-auto"
                  >
                    Run Cleanup Now
                  </button>
                </div>

                {cleanupNotice ? (
                  <p className="mt-3 rounded border border-[#C1DFCF] bg-status-active-bg px-3 py-2 text-xs text-status-active">
                    {cleanupNotice}
                  </p>
                ) : null}

                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-semibold text-ink tabular-nums">
                      {storage.totalPretty} used of {storage.budgetMb} MB budget
                    </span>
                    <span className="tabular-nums text-ink-secondary">{storage.usagePercent}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-canvas">
                    <div
                      className="h-full bg-navy"
                      style={{ width: `${Math.max(1, storage.usagePercent)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-ink-secondary tabular-nums">
                    Auto-cleanup: <strong>{storage.autoCleanupEnabled ? `Every ${storage.intervalHours}h` : 'Disabled'}</strong>
                    {' · '}Pending purge: <strong>{storage.pendingCleanup.expiredSessions}</strong> expired session(s),{' '}
                    <strong>{storage.pendingCleanup.staleResetTokens}</strong> stale token(s)
                    {' · '}Retention: closed jobs {storage.retention.expiredJobsDays}d, updates {storage.retention.updatesDays}d, events {storage.retention.eventsDays}d (bookmarked items protected).
                  </p>
                </div>
              </section>
            ) : null}

            <ConfirmDialog
              open={confirmCleanup}
              title="Run Database Retention Cleanup"
              message="Remove expired sessions, stale password reset tokens, old ingestion logs, and unbookmarked aged records past their configured retention window? Active and bookmarked data will not be deleted."
              confirmLabel="Run Cleanup"
              tone="warning"
              busy={cleaning}
              onConfirm={() => void handleRunCleanup()}
              onCancel={() => setConfirmCleanup(false)}
            />
          </div>
        ) : tab === 'jobs' ? (
          <AdminJobsTab
            organizations={orgs}
            categories={cats}
            qualifications={quals}
            onChanged={() => void loadOverview()}
          />
        ) : tab === 'admit-cards' ? (
          <AdminGenericTab
            resource="admit-cards"
            singularLabel="Admit Card"
            primaryField="examName"
            dateField="releaseDate"
            dateLabel="Release Date"
            statusField="status"
            supportsVerification
            onChanged={() => void loadOverview()}
            fields={[
              { name: 'examName', label: 'Examination Name', type: 'text', required: true, fullWidth: true },
              { name: 'organizationId', label: 'Organization', type: 'select', required: true, options: orgOptions },
              { name: 'categoryId', label: 'Category', type: 'select', options: catOptions },
              { name: 'releaseDate', label: 'Release Date', type: 'date' },
              { name: 'examDate', label: 'Exam Date', type: 'date' },
              { name: 'downloadUrl', label: 'Official Download URL', type: 'url', fullWidth: true },
              { name: 'sourceUrl', label: 'Source URL', type: 'url', required: true, fullWidth: true },
              {
                name: 'status', label: 'Status', type: 'select', required: true,
                options: [
                  { value: 'released', label: 'Released' },
                  { value: 'upcoming', label: 'Upcoming' },
                  { value: 'archived', label: 'Archived' },
                ],
              },
              { name: 'verificationStatus', label: 'Verification Status', type: 'select', required: true, options: VERIFICATION_OPTIONS },
              { name: 'isPublished', label: 'Published (requires Verified status)', type: 'checkbox', fullWidth: true },
            ]}
          />
        ) : tab === 'results' ? (
          <AdminGenericTab
            resource="results"
            singularLabel="Result"
            primaryField="examName"
            dateField="resultDate"
            dateLabel="Result Date"
            statusField="resultStatus"
            supportsVerification
            onChanged={() => void loadOverview()}
            fields={[
              { name: 'examName', label: 'Examination Name', type: 'text', required: true, fullWidth: true },
              { name: 'organizationId', label: 'Organization', type: 'select', required: true, options: orgOptions },
              { name: 'categoryId', label: 'Category', type: 'select', options: catOptions },
              { name: 'resultDate', label: 'Result Date', type: 'date' },
              {
                name: 'resultStatus', label: 'Result Status', type: 'select', required: true,
                options: [
                  { value: 'declared', label: 'Declared' },
                  { value: 'final_merit', label: 'Final Merit' },
                  { value: 'revised', label: 'Revised' },
                  { value: 'awaited', label: 'Awaited' },
                ],
              },
              { name: 'resultUrl', label: 'Official Result URL', type: 'url', fullWidth: true },
              { name: 'sourceUrl', label: 'Source URL', type: 'url', required: true, fullWidth: true },
              { name: 'verificationStatus', label: 'Verification Status', type: 'select', required: true, options: VERIFICATION_OPTIONS },
              { name: 'isPublished', label: 'Published (requires Verified status)', type: 'checkbox', fullWidth: true },
            ]}
          />
        ) : tab === 'answer-keys' ? (
          <AdminGenericTab
            resource="answer-keys"
            singularLabel="Answer Key"
            primaryField="examName"
            dateField="publicationDate"
            dateLabel="Published"
            statusField="status"
            supportsVerification
            onChanged={() => void loadOverview()}
            fields={[
              { name: 'examName', label: 'Examination Name', type: 'text', required: true, fullWidth: true },
              { name: 'organizationId', label: 'Organization', type: 'select', required: true, options: orgOptions },
              { name: 'categoryId', label: 'Category', type: 'select', options: catOptions },
              { name: 'publicationDate', label: 'Publication Date', type: 'date' },
              { name: 'objectionDeadline', label: 'Objection Deadline', type: 'date' },
              { name: 'answerKeyUrl', label: 'Official Answer Key URL', type: 'url', fullWidth: true },
              { name: 'sourceUrl', label: 'Source URL', type: 'url', required: true, fullWidth: true },
              {
                name: 'status', label: 'Type', type: 'select', required: true,
                options: [
                  { value: 'provisional', label: 'Provisional' },
                  { value: 'final', label: 'Final' },
                  { value: 'archived', label: 'Archived' },
                ],
              },
              { name: 'verificationStatus', label: 'Verification Status', type: 'select', required: true, options: VERIFICATION_OPTIONS },
              { name: 'isPublished', label: 'Published (requires Verified status)', type: 'checkbox', fullWidth: true },
            ]}
          />
        ) : tab === 'exam-events' ? (
          <AdminGenericTab
            resource="exam-events"
            singularLabel="Exam Event"
            primaryField="title"
            dateField="eventDate"
            dateLabel="Event Date"
            statusField="eventType"
            onChanged={() => void loadOverview()}
            fields={[
              { name: 'title', label: 'Event Title', type: 'text', required: true, fullWidth: true },
              { name: 'organizationId', label: 'Organization', type: 'select', options: orgOptions },
              { name: 'categoryId', label: 'Category', type: 'select', options: catOptions },
              {
                name: 'eventType', label: 'Event Type', type: 'select', required: true,
                options: [
                  { value: 'exam_date', label: 'Exam Date' },
                  { value: 'application_start', label: 'Application Start' },
                  { value: 'application_deadline', label: 'Application Deadline' },
                  { value: 'admit_card', label: 'Admit Card Release' },
                  { value: 'result_date', label: 'Result Date' },
                  { value: 'answer_key', label: 'Answer Key Release' },
                  { value: 'other', label: 'Other' },
                ],
              },
              { name: 'eventDate', label: 'Event Date', type: 'date', required: true },
              { name: 'endDate', label: 'End Date (optional)', type: 'date' },
              { name: 'applicationStatus', label: 'Status Label', type: 'text' },
              { name: 'officialUrl', label: 'Official URL', type: 'url', fullWidth: true },
              { name: 'description', label: 'Description', type: 'textarea', fullWidth: true },
              { name: 'isPublished', label: 'Published', type: 'checkbox', defaultValue: true, fullWidth: true },
            ]}
          />
        ) : tab === 'announcements' ? (
          <AdminGenericTab
            resource="announcements"
            singularLabel="Announcement"
            primaryField="title"
            dateField="publishedAtFormatted"
            dateLabel="Published"
            statusField="priority"
            onChanged={() => void loadOverview()}
            fields={[
              { name: 'title', label: 'Announcement Title', type: 'text', required: true, fullWidth: true },
              { name: 'summary', label: 'Summary', type: 'textarea', required: true, fullWidth: true },
              {
                name: 'priority', label: 'Priority', type: 'select', required: true,
                options: [
                  { value: 'normal', label: 'Normal' },
                  { value: 'important', label: 'Important' },
                  { value: 'urgent', label: 'Urgent' },
                ],
              },
              { name: 'organizationId', label: 'Organization (optional)', type: 'select', options: orgOptions },
              { name: 'officialUrl', label: 'Official URL (optional)', type: 'url', fullWidth: true },
              { name: 'isPublished', label: 'Published', type: 'checkbox', defaultValue: true, fullWidth: true },
            ]}
          />
        ) : (
          <AdminUsersTab onChanged={() => void loadOverview()} />
        )}
      </div>
    </div>
  );
}
