import { Skeleton } from './Skeleton';
import { tr, useLanguage } from '../../lib/tr';

/**
 * Skeleton blocks shared by pages so loading states feel consistent.
 */
export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  useLanguage();
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label={tr('Loading page')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="card p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-11 w-11 rounded-xl" />
            </div>
            <Skeleton className="mt-4 h-8 w-28" />
            <Skeleton className="mt-3 h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-5 h-64 w-full rounded-xl" />
        </div>
        <div className="card space-y-4 p-5">
          <Skeleton className="h-5 w-36" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Loading state for the three dashboards: title, lead panel beside its companion, then the panels below. */
export function DashboardSkeleton({ wide = false }: { wide?: boolean }) {
  useLanguage();
  const lines = (count: number) => Array.from({ length: count }, (_, i) => (
    <div key={i} className="flex items-center gap-3">
      <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-3/5" /><Skeleton className="h-3 w-2/5" /></div>
    </div>
  ));
  return (
    <div role="status" aria-busy="true" aria-label={tr('Loading page')}>
      <div className="mb-7 space-y-3 pt-1"><Skeleton className="h-9 w-56" /><Skeleton className="h-4 w-48" /></div>
      <div className="space-y-5 lg:space-y-6">
        <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
          <div className={wide ? 'paper space-y-6 rounded-2xl p-5 sm:p-7 xl:col-span-12' : 'paper space-y-6 rounded-2xl p-5 sm:p-7 xl:col-span-8'}>
            <Skeleton className="h-6 w-48" />
            {wide ? <Skeleton className="h-[88px] w-full rounded-xl" /> : <><Skeleton className="h-9 w-3/5" /><div className="space-y-5">{lines(3)}</div></>}
          </div>
          {!wide && <div className="card space-y-5 p-5 sm:p-7 xl:col-span-4"><Skeleton className="h-5 w-32" />{lines(4)}</div>}
        </div>
        {wide && (
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:gap-5 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="card space-y-4 p-5"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-20" /><Skeleton className="h-3 w-28" /></div>)}
          </div>
        )}
        <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
          <div className="card p-5 sm:p-7 xl:col-span-8"><Skeleton className="h-5 w-44" /><Skeleton className="mt-6 h-[280px] w-full rounded-xl" /></div>
          <div className="card p-5 sm:p-7 xl:col-span-4"><Skeleton className="h-5 w-36" /><Skeleton className="mt-6 h-[280px] w-full rounded-xl" /></div>
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  useLanguage();
  return (
    <div className="space-y-3" role="status" aria-busy="true" aria-label={tr('Loading table')}>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4 rounded-xl border border-slate-100 px-4 py-4 dark:border-slate-800" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className={c === 0 ? 'h-4 w-4/5' : 'h-4 w-3/5'} />
          ))}
        </div>
      ))}
    </div>
  );
}
