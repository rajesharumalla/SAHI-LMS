import type { KeyboardEvent } from 'react';
import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Card } from './Card';
import { AnimatedCounter } from './AnimatedCounter';

export type StatTone = 'indigo' | 'saffron' | 'emerald' | 'rose' | 'sky' | 'violet' | 'amber' | 'teal';

export interface StatCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: StatTone;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  formatter?: (value: number) => string;
  hint?: string;
  trend?: { value: string; positive?: boolean; label?: string };
  onClick?: () => void;
  className?: string;
}

/** Icon tiles use the three logo colours; rose is kept for money that is owed. */
const TILES: Record<StatTone, string> = {
  indigo: 'tone-middle', sky: 'tone-middle', violet: 'tone-middle', saffron: 'tone-cap', amber: 'tone-cap',
  emerald: 'tone-base', teal: 'tone-base', rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};

/** KPI tile: label, figure and what it compares to. */
export function StatCard({
  label, value, icon: Icon, tone = 'indigo', prefix, suffix, decimals, formatter, hint, trend, onClick, className,
}: StatCardProps) {
  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
  };

  return (
    <Card
      hover={Boolean(onClick)} onClick={onClick} onKeyDown={handleKey}
      role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
      className={cn('focus-ring group relative overflow-hidden p-5', onClick && 'cursor-pointer transition-[box-shadow,border-color,transform] active:scale-[0.99] motion-reduce:active:scale-100', className)}
    >
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-slate-600 dark:text-slate-300">{label}</p>
          <p className="mt-2.5 text-[30px] font-semibold leading-none tracking-[-0.025em] text-ink">
            <AnimatedCounter value={value} prefix={prefix} suffix={suffix} decimals={decimals} formatter={formatter} />
          </p>
        </div>
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TILES[tone])}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      </div>
      {(hint || trend) && (
        <div className="relative mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {trend && (
            <span className={cn('inline-flex items-center gap-1 font-medium tabular-nums', trend.positive === undefined ? 'text-slate-800 dark:text-slate-100' : trend.positive ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300')}>
              {trend.positive === false ? <TrendingDown className="h-4 w-4" aria-hidden="true" /> : trend.positive ? <TrendingUp className="h-4 w-4" aria-hidden="true" /> : null}
              {trend.value}
            </span>
          )}
          {(trend?.label || hint) && <span className="text-slate-600 dark:text-slate-300">{trend?.label ?? hint}</span>}
        </div>
      )}
    </Card>
  );
}
