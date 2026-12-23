import { cn } from '../../lib/utils';

interface TooltipEntry {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  /** Optional value formatter, e.g. currency. */
  formatter?: (value: number | string, name?: string) => string;
  /** Hide the label row (for pie charts). */
  hideLabel?: boolean;
}

/** Themed tooltip shared by every Recharts chart (light + dark). */
export function ChartTooltip({ active, payload, label, formatter, hideLabel = false }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="min-w-[140px] rounded-xl border border-slate-200/80 bg-white/95 px-3 py-2.5 text-xs shadow-card-hover backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      {!hideLabel && label !== undefined && (
        <p className="mb-1.5 font-bold text-slate-900 dark:text-white">{label}</p>
      )}
      <ul className="space-y-1">
        {payload.map((entry, i) => (
          <li key={`${entry.dataKey ?? entry.name ?? i}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span
                className={cn('h-2 w-2 shrink-0 rounded-full')}
                style={{ backgroundColor: entry.color ?? '#6366f1' }}
                aria-hidden="true"
              />
              {String(entry.name ?? entry.dataKey ?? '')}
            </span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-white">
              {formatter && entry.value !== undefined ? formatter(entry.value, String(entry.name ?? '')) : entry.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
