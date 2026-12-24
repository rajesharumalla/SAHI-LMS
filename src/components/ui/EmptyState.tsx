import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';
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
  useLanguage();
  return (
    <div className={cn('flex flex-col items-center justify-center px-4 text-center', compact ? 'py-8' : 'py-14', className)}>
      <span className={cn('flex items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', 'h-12 w-12')}>
        <Icon className={"h-5 w-5"} aria-hidden="true" />
      </span>
      <h3 className={cn('font-semibold text-slate-900 dark:text-white', compact ? 'mt-3 text-sm' : 'mt-4 text-base')}>{tr(title)}</h3>
      {description && <p className={cn('mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-300', compact && 'text-xs')}>{tr(description)}</p>}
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
  useLanguage();
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-4 text-center', compact ? 'py-8' : 'py-14', className)}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">{tr(title)}</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-300">{tr(message)}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-5">{tr(retryLabel)}</Button>
      )}
    </div>
  );
}
