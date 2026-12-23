import { AlertTriangle, HelpCircle, type LucideIcon } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  icon?: LucideIcon;
}

/** Confirmation dialog for destructive or important actions. */
export function ConfirmDialog({
  open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'danger', loading = false, icon,
}: ConfirmDialogProps) {
  const Icon = icon ?? (variant === 'danger' ? AlertTriangle : HelpCircle);
  return (
    <Modal
      open={open} onClose={loading ? () => undefined : onClose} title={title} size="sm" hideClose
      footer={(
        <>
          <Button variant="outline" onClick={onClose} disabled={loading} fullWidth className="sm:w-auto">{cancelLabel}</Button>
          <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} fullWidth className="sm:w-auto">{confirmLabel}</Button>
        </>
      )}
    >
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${variant === 'danger' ? 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'}`}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="pt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message}</p>
      </div>
    </Modal>
  );
}
