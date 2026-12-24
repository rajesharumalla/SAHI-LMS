import { useEffect, useState } from 'react';
import { AlertTriangle, Award, ClipboardCheck, ListChecks, Timer } from 'lucide-react';
import type { AssignmentWithCourse } from '../../services/assignmentService';
import type { AssignmentStatus } from '../../types';
import { Card } from '../ui/Card';
import { FlowDiagram, type FlowEdge, type FlowPlay } from '../ui/FlowDiagram';
import { ReplayButton } from './ReplayButton';
import { tr, useLanguage } from '../../lib/tr';

type Stage = 'all' | AssignmentStatus;
type Counts = Record<Stage, number>;
type Statuses = Map<string, AssignmentStatus>;

/** Statuses last shown to each teacher, so coming back only plays what moved since. Cleared by a page reload. */
const lastShown = new Map<string, Statuses>();

const statusesOf = (rows: AssignmentWithCourse[]): Statuses => new Map(rows.map((a) => [a.id, a.status]));

/** Papers that moved forward between two readings of the same list, with the counts from before. */
function movesBetween(before: Statuses, rows: AssignmentWithCourse[], delay?: number): FlowPlay | null {
  const handedIn = new Set<string>();
  const marked = new Set<string>();
  const countFrom: Record<string, number> = {};
  rows.forEach((a) => {
    const was = before.get(a.id);
    if (!was || was === a.status) return;
    if ((a.status === 'submitted' || a.status === 'graded') && (was === 'pending' || was === 'overdue')) handedIn.add(`${was}>submitted`);
    if (a.status === 'graded') marked.add('submitted>graded');
  });
  const steps = [[...handedIn], [...marked]].filter((step) => step.length > 0);
  if (steps.length === 0) return null;
  before.forEach((status) => { countFrom[status] = (countFrom[status] ?? 0) + 1; });
  (['pending', 'overdue', 'submitted', 'graded'] as const).forEach((status) => { countFrom[status] ??= 0; });
  return { mode: 'move', steps, countFrom, delay };
}

interface GradingFlowProps {
  owner: string;
  /** Null until the list has loaded. */
  assignments: AssignmentWithCourse[] | null;
  counts: Counts;
  selected: string;
  onSelect: (id: string) => void;
}

/** Every assignment by stage. Papers travel once on first view; after that only real changes move. */
export function GradingFlow({ owner, assignments, counts, selected, onSelect }: GradingFlowProps) {
  useLanguage();
  const [seen, setSeen] = useState<AssignmentWithCourse[] | null>(null);
  const [play, setPlay] = useState<FlowPlay | null>(null);

  const edges: FlowEdge[] = [
    { from: 'all', to: 'pending', active: counts.pending > 0 }, { from: 'all', to: 'overdue', active: counts.overdue > 0 },
    { from: 'pending', to: 'submitted', active: counts.submitted > 0 },
    { from: 'overdue', to: 'submitted', active: Boolean(assignments?.some((a) => a.submission?.late)) },
    { from: 'submitted', to: 'graded', active: counts.graded > 0 },
  ];
  const overview = (delay?: number): FlowPlay | null => {
    const active = edges.filter((e) => e.active).map((e) => `${e.from}>${e.to}`);
    const steps = [active.filter((k) => k.startsWith('all>')), active.filter((k) => k.endsWith('>submitted')), active.filter((k) => k.endsWith('>graded'))];
    const used = steps.filter((step) => step.length > 0);
    return used.length ? { mode: 'journey', steps: used, countFrom: { pending: 0, overdue: 0, submitted: 0, graded: 0 }, delay } : null;
  };

  if (assignments && assignments !== seen) {
    const before = seen ? statusesOf(seen) : lastShown.get(owner);
    setSeen(assignments);
    const next = before ? movesBetween(before, assignments, seen ? 0.25 : undefined) : overview();
    if (next || !seen) setPlay(next);
  }
  useEffect(() => { if (assignments) lastShown.set(owner, statusesOf(assignments)); }, [owner, assignments]);

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.012em] text-slate-900 dark:text-white">{tr('From assigned to graded')}</h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{tr('Select a stage to filter the list below.')}</p>
        </div>
        <ReplayButton onClick={() => setPlay(overview(0.1))} />
      </div>
      <FlowDiagram
        label={tr('Assignment stages')} minColumn={150} selectedId={selected} onSelect={onSelect} edges={edges} travel play={play}
        nodes={[
          { id: 'all', col: 0, row: 0, title: tr('Assigned'), meta: tr('All student assignments'), count: counts.all, state: 'idle', icon: ListChecks },
          { id: 'pending', col: 1, row: 0, title: tr('Awaiting submission'), meta: tr('Still within the due date'), count: counts.pending, state: 'idle', icon: Timer },
          { id: 'overdue', col: 1, row: 1, title: tr('Overdue'), meta: tr('Not submitted in time'), count: counts.overdue, state: counts.overdue > 0 ? 'alert' : 'idle', icon: AlertTriangle },
          { id: 'submitted', col: 2, row: 0, title: tr('Needs grading'), meta: tr('Waiting for marks'), count: counts.submitted, state: counts.submitted > 0 ? 'current' : 'idle', icon: ClipboardCheck },
          { id: 'graded', col: 3, row: 0, title: tr('Graded'), meta: tr('Marks shared with students'), count: counts.graded, state: 'done', icon: Award },
        ]}
      />
    </Card>
  );
}
