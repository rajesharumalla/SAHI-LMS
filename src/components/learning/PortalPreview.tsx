import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Role } from '../../types';
import { Tabs } from '../ui/Tabs';
import { Button } from '../ui/Button';
import { ProgressRing } from '../ui/Progress';
import { gradeLetter } from '../../lib/assignmentMeta';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

const LESSONS = ['What are data structures?', 'Arrays: basics and operations', 'Introduction to linked lists', 'Practice questions'];
const CLASSES = [{ name: 'Class 9', here: 4, all: 4 }, { name: 'Class 10', here: 4, all: 5 }, { name: 'Class 11', here: 13, all: 16 }, { name: 'Class 12', here: 3, all: 4 }];

function StudentPreview() {
  useLanguage();
  const [done, setDone] = useState([true, true, false, false]);
  const percent = (done.filter(Boolean).length / LESSONS.length) * 100;
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <ProgressRing value={percent} size={124} strokeWidth={11} color="var(--chart-emerald)" trackClassName="stroke-white dark:stroke-slate-700" delay={0} label={tr('{0}% of lessons complete', percent)} className="self-center">
        <span className="font-display text-2xl font-semibold leading-none">{percent}%</span>
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{tr('Tick off a lesson')}</p>
        <ul className="mt-2 space-y-1.5">
          {LESSONS.map((lesson, index) => (
            <li key={lesson}>
              <button
                type="button" role="checkbox" aria-checked={done[index]} onClick={() => setDone((list) => list.map((value, i) => (i === index ? !value : value)))}
                className="focus-ring flex w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-sm font-medium transition hover:bg-emerald-50 active:scale-[0.99] dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition', done[index] ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600')}>{done[index] && <Check className="h-3.5 w-3.5" aria-hidden="true" />}</span>
                <span className={cn(done[index] && 'text-slate-500 line-through dark:text-slate-300')}>{lesson}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TeacherPreview() {
  useLanguage();
  const [marks, setMarks] = useState(16);
  const percent = Math.round((marks / 20) * 100);
  return (
    <div>
      <p className="text-sm font-medium">{tr('Mark a submission')}</p>
      <div className="mt-2 rounded-2xl bg-white p-4 dark:bg-slate-900">
        <p className="text-base font-semibold">{tr('Singly linked list in Python')}</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">{tr('Ananya Iyer, Class 11 Science')}</p>
        <div className="mt-4 flex items-end justify-between">
          <p className="font-display text-4xl font-semibold leading-none tabular-nums">{marks}<span className="text-lg text-slate-500 dark:text-slate-300"> / 20</span></p>
          <p aria-live="polite" className="rounded-xl bg-saffron-100 px-3 py-1.5 text-sm font-semibold text-saffron-800 dark:bg-saffron-500/30 dark:text-saffron-50">{tr('Grade {0}', gradeLetter(percent))}</p>
        </div>
        <input type="range" min={0} max={20} value={marks} onChange={(event) => setMarks(Number(event.target.value))} aria-label={tr('Marks out of 20')} className="range mt-3 w-full" style={{ '--fill': `${percent}%` } as React.CSSProperties} />
      </div>
      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{tr('Drag to change the marks. In the portal you can add feedback and save it to the student’s record.')}</p>
    </div>
  );
}

function AdminPreview() {
  useLanguage();
  const [selected, setSelected] = useState(2);
  const chosen = CLASSES[selected];
  return (
    <div>
      <p className="text-sm font-medium">{tr('Compare attendance by class')}</p>
      <div className="mt-2 flex h-40 items-end gap-3 rounded-2xl bg-white p-4 dark:bg-slate-900">
        {CLASSES.map((item, index) => {
          const percent = Math.round((item.here / item.all) * 100);
          return (
            <button key={item.name} type="button" aria-pressed={selected === index} aria-label={tr('{0}, {1}% present', item.name, percent)} onClick={() => setSelected(index)} className="focus-ring group flex h-full flex-1 flex-col justify-end gap-1.5 rounded-lg">
              <span className={cn('block w-full rounded-t-md transition-colors', selected === index ? 'bg-brand-600 dark:bg-brand-400' : 'bg-brand-200 group-hover:bg-brand-300 dark:bg-brand-500/40')} style={{ height: `${percent * 0.82}%` }} />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{item.name.replace('Class ', '')}</span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-slate-600 dark:text-slate-300"><strong className="text-slate-900 dark:text-white">{chosen.name}:</strong>{' '}{tr('{0} of {1} students present in this example.', chosen.here, chosen.all)}</p>
    </div>
  );
}

/** Try-before-you-sign-in preview: one small working task from each portal, using sample data. */
export function PortalPreview() {
  useLanguage();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>('student');
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-3 shadow-card dark:border-slate-700 dark:bg-slate-900 sm:p-4">
      <Tabs
        ariaLabel={tr('Preview a portal')} variant="pill" active={role} onChange={(id) => setRole(id as Role)} className="border-0 !p-0 shadow-none [&>button]:flex-1"
        tabs={[{ id: 'student', label: tr('Student') }, { id: 'teacher', label: tr('Teacher') }, { id: 'admin', label: tr('Admin') }]}
      />
      <div role="tabpanel" id={`panel-${role}`} aria-labelledby={`tab-${role}`} className={cn('paper mt-3 flex min-h-[330px] flex-col justify-center rounded-2xl p-4 transition-colors duration-300 sm:p-6')}>
        {role === 'student' ? <StudentPreview /> : role === 'teacher' ? <TeacherPreview /> : <AdminPreview />}
      </div>
      <Button fullWidth variant="secondary" iconRight={ArrowRight} className="mt-3" onClick={() => navigate(`/login?role=${role}`)}>{tr('Open the {0} portal', tr(role))}</Button>
    </div>
  );
}
