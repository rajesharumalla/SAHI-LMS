import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

export interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

function pageItems(page: number, totalPages: number): Array<number | '...'> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const items: Array<number | '...'> = [1];
  if (page > 4) items.push('...');
  for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p += 1) items.push(p);
  if (page < totalPages - 3) items.push('...');
  items.push(totalPages);
  return items;
}

/** Accessible pagination with "showing X–Y of Z" summary. */
export function Pagination({ page, totalPages, total, pageSize, onPageChange, className }: PaginationProps) {
  useLanguage();
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const items = pageItems(page, totalPages);

  const btn = 'focus-ring inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <nav aria-label={tr('Pagination')} className={cn('flex flex-col items-center justify-between gap-3 sm:flex-row', className)}>
      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Showing')}{' '}<span className="font-medium text-slate-700 dark:text-slate-200">{start}–{end}</span>{' '}{tr('of')}{' '}<span className="font-medium text-slate-700 dark:text-slate-200">{total}</span>{' '}{tr('results')}</p>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label={tr('Previous page')} className={cn(btn, 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        {items.map((item, i) => item === '...' ? (
          <span key={`ellipsis-${i}`} className="px-1 text-slate-500 dark:text-slate-400" aria-hidden="true">…</span>
        ) : (
          <button
            key={item} type="button" onClick={() => onPageChange(item)}
            aria-label={tr('Page {0}', item)} aria-current={item === page ? 'page' : undefined}
            className={cn(btn, item === page ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}
          >
            {item}
          </button>
        ))}
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label={tr('Next page')} className={cn(btn, 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
