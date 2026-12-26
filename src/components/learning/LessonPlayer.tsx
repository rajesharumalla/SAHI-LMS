import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play, RotateCcw } from 'lucide-react';
import type { LessonWithStatus } from '../../services/courseService';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

const SPEEDS = [1, 1.5, 2];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** A guided lesson. Key points light up in step with the timeline, and each one is a jump target. */
export function LessonPlayer({ lesson, courseTitle }: { lesson: LessonWithStatus; courseTitle: string }) {
  useLanguage();
  const frame = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const total = lesson.durationMinutes * 60;
  const ended = elapsed >= total;
  const points = lesson.keyPoints.slice(0, 3);
  const segment = total / Math.max(1, points.length);
  const current = Math.min(points.length - 1, Math.floor(elapsed / segment));
  const started = playing || elapsed > 0;

  useEffect(() => { setPlaying(false); setElapsed(0); }, [lesson.id]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setElapsed((value) => Math.min(total, value + speed)), 1000);
    return () => window.clearInterval(id);
  }, [playing, speed, total]);

  useEffect(() => { if (ended) setPlaying(false); }, [ended]);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === frame.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggle = () => { if (ended) setElapsed(0); setPlaying((value) => !value); };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.().catch(() => undefined);
  };
  const label = playing ? tr('Pause lesson') : ended ? tr('Replay lesson') : tr('Play lesson');
  const ToggleIcon = playing ? Pause : ended ? RotateCcw : Play;
  const control = 'focus-ring flex h-10 min-w-[40px] items-center justify-center rounded-xl px-2 text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800';

  return (
    <div ref={frame} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <div className="paper flex flex-1 flex-col justify-center border-0 px-5 py-7 sm:min-h-[330px] sm:px-10">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{courseTitle}</p>
        <h3 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-3xl">{lesson.contentTitle}</h3>
        <ol className="mt-4 space-y-2">
          {points.map((point, index) => {
            const active = started && index === current;
            return (
              <li key={point}>
                <button
                  type="button" onClick={() => setElapsed(Math.round(index * segment))} aria-current={active ? 'step' : undefined}
                  className={cn(
                    'focus-ring flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left text-sm leading-relaxed transition-colors duration-200',
                    active ? 'bg-white font-medium text-slate-900 shadow-card dark:bg-slate-900 dark:text-white' : 'text-slate-600 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-white/10',
                  )}
                >
                  <span className={cn('mt-0.5 shrink-0 text-xs font-semibold tabular-nums', active ? 'text-brand-700 dark:text-brand-200' : 'text-slate-600 dark:text-slate-300')}>{clock(index * segment)}</span>
                  {point}
                </button>
              </li>
            );
          })}
        </ol>
        {ended && <p role="status" className="mt-4 text-sm font-medium text-emerald-700 dark:text-emerald-300">{tr('Lesson finished. Try the quick check below, then mark it complete.')}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 sm:flex-nowrap">
        <button type="button" onClick={toggle} aria-label={label} title={label} className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 active:scale-95">
          <ToggleIcon className={cn('h-5 w-5', !playing && !ended && 'ml-0.5')} aria-hidden="true" />
        </button>
        <input
          type="range" min={0} max={total} step={1} value={elapsed} onChange={(event) => setElapsed(Number(event.target.value))}
          aria-label={tr('Lesson position')} aria-valuetext={`${clock(elapsed)} of ${clock(total)}`} className="range order-first mx-1 min-w-0 basis-full sm:order-none sm:mx-2 sm:flex-1 sm:basis-auto"
          style={{ '--fill': `${(elapsed / total) * 100}%` } as React.CSSProperties}
        />
        <span className="mr-auto shrink-0 text-xs font-medium tabular-nums sm:mr-0 text-slate-600 dark:text-slate-300">{clock(elapsed)} / {clock(total)}</span>
        <button type="button" onClick={() => setSpeed((value) => SPEEDS[(SPEEDS.indexOf(value) + 1) % SPEEDS.length])} aria-label={tr('Playback speed {0} times. Change speed', speed)} className={cn(control, 'text-xs font-semibold tabular-nums')}>{speed}×</button>
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? tr('Exit full screen') : tr('Full screen')} title={fullscreen ? tr('Exit full screen') : tr('Full screen')} className={control}>
          {fullscreen ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">{tr('A guided lesson steps through the key points in time with the clock. It has no video or sound.')}</p>
    </div>
  );
}
