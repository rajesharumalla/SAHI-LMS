import { Clock } from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

type Tone = 'rose' | 'indigo' | 'amber' | 'emerald';

const tones: Record<Tone, { box: string; text: string }> = {
  rose: { box: 'bg-rose-50/90 dark:bg-rose-500/10', text: 'text-rose-700 dark:text-rose-300' },
  indigo: { box: 'bg-indigo-50/90 dark:bg-indigo-500/10', text: 'text-indigo-600 dark:text-indigo-300' },
  amber: { box: 'bg-amber-50/90 dark:bg-amber-500/10', text: 'text-amber-800 dark:text-amber-300' },
  emerald: { box: 'bg-emerald-50/90 dark:bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-300' },
};

export interface CountdownProps {
  dueDate: string;
  variant?: 'boxes' | 'compact';
  tone?: Tone;
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Live deadline countdown — four-box display or compact pill. */
export function Countdown({ dueDate, variant = 'boxes', tone = 'rose', className }: CountdownProps) {
  useLanguage();
  const c = useCountdown(dueDate);
  const effectiveTone: Tone = c.isPast ? 'rose' : tone;
  const style = tones[effectiveTone];

  if (variant === 'compact') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold', style.box, style.text, className)}>
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-live="off">{c.isPast ? tr('Overdue') : tr('{0} left', c.compact)}</span>
      </span>
    );
  }

  const units = [
    { label: tr('Days'), value: c.days },
    { label: tr('Hours'), value: c.hours },
    { label: tr('Minutes'), value: c.minutes },
    { label: tr('Seconds'), value: c.seconds },
  ];

  return (
    <div className={className}>
      <div className="grid grid-cols-4 gap-2" role="timer" aria-label={c.isPast ? tr('Overdue by {0}', c.compact) : tr('Time remaining: {0} days {1} hours {2} minutes', c.days, c.hours, c.minutes)}>
        {units.map((u) => (
          <div key={u.label} className={cn('rounded-xl px-2 py-3 text-center', style.box)}>
            <span className={cn('block text-2xl font-semibold leading-none tabular-nums', style.text)}>{pad(u.value)}</span>
            <span className="mt-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">{tr(u.label)}</span>
          </div>
        ))}
      </div>
      {c.isPast && <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">{tr('The deadline has passed. Submissions will be marked late.')}</p>}
    </div>
  );
}
