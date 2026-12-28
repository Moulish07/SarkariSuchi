import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAdminResource,
  deleteAdminResource,
  fetchAdminResource,
  updateAdminResource,
} from '@/api/admin';
import { ApiClientError } from '@/api/client';
import { Badge, SampleDataTag } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';

export interface FieldDef {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'url' | 'select' | 'checkbox';
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  fullWidth?: boolean;
  defaultValue?: string | boolean;
}

interface AdminRecordBase {
  id: string;
  isPublished?: boolean;
  isSampleData?: boolean;
  verificationStatus?: string;
  organizationShort?: string | null;
  [key: string]: unknown;
}

interface AdminGenericTabProps {
  resource: 'admit-cards' | 'results' | 'answer-keys' | 'exam-events' | 'announcements';
  singularLabel: string;
  primaryField: string;
  dateField: string;
  dateLabel: string;
  statusField?: string;
  supportsVerification?: boolean;
  fields: FieldDef[];
  onChanged: () => void;
}

export function AdminGenericTab({
  resource,
  singularLabel,
  primaryField,
  dateField,
  dateLabel,
  statusField,
  supportsVerification = false,
  fields,
  onChanged,
}: AdminGenericTabProps) {
  const [rows, setRows] = useState<AdminRecordBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRecordBase | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminRecordBase | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchAdminResource<AdminRecordBase>(resource));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : `Unable to load ${resource}.`);
    } finally {
      setLoading(false);
    }
  }, [resource]);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    const initial: Record<string, string | boolean> = {};
    for (const f of fields) {
      if (f.type === 'checkbox') initial[f.name] = Boolean(f.defaultValue ?? false);
      else if (f.defaultValue !== undefined) initial[f.name] = String(f.defaultValue);
      else if (f.type === 'select' && f.options?.length) initial[f.name] = f.options[0].value;
      else initial[f.name] = '';
    }
    setForm(initial);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(row: AdminRecordBase) {
    setEditing(row);
    const initial: Record<string, string | boolean> = {};
    for (const f of fields) {
      const val = row[f.name];
      if (f.type === 'checkbox') initial[f.name] = Boolean(val);
      else initial[f.name] = val === null || val === undefined ? '' : String(val);
    }
    setForm(initial);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateAdminResource(resource, editing.id, form);
      } else {
        await createAdminResource(resource, form);
      }
      setModalOpen(false);
      await load();
      onChanged();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : `Unable to save ${singularLabel}.`);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(row: AdminRecordBase) {
    setError(null);
    try {
      await updateAdminResource(resource, row.id, { isPublished: !row.isPublished });
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update visibility.');
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteAdminResource(resource, confirmDelete.id);
      setConfirmDelete(null);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : `Unable to delete ${singularLabel}.`);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-dark"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add {singularLabel}
        </button>
      </div>

      {error ? (
        <div className="rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2 text-xs text-status-urgent">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded border border-line bg-surface shadow-subtle">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead className="border-b border-line bg-canvas font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">{singularLabel}</th>
                <th className="px-3 py-3">{dateLabel}</th>
                {statusField ? <th className="px-3 py-3">Status</th> : null}
                {supportsVerification ? <th className="px-3 py-3">Verification</th> : null}
                <th className="px-3 py-3">Visibility</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-secondary">No records yet.</td></tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/40">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.organizationShort ? (
                          <span className="font-semibold text-navy">{String(row.organizationShort)}</span>
                        ) : null}
                        {row.isSampleData ? <SampleDataTag /> : null}
                      </div>
                      <p className="mt-0.5 font-medium text-ink">{String(row[primaryField] ?? '—')}</p>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-ink-subtle">
                      {row[dateField] ? String(row[dateField]) : '—'}
                    </td>
                    {statusField ? (
                      <td className="px-3 py-3">
                        <Badge className="border-line bg-canvas capitalize text-ink-subtle">
                          {String(row[statusField] ?? '—').replace(/_/g, ' ')}
                        </Badge>
                      </td>
                    ) : null}
                    {supportsVerification ? (
                      <td className="px-3 py-3">
                        <Badge
                          className={
                            row.verificationStatus === 'verified'
                              ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                              : 'border-[#EED3AC] bg-status-soon-bg text-status-soon'
                          }
                        >
                          {String(row.verificationStatus ?? 'pending').replace(/_/g, ' ')}
                        </Badge>
                      </td>
                    ) : null}
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => void togglePublish(row)}
                        className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                          row.isPublished
                            ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                            : 'border-line bg-canvas text-ink-subtle'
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
                          aria-label="Edit record"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(row)}
                          className="rounded border border-line px-2 py-1 text-status-urgent hover:bg-status-urgent-bg"
                          aria-label="Delete record"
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

      <Modal open={modalOpen} title={editing ? `Edit ${singularLabel}` : `Add ${singularLabel}`} onClose={() => setModalOpen(false)}>
        {formError ? (
          <div className="mb-4 rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2 text-xs text-status-urgent">
            {formError}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="grid gap-3 text-xs sm:grid-cols-2">
          {fields.map((f) => {
            if (f.type === 'checkbox') {
              return (
                <label key={f.name} className={`inline-flex cursor-pointer items-center gap-2 font-medium ${f.fullWidth ? 'sm:col-span-2' : ''}`}>
                  <input
                    type="checkbox"
                    checked={Boolean(form[f.name])}
                    onChange={(e) => setForm({ ...form, [f.name]: e.target.checked })}
                  />
                  {f.label}
                </label>
              );
            }
            return (
              <div key={f.name} className={f.fullWidth ? 'sm:col-span-2' : ''}>
                <label className="block font-semibold text-ink">
                  {f.label} {f.required ? '*' : ''}
                </label>
                {f.type === 'textarea' ? (
                  <textarea
                    rows={3}
                    required={f.required}
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    className="mt-1 w-full rounded border border-line-strong px-3 py-2"
                  />
                ) : f.type === 'select' ? (
                  <select
                    required={f.required}
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    className="mt-1 w-full min-w-0 rounded border border-line-strong px-2.5 py-2"
                  >
                    {!f.required ? <option value="">None</option> : null}
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : (
                  <input
                    type={f.type}
                    required={f.required}
                    value={String(form[f.name] ?? '')}
                    onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
                    className="mt-1 w-full rounded border border-line-strong px-3 py-2"
                  />
                )}
              </div>
            );
          })}
          <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded border border-line-strong px-4 py-2 font-semibold text-ink">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded bg-navy px-4 py-2 font-semibold text-white hover:bg-navy-dark disabled:opacity-60">
              {saving ? 'Saving...' : editing ? 'Save Changes' : `Create ${singularLabel}`}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${singularLabel}`}
        message={`Permanently delete "${String(confirmDelete?.[primaryField] ?? '')}"? This action cannot be undone.`}
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
