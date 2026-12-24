import { useState } from 'react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

/** "What if I miss some days?" Projects attendance over the coming school days. */
export function AttendancePlanner({ attended, total }: { attended: number; total: number }) {
  useLanguage();
  const [ahead, setAhead] = useState(20);
  const [missed, setMissed] = useState(2);
  const absences = Math.min(missed, ahead);
  const projected = ((attended + ahead - absences) / (total + ahead)) * 100;
  const shown = Math.floor(projected * 10) / 10;
  const tone = projected >= 90
    ? { text: 'text-emerald-700 dark:text-emerald-300', note: tr('Stays above the 90% target.') }
    : projected >= 75
      ? { text: 'text-amber-700 dark:text-amber-300', note: tr('Above the 75% minimum, below the 90% target.') }
      : { text: 'text-rose-700 dark:text-rose-300', note: tr('Falls below the 75% minimum.') };

  return (
    <section className="paper rounded-2xl p-5" aria-labelledby="planner-title">
      <h3 id="planner-title" className="font-display text-lg font-semibold leading-tight">{tr('Plan your attendance')}</h3>
      <output htmlFor="planner-ahead planner-missed" className="mt-3 block">
        <span className={cn('font-display text-4xl font-semibold leading-none tabular-nums', tone.text)}>{shown}%</span>
        <span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">{tone.note}</span>
      </output>
      <label htmlFor="planner-ahead" className="mt-4 flex justify-between text-sm font-medium"><span>{tr('School days ahead')}</span><span className="tabular-nums">{ahead}</span></label>
      <input id="planner-ahead" type="range" min={5} max={60} value={ahead} onChange={(event) => setAhead(Number(event.target.value))} className="range mt-1 w-full" style={{ '--fill': `${((ahead - 5) / 55) * 100}%` } as React.CSSProperties} />
      <label htmlFor="planner-missed" className="mt-3 flex justify-between text-sm font-medium"><span>{tr('Days you’ll miss')}</span><span className="tabular-nums">{absences}</span></label>
      <input id="planner-missed" type="range" min={0} max={ahead} value={absences} onChange={(event) => setMissed(Number(event.target.value))} className="range mt-1 w-full" style={{ '--fill': `${(absences / ahead) * 100}%` } as React.CSSProperties} />
    </section>
  );
}
