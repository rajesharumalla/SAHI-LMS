import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

/** Friendly empty state for lists, tables and chart panels. */
export function EmptyState({ icon: Icon = Inbox, title, description, action, className, compact = false }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 text-center', compact ? 'py-8' : 'py-14', className)}>
      <span className={cn('flex items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-saffron-50 text-brand-500 dark:from-brand-500/15 dark:to-saffron-500/10 dark:text-brand-300', compact ? 'h-12 w-12' : 'h-16 w-16')}>
        <Icon className={compact ? 'h-5 w-5' : 'h-7 w-7'} aria-hidden="true" />
      </span>
      <h3 className={cn('font-bold text-slate-900 dark:text-white', compact ? 'mt-3 text-sm' : 'mt-4 text-base')}>{title}</h3>
      {description && <p className={cn('mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400', compact && 'text-xs')}>{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
  compact?: boolean;
}

/** Error panel with an optional retry action (used when a service call rejects). */
export function ErrorState({ title = 'Something went wrong', message = 'We could not load this information. Please try again.', onRetry, retryLabel = 'Try Again', className, compact = false }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-4 text-center', compact ? 'py-8' : 'py-14', className)}>
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-5">{retryLabel}</Button>
      )}
    </div>
  );
}
