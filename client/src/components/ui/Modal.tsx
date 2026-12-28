import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: 'md' | 'lg' | '2xl';
  children: ReactNode;
}

const WIDTHS = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  '2xl': 'max-w-2xl',
};

export function Modal({ open, title, onClose, maxWidth = '2xl', children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-dark/50 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`w-full ${WIDTHS[maxWidth]} rounded border border-line bg-surface shadow-card`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="font-editorial text-xl font-bold text-navy">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-line text-ink-secondary hover:border-navy hover:text-navy"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
