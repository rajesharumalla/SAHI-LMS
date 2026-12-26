import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { tr, useLanguage } from '../../lib/tr';
import { EASE, EASE_OUT, TIME, dialogOrigin } from '../../lib/motion';

const sizeClasses = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  '2xl': 'sm:max-w-5xl',
};

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof sizeClasses;
  closeOnBackdrop?: boolean;
  hideClose?: boolean;
}

/**
 * Accessible, animated dialog: portal-rendered, Escape to close, focus moves
 * inside on open and Tab is trapped within the dialog.
 */
export function Modal({ open, onClose, title, description, children, footer, size = 'md', closeOnBackdrop = true, hideClose = false }: ModalProps) {
  useLanguage();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();

  const origin = useRef({ x: 0, y: 0 });
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof window !== 'undefined') origin.current = dialogOrigin();
  wasOpen.current = open;

  useDialogFocus(open, panelRef, onClose);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            className="pointer-events-auto absolute inset-0 bg-slate-950/40 dark:bg-black/60"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: TIME.quick }}
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            initial={{ opacity: 0, ...origin.current, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, ...origin.current, scale: 0.95, pointerEvents: 'none', transition: { duration: 0.16, ease: EASE_OUT } }}
            transition={{ duration: TIME.panel, ease: EASE }}
            className={cn(
              'pointer-events-auto relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border sheet shadow-card-hover outline-none sm:rounded-3xl',
              sizeClasses[size],
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <h2 id={titleId} className="text-xl font-semibold tracking-[-0.015em] text-ink">{title}</h2>
                {description && <p id={descId} className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-300">{description}</p>}
              </div>
              {!hideClose && (
                <button
                  type="button" onClick={onClose} aria-label={tr('Close dialog')}
                  className="focus-ring -mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
            <div tabIndex={0} className="focus-ring flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer && (
              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/60 sm:flex-row sm:justify-end sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
