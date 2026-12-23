import { Clock } from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';
import { cn } from '../../lib/utils';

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
  const c = useCountdown(dueDate);
  const effectiveTone: Tone = c.isPast ? 'rose' : tone;
  const style = tones[effectiveTone];

  if (variant === 'compact') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold', style.box, style.text, className)}>
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-live="off">{c.isPast ? 'Overdue' : `${c.compact} left`}</span>
      </span>
    );
  }

  const units = [
    { label: 'Days', value: c.days },
    { label: 'Hours', value: c.hours },
    { label: 'Minutes', value: c.minutes },
    { label: 'Seconds', value: c.seconds },
  ];

  return (
    <div className={className}>
      <div className="grid grid-cols-4 gap-2" role="timer" aria-label={c.isPast ? `Overdue by ${c.compact}` : `Time remaining: ${c.days} days ${c.hours} hours ${c.minutes} minutes`}>
        {units.map((u) => (
          <div key={u.label} className={cn('rounded-xl px-2 py-3 text-center', style.box)}>
            <span className={cn('block font-display text-2xl font-extrabold leading-none tabular-nums', style.text)}>{pad(u.value)}</span>
            <span className="mt-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">{u.label}</span>
          </div>
        ))}
      </div>
      {c.isPast && <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">Deadline has passed — submissions will be marked late.</p>}
    </div>
  );
}
