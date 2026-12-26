import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Skeleton } from './Skeleton';
import { EmptyState } from './EmptyState';
import { tr, useLanguage } from '../../lib/tr';
import { useRefresh } from '../../hooks/useRefresh';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  sortKey?: string;
  className?: string;
  headerClassName?: string;
  align?: 'left' | 'center' | 'right';
}

export interface SortState {
  key: string;
  dir: 'asc' | 'desc';
}

export interface TableProps<T> {
  columns: Array<Column<T>>;
  data: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  skeletonRows?: number;
  empty?: ReactNode;
  sort?: SortState;
  onSortChange?: (sort: SortState) => void;
  caption?: string;
  className?: string;
}

/**
 * Reusable data table with sortable headers, loading skeleton, empty state
 * and keyboard-activatable rows. Horizontal scroll on small screens.
 */
export function Table<T>({
  columns, data, rowKey, onRowClick, loading = false, skeletonRows = 6, empty, sort, onSortChange, caption, className,
}: TableProps<T>) {
  useLanguage();
  const alignClass = (align?: 'left' | 'center' | 'right') => (align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left');

  const toggleSort = (column: Column<T>) => {
    if (!column.sortKey || !onSortChange) return;
    if (sort?.key === column.sortKey) onSortChange({ key: column.sortKey, dir: sort.dir === 'asc' ? 'desc' : 'asc' });
    else onSortChange({ key: column.sortKey, dir: 'asc' });
  };

  const body = useRefresh<HTMLTableSectionElement>(loading ? '' : data.map(rowKey).join());

  return (
    <div className={cn('focus-ring relative min-w-0 overflow-x-auto', className)} role="region" aria-label={caption ?? tr('Table results')} tabIndex={0}>
      <table className="w-full min-w-[720px] border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40">
            {columns.map((column) => {
              const activeSort = Boolean(column.sortKey && sort?.key === column.sortKey);
              const SortIcon = activeSort ? (sort?.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th
                  key={column.key} scope="col"
                  className={cn('whitespace-nowrap px-3 py-3 text-sm font-medium text-slate-600 first:pl-5 last:pr-5 dark:text-slate-300', alignClass(column.align), column.headerClassName)}
                  aria-sort={activeSort ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {column.sortKey && onSortChange ? (
                    <button
                      type="button" onClick={() => toggleSort(column)}
                      className={cn('focus-ring inline-flex items-center gap-1.5 rounded-md transition hover:text-brand-600 dark:hover:text-brand-300', activeSort && 'text-brand-600 dark:text-brand-300')}
                    >
                      {typeof column.header === 'string' ? tr(column.header) : column.header}
                      <SortIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (typeof column.header === 'string' ? tr(column.header) : column.header) || <span className="sr-only">{tr('Actions')}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody ref={body}>
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, r) => (
              <tr key={`skeleton-${r}`} className="border-b border-slate-100 last:border-0 dark:border-slate-800/70">
                {columns.map((column, c) => (
                  <td key={column.key} className="px-3 py-4 first:pl-5 last:pr-5">
                    <Skeleton className={cn('h-4', c === 0 ? 'w-32' : 'w-20')} />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-6">
                {empty ?? <EmptyState compact title={tr('No records found')} description={tr('Try adjusting your search or filters.')} />}
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? (event) => {
                  if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) return;
                  onRowClick(row);
                } : undefined}
                onKeyDown={onRowClick ? (e) => {
                  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onRowClick(row); }
                } : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className={cn(
                  'border-b border-slate-100 transition-colors last:border-0 dark:border-slate-800/70',
                  onRowClick && 'cursor-pointer hover:bg-brand-50/50 focus-visible:bg-brand-50/60 dark:hover:bg-brand-500/5 dark:focus-visible:bg-brand-500/10',
                )}
              >
                {columns.map((column) => (
                  <td key={column.key} className={cn('px-3 py-3 align-middle text-slate-700 first:pl-5 last:pr-5 dark:text-slate-200', alignClass(column.align), column.className)}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
