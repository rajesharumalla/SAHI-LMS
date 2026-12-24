import { useEffect, useState } from 'react';
import type { AssignmentWithCourse } from '../../services/assignmentService';
import { Clock, Inbox } from 'lucide-react';
import { cn, formatDate, formatDateTime } from '../../lib/utils';
import { Card } from '../ui/Card';
import { FlowDiagram, type FlowNode, type FlowPlay, type FlowState } from '../ui/FlowDiagram';
import { ReplayButton } from './ReplayButton';
import { tr, useLanguage } from '../../lib/tr';

type Step = 'assigned' | 'due' | 'submitted' | 'graded';

const STEPS: Step[] = ['assigned', 'due', 'submitted', 'graded'];

/** Stage last shown for each assignment, so coming back to a page only plays what is new. Cleared by a page reload. */
const lastShown = new Map<string, Step>();

/** The run from one stage to another, or null when nothing moved forward. */
function journey(from: Step, to: Step, delay?: number): FlowPlay | null {
  const path = STEPS.slice(STEPS.indexOf(from), STEPS.indexOf(to) + 1);
  if (path.length < 2) return null;
  return { mode: 'journey', delay, steps: path.slice(1).map((id, i) => [`${path[i]}>${id}`]) };
}

/** One assignment from assigned to graded, read from the assignment record. */
export function AssignmentFlow({ assignment: a, className }: { assignment: AssignmentWithCourse; className?: string }) {
  useLanguage();
  const handedIn = a.status === 'submitted' || a.status === 'graded';
  const currentStep: Step = a.status === 'graded' ? 'graded' : a.status === 'submitted' ? 'submitted' : 'due';
  const [selected, setSelected] = useState<Step>(currentStep);
  const [shown, setShown] = useState({ id: a.id, step: currentStep });
  const [play, setPlay] = useState(() => journey(lastShown.get(a.id) ?? 'assigned', currentStep));
  const [playing, setPlaying] = useState(play !== null);
  if (shown.id !== a.id || shown.step !== currentStep) {
    // A real change plays only its own step, after the confirmation dialog has closed.
    const next = shown.id === a.id ? journey(shown.step, currentStep, 0.5) : journey(lastShown.get(a.id) ?? 'assigned', currentStep);
    setShown({ id: a.id, step: currentStep });
    setSelected(currentStep);
    setPlay(next);
    setPlaying(next !== null);
  }
  useEffect(() => { lastShown.set(a.id, currentStep); }, [a.id, currentStep]);
  const replay = () => { setSelected(currentStep); setPlay(journey('assigned', currentStep, 0.1)); setPlaying(true); };

  const step = (id: Step, col: number, title: string, meta: string, state: FlowState, more?: Partial<FlowNode>): FlowNode => ({ id, col, row: 0, title, meta, state, ...more });
  const nodes = [
    step('assigned', 0, tr('Assigned'), formatDate(a.createdAt), 'done'),
    step('due', 1, a.status === 'overdue' ? tr('Overdue') : tr('Due date'), formatDate(a.dueDate), handedIn ? (a.submission?.late ? 'late' : 'done') : a.status === 'overdue' ? 'alert' : 'current', { icon: a.status === 'pending' ? Clock : undefined }),
    step('submitted', 2, tr('Submitted'), a.submission ? `${formatDate(a.submission.submittedAt)}${a.submission.late ? tr(', late') : ''}` : tr('Not submitted yet'), a.status === 'graded' ? 'done' : a.status === 'submitted' ? 'current' : 'upcoming', { icon: a.status === 'submitted' ? Inbox : undefined }),
    step('graded', 3, tr('Graded'), a.grade ? tr('{0} of {1} marks', a.grade.marksObtained, a.maxMarks) : tr('No marks yet'), a.status === 'graded' ? 'done' : 'upcoming', a.grade ? { metaCount: { value: a.grade.marksObtained, text: (n) => tr('{0} of {1} marks', n, a.maxMarks) } } : undefined),
  ];

  const detail: Record<Step, string> = {
    assigned: tr('{0} set this for {1}. It carries {2} marks.', a.teacherName, a.className, a.maxMarks),
    due: handedIn ? tr('The deadline was {0}.', formatDateTime(a.dueDate)) : a.status === 'overdue' ? tr('The deadline was {0}. You can still submit, and it will be marked late.', formatDateTime(a.dueDate)) : tr('Submit one file ({0}) by {1}.', a.fileTypes.join(', '), formatDateTime(a.dueDate)),
    submitted: a.submission ? tr('{0} was submitted on {1}{2}.', a.submission.fileName, formatDateTime(a.submission.submittedAt), a.submission.late ? tr(', after the deadline') : '') : tr('Your file will appear here once you submit it.'),
    graded: a.grade ? tr('{0} gave {1} of {2} marks.', a.teacherName, a.grade.marksObtained, a.maxMarks) : a.status === 'submitted' ? tr('Waiting for {0} to mark it.', a.teacherName) : tr('Marks appear here after your teacher grades the submission.'),
  };

  return (
    <Card className={className}>
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-[-0.012em] text-slate-900 dark:text-white">{tr('Progress')}</h2>
          <ReplayButton onClick={replay} />
        </div>
        <FlowDiagram
          label={tr('Assignment progress')} nodes={nodes} minColumn={140}
          selectedId={selected} onSelect={(id) => { setSelected(id as Step); setPlaying(false); }}
          travel follow play={play} onPlayEnd={() => setPlaying(false)}
          edges={[
            { from: 'assigned', to: 'due', active: true },
            { from: 'due', to: 'submitted', active: handedIn },
            { from: 'submitted', to: 'graded', active: a.status === 'graded' },
          ]}
        />
        {/* Kept from view, not from screen readers, until the paper arrives, so the mark is not given away early. */}
        <p aria-live="polite" className={cn('mt-4 text-sm leading-relaxed text-slate-600 transition-opacity duration-300 dark:text-slate-300', playing && 'opacity-0')}>
          {detail[selected]}{' '}
          {selected === 'due' && !handedIn && <a href="#assignment-work" className="focus-ring rounded font-medium text-brand-600 hover:underline dark:text-brand-300">{tr('Go to submission')}</a>}
        </p>
      </div>
    </Card>
  );
}
