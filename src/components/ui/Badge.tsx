import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

export type BadgeVariant = 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate' | 'sky' | 'violet' | 'orange' | 'teal';

const styles: Record<BadgeVariant, string> = {
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/10 dark:bg-indigo-500/15 dark:text-indigo-200 dark:ring-indigo-400/20',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/10 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/10 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/10 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/30',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/10 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-400/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/10 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-400/20',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/10 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-400/20',
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/10 dark:bg-teal-500/15 dark:text-teal-200 dark:ring-teal-400/20',
};

const dotColors: Record<BadgeVariant, string> = {
  indigo: 'bg-indigo-500', emerald: 'bg-emerald-500', amber: 'bg-amber-500', rose: 'bg-rose-500', slate: 'bg-slate-400',
  sky: 'bg-sky-500', violet: 'bg-violet-500', orange: 'bg-orange-500', teal: 'bg-teal-500',
};

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  icon?: LucideIcon;
  className?: string;
  size?: 'sm' | 'md';
}

/** Compact status/category pill. */
export function Badge({ children, variant = 'slate', dot = false, icon: Icon, className, size = 'sm' }: BadgeProps) {
  useLanguage();
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg font-medium ring-1 ring-inset',
        size === 'sm' ? 'h-6 px-2 text-xs' : 'h-7 px-2 text-sm',
        styles[variant], className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dotColors[variant])} aria-hidden="true" />}
      {Icon && <Icon className="h-3 w-3" aria-hidden="true" />}
      {typeof children === 'string' ? tr(children) : children}
    </span>
  );
}
