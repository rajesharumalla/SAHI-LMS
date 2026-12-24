import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Select } from '../ui/Input';
import { ProgressRing } from '../ui/Progress';
import { cn } from '../../lib/utils';
import { tr } from '../../lib/tr';

const KEY = 'sahilms_focus_timer';
const LENGTHS = [10, 25, 45];

interface TimerState { courseId: string; minutes: number; remaining: number; endsAt: number | null }

function readTimer(): TimerState | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as TimerState | null;
    return saved && LENGTHS.includes(saved.minutes) && Number.isFinite(saved.remaining) ? saved : null;
  } catch { return null; }
}

/** Study timer for one course. The end time is stored, so it keeps running while the student opens a lesson. */
export function FocusTimer({ courses }: { courses: Array<{ id: string; title: string; nextLesson: { title: string } | null }> }) {
  const { toast } = useApp();
  const [timer, setTimer] = useState<TimerState>(() => readTimer() ?? { courseId: courses[0]?.id ?? '', minutes: 25, remaining: 25 * 60, endsAt: null });
  const [now, setNow] = useState(() => Date.now());
  const running = timer.endsAt !== null;
  const left = timer.endsAt === null ? timer.remaining : Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  const course = courses.find((item) => item.id === timer.courseId) ?? courses[0];

  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(timer)); } catch { /* The timer still runs in memory. */ } }, [timer]);

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running || left > 0) return;
    setTimer((value) => ({ ...value, endsAt: null, remaining: value.minutes * 60 }));
    toast(tr('Study session finished'), { description: tr('Take a short break before the next one.'), variant: 'success' });
  }, [running, left, toast]);

  if (!course) return null;
  const total = timer.minutes * 60;
  const paused = !running && left < total;
  const time = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  const toggle = () => {
    const at = Date.now();
    setNow(at);
    setTimer((value) => value.endsAt === null
      ? { ...value, endsAt: at + value.remaining * 1000 }
      : { ...value, endsAt: null, remaining: Math.max(1, Math.ceil((value.endsAt - at) / 1000)) });
  };

  return (
    <section className="card rounded-2xl p-5 sm:p-7" aria-labelledby="focus-title">
      <div className="flex flex-col items-center gap-6 md:flex-row">
        <ProgressRing value={((total - left) / total) * 100} size={132} strokeWidth={10} color="var(--chart-accent)" trackClassName="stroke-slate-200 dark:stroke-slate-700" delay={0} label={tr('{0} left in this study session', time)}>
          <span className="font-display text-3xl font-semibold tabular-nums leading-none text-slate-800 dark:text-white">{time}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1 text-center md:text-left">
          <h2 id="focus-title" className="text-[22px] font-semibold leading-tight tracking-[-0.018em]">{running ? tr('Studying {0}', course.title) : paused ? tr('Paused. Pick up where you left off.') : tr('Start a study session')}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {course.nextLesson ? <>{tr('Up next:')}{' '}<span className="font-medium text-slate-800 dark:text-white">{course.nextLesson.title}</span></> : 'You’ve finished every lesson here. Use the time to revise.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 md:justify-start">
            <Select aria-label={tr('Course to study')} value={course.id} disabled={running} onChange={(event) => setTimer((value) => ({ ...value, courseId: event.target.value }))} className="max-w-[230px]">
              {courses.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </Select>
            <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label={tr('Session length')}>
              {LENGTHS.map((minutes) => (
                <button
                  key={minutes} type="button" disabled={running} aria-pressed={timer.minutes === minutes}
                  onClick={() => setTimer((value) => ({ ...value, minutes, remaining: minutes * 60, endsAt: null }))}
                  className={cn('focus-ring h-9 rounded-lg px-3 text-sm font-medium transition disabled:opacity-60', timer.minutes === minutes ? 'bg-white text-slate-900 shadow-card dark:bg-slate-700 dark:text-white' : 'text-slate-600 enabled:hover:text-slate-900 dark:text-slate-300 dark:enabled:hover:text-white')}
                >{tr('{0} min', minutes)}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-2">
          <Button icon={running ? Pause : Play} onClick={toggle}>{running ? tr('Pause') : paused ? tr('Resume') : tr('Start timer')}</Button>
          {paused
            ? <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setTimer((value) => ({ ...value, remaining: value.minutes * 60, endsAt: null }))}>{tr('Reset')}</Button>
            : <Link to={`/student/courses/${course.id}`} className="focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-brand-700 hover:underline dark:text-brand-200">{tr('Open course')}{' '}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
        </div>
      </div>
    </section>
  );
}
