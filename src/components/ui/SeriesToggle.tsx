import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

export interface SeriesOption { key: string; label: string; color: string }

/** Chart legend whose entries switch their series on and off. At least one stays visible. */
export function SeriesToggle({ series, hidden, onChange, className }: {
  series: SeriesOption[]; hidden: string[]; onChange: (hidden: string[]) => void; className?: string;
}) {
  useLanguage();
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)} role="group" aria-label={tr('Show or hide chart series')}>
      {series.map(({ key, label, color }) => {
        const visible = !hidden.includes(key);
        const last = visible && hidden.length === series.length - 1;
        return (
          <button
            key={key} type="button" aria-pressed={visible} disabled={last} title={last ? tr('At least one series stays visible') : undefined}
            onClick={() => onChange(visible ? [...hidden, key] : hidden.filter((item) => item !== key))}
            className={cn('focus-ring inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition disabled:cursor-default', visible ? 'border-slate-200 bg-white text-slate-700 enabled:hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200' : 'border-transparent bg-slate-100 text-slate-500 line-through dark:bg-slate-800 dark:text-slate-300')}
          >
            <span className="h-2.5 w-2.5 rounded-full border" style={{ borderColor: color, backgroundColor: visible ? color : 'transparent' }} aria-hidden="true" />
            {tr(label)}
          </button>
        );
      })}
    </div>
  );
}
