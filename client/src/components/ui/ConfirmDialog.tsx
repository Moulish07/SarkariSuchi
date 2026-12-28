import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm Delete',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="md">
      <div className="flex items-start gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded border ${
            tone === 'danger'
              ? 'border-[#E8C5C5] bg-status-urgent-bg text-status-urgent'
              : 'border-[#EED3AC] bg-status-soon-bg text-status-soon'
          }`}
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </div>
        <p className="text-sm leading-relaxed text-ink-subtle">{message}</p>
      </div>
      <div className="mt-6 flex items-center justify-end gap-2 border-t border-line pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:border-navy"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`rounded px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
            tone === 'danger' ? 'bg-status-urgent hover:bg-[#822222]' : 'bg-navy hover:bg-navy-dark'
          }`}
        >
          {busy ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
