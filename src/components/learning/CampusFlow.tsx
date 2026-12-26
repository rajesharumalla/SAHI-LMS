import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ClipboardCheck, Eye, FileUp, LayoutDashboard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Role } from '../../types';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { FlowDiagram } from '../ui/FlowDiagram';
import { tr, useLanguage } from '../../lib/tr';
import { animateEl, prefersReducedMotion, whenOnScreen } from '../../lib/motion';

const STEPS = [
  { id: 'plan', role: 'admin', row: 0, who: 'Admin', title: 'Sets up courses and timetable', icon: LayoutDashboard, detail: 'The office creates the course, assigns a teacher and adds weekly periods. They show up in both other portals.' },
  { id: 'teach', role: 'teacher', row: 1, who: 'Teacher', title: 'Sees classes for the day', icon: BookOpen, detail: 'The teacher signs in to the day’s periods, rooms and class lists taken from that timetable.' },
  { id: 'submit', role: 'student', row: 2, who: 'Student', title: 'Studies and submits work', icon: FileUp, detail: 'The student works through lessons in order and hands in each assignment.' },
  { id: 'grade', role: 'teacher', row: 1, who: 'Teacher', title: 'Marks it and adds feedback', icon: ClipboardCheck, detail: 'The submission joins the teacher’s grading list, oldest first. Marks and feedback are saved on it.' },
  { id: 'result', role: 'student', row: 2, who: 'Student', title: 'Reads marks and feedback', icon: Eye, detail: 'The same assignment now shows as graded, with the marks and the teacher’s note.' },
] as const;

/** Home page: how one piece of work moves between the three portals. */
export function CampusFlow({ className }: { className?: string }) {
  useLanguage();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<string>('plan');
  const index = STEPS.findIndex((s) => s.id === selected);
  const step = STEPS[index];
  const role: Role = step.role;
  const box = useRef<HTMLDivElement>(null);

  // The chart builds itself once in reading order: a step, the line leaving it, then the next step.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || prefersReducedMotion() || el.getBoundingClientRect().top < window.innerHeight) return;
    return whenOnScreen(el.querySelector('ol') ?? el, () => {
      el.querySelectorAll('ol > li').forEach((li, i) => {
        animateEl(li, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 0.4, i * 0.15);
      });
      el.querySelectorAll('svg.absolute > g').forEach((line, i) => {
        const [track, head] = Array.from(line.querySelectorAll('path'));
        if (!track) return;
        const length = track.getTotalLength();
        animateEl(track, [{ strokeDasharray: `${length} ${length}`, strokeDashoffset: length }, { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 }], 0.3, 0.12 + i * 0.15);
        if (head) animateEl(head, [{ opacity: 0 }, { opacity: 1 }], 0.12, 0.34 + i * 0.15);
      });
    });
  }, []);

  return (
    <div ref={box} className={cn('card p-5 sm:p-8', className)}>
      <h3 className="text-base font-semibold text-ink">{tr('How work moves between the portals')}</h3>
      <FlowDiagram
        className="mt-6" label={tr('How admin, teacher and student work connects')} minColumn={150}
        selectedId={selected} onSelect={setSelected}
        nodes={STEPS.map((s, i) => ({ id: s.id, col: i, row: s.row, kicker: tr(s.who), title: tr(s.title), icon: s.icon, state: i < index ? 'done' : i === index ? 'current' : 'idle' }))}
        edges={STEPS.slice(1).map((s, i) => ({ from: STEPS[i].id, to: s.id, active: i < index }))}
      />
      <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-5 dark:border-slate-800 sm:flex-row sm:items-center">
        <p aria-live="polite" className="max-w-2xl text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{tr(step.detail)}</p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(`/login?role=${role}`)}>{tr('Go to the {0} portal', tr(role))}</Button>
          <Button size="sm" iconRight={ArrowRight} onClick={() => setSelected(STEPS[(index + 1) % STEPS.length].id)}>{index === STEPS.length - 1 ? tr('Start again') : tr('Next step')}</Button>
        </div>
      </div>
    </div>
  );
}
