import { Eye, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchAdminUsers, updateAdminUserStatus, type AdminUserRow } from '@/api/admin';
import { ApiClientError } from '@/api/client';
import { Badge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';

export function AdminUsersTab({ onChanged }: { onChanged: () => void }) {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (search = '') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUsers(search);
      setUsers(res.data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleConfirmStatus() {
    if (!confirmToggle) return;
    setBusy(true);
    try {
      const nextStatus = confirmToggle.status === 'active' ? 'suspended' : 'active';
      await updateAdminUserStatus(confirmToggle.id, nextStatus);
      setConfirmToggle(null);
      setSelected(null);
      await load(q);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to update account status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(q);
        }}
        className="flex max-w-md gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search users by name or email..."
            className="w-full rounded border border-line-strong bg-surface py-2 pl-9 pr-3 text-xs focus:border-navy focus:outline-none"
          />
        </div>
        <button type="submit" className="rounded border border-navy px-3 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white">
          Search
        </button>
      </form>

      {error ? (
        <div className="rounded border border-[#E8C5C5] bg-status-urgent-bg px-3 py-2 text-xs text-status-urgent">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded border border-line bg-surface shadow-subtle">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="border-b border-line bg-canvas font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-3 py-3">Saved</th>
                <th className="px-3 py-3">Joined (IST)</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">Loading...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">No registered users yet.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-canvas/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{u.fullName}</p>
                      <p className="text-ink-secondary">{u.email}</p>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-ink-subtle">
                      {u.savedJobsCount} jobs · {u.savedExamsCount} exams
                    </td>
                    <td className="px-3 py-3 tabular-nums text-ink-subtle">{u.createdAtFormatted ?? '—'}</td>
                    <td className="px-3 py-3">
                      <Badge
                        className={
                          u.status === 'active'
                            ? 'border-[#C1DFCF] bg-status-active-bg text-status-active'
                            : 'border-[#E8C5C5] bg-status-urgent-bg text-status-urgent'
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(u)}
                          className="inline-flex items-center gap-1 rounded border border-line px-2.5 py-1 text-navy hover:border-navy"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmToggle(u)}
                          className={`rounded border px-2.5 py-1 font-semibold ${
                            u.status === 'active'
                              ? 'border-[#E8C5C5] text-status-urgent hover:bg-status-urgent-bg'
                              : 'border-[#C1DFCF] text-status-active hover:bg-status-active-bg'
                          }`}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Reactivate'}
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

      <Modal open={Boolean(selected)} title="Account Details" onClose={() => setSelected(null)} maxWidth="md">
        {selected ? (
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between border-b border-line pb-2"><dt className="text-ink-secondary">Name</dt><dd className="font-semibold text-ink">{selected.fullName}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt className="text-ink-secondary">Email</dt><dd className="text-ink">{selected.email}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt className="text-ink-secondary">Status</dt><dd className="capitalize font-semibold">{selected.status}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt className="text-ink-secondary">Preferred State</dt><dd>{selected.preferredState ?? 'Not specified'}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt className="text-ink-secondary">Saved Jobs / Exams</dt><dd className="tabular-nums">{selected.savedJobsCount} / {selected.savedExamsCount}</dd></div>
            <div className="flex justify-between border-b border-line pb-2"><dt className="text-ink-secondary">Joined (IST)</dt><dd className="tabular-nums">{selected.createdAtFormatted ?? '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-secondary">Last Login (IST)</dt><dd className="tabular-nums">{selected.lastLoginFormatted ?? 'Never'}</dd></div>
          </dl>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        title={confirmToggle?.status === 'active' ? 'Suspend User Account' : 'Reactivate User Account'}
        message={
          confirmToggle?.status === 'active'
            ? `Suspend "${confirmToggle?.email}"? All active sessions for this user will be immediately revoked.`
            : `Restore access for "${confirmToggle?.email}"?`
        }
        confirmLabel={confirmToggle?.status === 'active' ? 'Suspend Account' : 'Reactivate'}
        tone={confirmToggle?.status === 'active' ? 'danger' : 'warning'}
        busy={busy}
        onConfirm={() => void handleConfirmStatus()}
        onCancel={() => setConfirmToggle(null)}
      />
    </div>
  );
}
