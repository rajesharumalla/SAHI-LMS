import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

export interface Crumb {
  label: string;
  to?: string;
}

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: Crumb[];
  className?: string;
}

/** Page title block with optional breadcrumb trail and right-aligned actions. */
export function PageHeader({ title, description, actions, breadcrumbs, className }: PageHeaderProps) {
  useLanguage();
  return (
    <div className={cn('mb-7 pt-1', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label={tr('Breadcrumb')} className="mb-3">
          <ol className="flex flex-wrap items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            {breadcrumbs.map((crumb, i) => (
              <li key={`${crumb.label}-${i}`} className="inline-flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="rounded transition hover:text-brand-600 dark:hover:text-brand-300">{tr(crumb.label)}</Link>
                ) : (
                  <span className="font-medium text-slate-700 dark:text-slate-200" aria-current="page">{tr(crumb.label)}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-bold leading-[1.12] tracking-[-0.022em] text-slate-900 dark:text-white sm:text-[34px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
