import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X, type LucideIcon } from 'lucide-react';
import { useApp, type ToastVariant } from '../../context/AppContext';
import { cn } from '../../lib/utils';
import { tr } from '../../lib/tr';
import { EASE, EASE_OUT, TIME } from '../../lib/motion';

const config: Record<ToastVariant, { icon: LucideIcon; ring: string; iconBg: string }> = {
  success: { icon: CheckCircle2, ring: 'border-emerald-200/70 dark:border-emerald-500/30', iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
  error: { icon: AlertCircle, ring: 'border-rose-200/70 dark:border-rose-500/30', iconBg: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
  info: { icon: Info, ring: 'border-sky-200/70 dark:border-sky-500/30', iconBg: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  warning: { icon: AlertTriangle, ring: 'border-amber-200/70 dark:border-amber-500/30', iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
};

/** Global toast viewport — rendered once at the app root. */
export function ToastViewport() {
  const { toasts, dismissToast } = useApp();
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[130] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-5 sm:top-5 sm:items-end"
      aria-live="polite" aria-atomic="false"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const { icon: Icon, ring, iconBg } = config[toast.variant];
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.16, ease: EASE_OUT } }}
              transition={{ duration: TIME.panel, ease: EASE }}
              role={toast.variant === 'error' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border sheet p-4 shadow-card-hover dark:bg-slate-800',
                ring,
              )}
            >
              <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', iconBg)}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{tr(toast.title)}</p>
                {toast.description && <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr(toast.description)}</p>}
              </div>
              <button
                type="button" onClick={() => dismissToast(toast.id)} aria-label={tr('Dismiss notification')}
                className="focus-ring -mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
