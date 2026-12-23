import type { KeyboardEvent } from 'react';
import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Card } from './Card';
import { AnimatedCounter } from './AnimatedCounter';

export type StatTone = 'indigo' | 'saffron' | 'emerald' | 'rose' | 'sky' | 'violet' | 'amber' | 'teal';

const tones: Record<StatTone, { tile: string; blob: string }> = {
  indigo: { tile: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300', blob: 'from-indigo-500/10' },
  saffron: { tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300', blob: 'from-saffron-500/10' },
  emerald: { tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', blob: 'from-emerald-500/10' },
  rose: { tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', blob: 'from-rose-500/10' },
  sky: { tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300', blob: 'from-sky-500/10' },
  violet: { tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300', blob: 'from-violet-500/10' },
  amber: { tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', blob: 'from-amber-500/10' },
  teal: { tile: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300', blob: 'from-teal-500/10' },
};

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

/** KPI tile with icon, animated counter and optional trend indicator. */
export function StatCard({
  label, value, icon: Icon, tone = 'indigo', prefix, suffix, decimals, formatter, hint, trend, onClick, className,
}: StatCardProps) {
  const style = tones[tone];

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
  };

  return (
    <Card
      hover={Boolean(onClick)} onClick={onClick} onKeyDown={handleKey}
      role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}
      className={cn('focus-ring group relative overflow-hidden p-5', onClick && 'cursor-pointer', className)}
    >
      <div className={cn('pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br to-transparent opacity-70 blur-2xl transition-opacity duration-500 group-hover:opacity-100', style.blob)} aria-hidden="true" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 font-display text-[26px] font-extrabold leading-none tracking-tight text-slate-900 dark:text-white">
            <AnimatedCounter value={value} prefix={prefix} suffix={suffix} decimals={decimals} formatter={formatter} />
          </p>
        </div>
        <span className={cn('icon-tile transition-transform duration-300 ', style.tile)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      {(hint || trend) && (
        <div className="relative mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {trend && (
            <span className={cn('inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 font-bold', trend.positive === false ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300')}>
              {trend.positive === false ? <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" /> : <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />}
              {trend.value}
            </span>
          )}
          {(trend?.label || hint) && <span className="text-slate-500 dark:text-slate-400">{trend?.label ?? hint}</span>}
        </div>
      )}
    </Card>
  );
}
