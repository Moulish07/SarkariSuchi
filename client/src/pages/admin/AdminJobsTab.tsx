import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAdminJob,
  deleteAdminJob,
  fetchAdminJobs,
  updateAdminJob,
  type AdminJobRow,
} from '@/api/admin';
import { ApiClientError } from '@/api/client';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { EMPLOYMENT_TYPES } from '@/lib/format';
import type { TaxonomyCategory, TaxonomyOrganization, TaxonomyQualification } from '@/types';

interface Props {
  organizations: TaxonomyOrganization[];
  categories: TaxonomyCategory[];
  qualifications: TaxonomyQualification[];
  onChanged: () => void;
}

const EMPTY_FORM = {
  title: '',
  notificationNumber: '',
  organizationId: '',
  categoryId: '',
  state: 'All India',
  employmentType: 'Permanent',
  totalVacancies: '',
  qualificationSummary: '',
  qualificationIds: [] as number[],
  ageLimitSummary: '',
  ageRelaxationDetails: '',
  applicationFeeSummary: '',
  selectionProcess: '',
  salaryPayScale: '',
  advertisementDate: '',
  applicationStartDate: '',
  applicationEndDate: '',
  examDateText: '',
  officialNotificationUrl: '',
  officialApplicationUrl: '',
  sourceUrl: '',
  verificationStatus: 'pending_review',
  status: 'draft',
  isPublished: false,
  isFeatured: false,
};

export function AdminJobsTab({ organizations, categories, qualifications, onChanged }: Props) {
  const [rows, setRows] = useState<AdminJobRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminJobRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadJobs = useCallback(async (search = '') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminJobs(search);
      setRows(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load jobs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  function openCreate() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      organizationId: organizations[0]?.id ? String(organizations[0].id) : '',
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(row: AdminJobRow) {
    setEditingId(row.id);
    setForm({
      title: row.title,
      notificationNumber: row.notificationNumber ?? '',
      organizationId: String(row.organizationId),
      categoryId: String(row.categoryId),
      state: row.state,
      employmentType: row.employmentType,
      totalVacancies: row.totalVacancies !== null ? String(row.totalVacancies) : '',
      qualificationSummary: row.qualificationSummary,
      qualificationIds: row.qualificationIds ?? [],
      ageLimitSummary: row.ageLimitSummary ?? '',
      ageRelaxationDetails: row.ageRelaxationDetails ?? '',
      applicationFeeSummary: row.applicationFeeSummary ?? '',
      selectionProcess: row.selectionProcess ?? '',
      salaryPayScale: row.salaryPayScale ?? '',
      advertisementDate: row.advertisementDate ?? '',
      applicationStartDate: row.applicationStartDate ?? '',
      applicationEndDate: row.applicationEndDate ?? '',
      examDateText: row.examDateText ?? '',
      officialNotificationUrl: row.officialNotificationUrl ?? '',
      officialApplicationUrl: row.officialApplicationUrl ?? '',
      sourceUrl: row.sourceUrl,
      verificationStatus: row.verificationStatus,
      status: row.status,
      isPublished: row.isPublished,
      isFeatured: row.isFeatured,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        ...form,
        organizationId: Number(form.organizationId),
        categoryId: Number(form.categoryId),
        totalVacancies: form.totalVacancies === '' ? null : Number(form.totalVacancies),
      };
      if (editingId) {
        await updateAdminJob(editingId, payload);
      } else {
        await createAdminJob(payload);
      }
      setModalOpen(false);
      await loadJobs(q);
      onChanged();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Unable to save job.');
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(row: AdminJobRow) {
    setError(null);
    try {
      await updateAdminJob(row.id, { isPublished: !row.isPublished });
      await loadJobs(q);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update publish state.');
    }
  }

  async function changeStatus(row: AdminJobRow, nextStatus: string) {
    setError(null);
    try {
      await updateAdminJob(row.id, { status: nextStatus });
      await loadJobs(q);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to change status.');
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteAdminJob(confirmDelete.id);
      setConfirmDelete(null);
      await loadJobs(q);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete job.');
    } finally {
      setDeleting(false);
    }
  }

  function toggleQual(id: number) {
    setForm((prev) => ({
      ...prev,
      qualificationIds: prev.qualificationIds.includes(id)
        ? prev.qualificationIds.filter((x) => x !== id)
        : [...prev.qualificationIds, id],
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadJobs(q);
          }}
          className="flex flex-1 gap-2 sm:max-w-md"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search jobs by title, org or advt no..."
              className="w-full rounded border border-line-strong bg-surface py-2 pl-9 pr-3 text-xs focus:border-navy focus:outline-none"
            />
          </div>
          <button type="submit" className="rounded border border-navy px-3 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white">
            Find
          </button>
        </form>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Job Notification
        </button>
      </div>

      {error ? (
        <div className="rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2 text-xs text-status-urgent">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded border border-line bg-surface shadow-subtle">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="border-b border-line bg-canvas font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Title &amp; Org</th>
                <th className="px-3 py-3">Closing (IST)</th>
                <th className="px-3 py-3">Verification</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Visibility</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">No job records found.</td></tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/40">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-navy">{row.organizationShort}</span>
                        {row.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <p className="mt-0.5 font-medium text-ink">{row.title}</p>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-ink-subtle">
                      {row.applicationEndDateFormatted ?? 'TBA'}
                    </td>
                    <td className="px-3 py-3">
                      <Badge
                        className={
                          row.verificationStatus === 'verified'
                            ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                            : 'border-[#EED3AC] bg-status-soon-bg text-status-soon'
                        }
                      >
                        {row.verificationStatus.replace(/_/g, ' ')}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label="Change job status"
                        value={row.status}
                        onChange={(e) => void changeStatus(row, e.target.value)}
                        className="rounded border border-line-strong bg-surface px-2 py-1 text-xs"
                      >
                        <option value="draft">Draft</option>
                        <option value="open">Open</option>
                        <option value="upcoming">Upcoming</option>
                        <option value="closed">Closed</option>
                        <option value="archived">Archived</option>
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => void togglePublish(row)}
                        className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                          row.isPublished
                            ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                            : 'border-line bg-canvas text-ink-subtle hover:border-navy'
                        }`}
                      >
                        {row.isPublished ? 'Published' : 'Unpublished'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded border border-line px-2 py-1 text-navy hover:border-navy"
                          aria-label={`Edit ${row.title}`}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(row)}
                          className="rounded border border-line px-2 py-1 text-status-urgent hover:bg-status-urgent-bg"
                          aria-label={`Delete ${row.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title={editingId ? 'Edit Job Notification' : 'Add Job Notification'} onClose={() => setModalOpen(false)}>
        {formError ? (
          <div className="mb-4 rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2 text-xs text-status-urgent">
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-ink">Job Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Organization *</label>
              <select required value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })} className="mt-1 w-full min-w-0 rounded border border-line-strong px-2.5 py-2">
                {organizations.map((o) => <option key={o.id} value={o.id}>{o.shortName} — {o.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-ink">Category *</label>
              <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="mt-1 w-full min-w-0 rounded border border-line-strong px-2.5 py-2">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-ink">Notification / Advt No.</label>
              <input value={form.notificationNumber} onChange={(e) => setForm({ ...form, notificationNumber: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">State / Region</label>
              <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Employment Type</label>
              <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-2.5 py-2">
                {EMPLOYMENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-ink">Total Vacancies</label>
              <input type="number" min={0} value={form.totalVacancies} onChange={(e) => setForm({ ...form, totalVacancies: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-ink">Educational Qualification Summary *</label>
              <textarea required rows={2} value={form.qualificationSummary} onChange={(e) => setForm({ ...form, qualificationSummary: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <span className="block font-semibold text-ink">Filter Tags (Qualifications)</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {qualifications.map((ql) => (
                  <label key={ql.id} className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-line bg-canvas px-2.5 py-1">
                    <input type="checkbox" checked={form.qualificationIds.includes(ql.id)} onChange={() => toggleQual(ql.id)} />
                    {ql.name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block font-semibold text-ink">Application Start Date</label>
              <input type="date" value={form.applicationStartDate} onChange={(e) => setForm({ ...form, applicationStartDate: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Application End Date</label>
              <input type="date" value={form.applicationEndDate} onChange={(e) => setForm({ ...form, applicationEndDate: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Age Limit Summary</label>
              <input value={form.ageLimitSummary} onChange={(e) => setForm({ ...form, ageLimitSummary: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Salary / Pay Scale</label>
              <input value={form.salaryPayScale} onChange={(e) => setForm({ ...form, salaryPayScale: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-ink">Application Fee</label>
              <input value={form.applicationFeeSummary} onChange={(e) => setForm({ ...form, applicationFeeSummary: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-ink">Selection Process</label>
              <textarea rows={2} value={form.selectionProcess} onChange={(e) => setForm({ ...form, selectionProcess: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Official Notification PDF URL</label>
              <input type="url" placeholder="https://..." value={form.officialNotificationUrl} onChange={(e) => setForm({ ...form, officialNotificationUrl: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Official Application URL</label>
              <input type="url" placeholder="https://..." value={form.officialApplicationUrl} onChange={(e) => setForm({ ...form, officialApplicationUrl: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-ink">Source URL * (for verification)</label>
              <input required type="url" placeholder="https://..." value={form.sourceUrl} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-ink">Verification Status</label>
              <select value={form.verificationStatus} onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-2.5 py-2">
                <option value="pending_review">Pending Review</option>
                <option value="verified">Verified</option>
                <option value="needs_update">Needs Update</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-ink">Application Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded border border-line-strong px-2.5 py-2">
                <option value="draft">Draft</option>
                <option value="open">Open</option>
                <option value="upcoming">Upcoming</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="flex items-center gap-6 sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
                Published (requires Verified status)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                Featured on Homepage
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded border border-line-strong px-4 py-2 font-semibold text-ink">Cancel</button>
            <button type="submit" disabled={saving} className="rounded bg-navy px-4 py-2 font-semibold text-white hover:bg-navy-dark disabled:opacity-60">
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Job'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Job Notification"
        message={`Permanently delete "${confirmDelete?.title}"? All bookmarks and dates associated with this notification will also be removed.`}
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
