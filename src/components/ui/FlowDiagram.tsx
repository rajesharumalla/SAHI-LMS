import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check, Clock, Lock, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

export type FlowState = 'done' | 'current' | 'upcoming' | 'alert' | 'late' | 'idle';

export interface FlowNode {
  id: string;
  /** Zero-based position in the wide layout. */
  col: number;
  row: number;
  title: string;
  meta?: string;
  /** Small line above the title, for example who does this step. */
  kicker?: string;
  /** Large figure for flows that count records. */
  count?: number;
  /** A figure inside `meta` that counts up when the step is reached during a `play`. */
  metaCount?: { value: number; text: (value: number) => string };
  state: FlowState;
  icon?: LucideIcon;
}

export interface FlowEdge {
  from: string;
  to: string;
  /** The step has been reached: the connector is drawn in the accent colour. */
  active?: boolean;
}

/** One run of papers travelling along the connectors. A new object starts a new run. */
export interface FlowPlay {
  /** Connectors (`from>to`) in the order they are travelled. Those in one step move together. */
  steps: string[][];
  /** `journey` reveals each step as it is reached. `move` keeps the chart as it is and only carries counts across. */
  mode: 'journey' | 'move';
  /** Counts to show until the paper leaves (source) or arrives (target). */
  countFrom?: Record<string, number>;
  /** Seconds to wait once the chart is on screen. */
  delay?: number;
}

interface FlowDiagramProps {
  label: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** Optional heading above each column. */
  columns?: Array<{ title: string; meta?: string }>;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Narrowest a column may get before the diagram stacks vertically. */
  minColumn?: number;
  /** Adds room between steps for travelling papers, and a soft highlight on the current step. */
  travel?: boolean;
  play?: FlowPlay | null;
  onPlayEnd?: () => void;
  /** Scrolls the chart into view when a new run starts after the first one, for changes made further down the page. */
  follow?: boolean;
  className?: string;
}

interface Box { x: number; y: number; w: number; h: number }

const GAP = 40;
const TRAVEL_GAP = 68;
const RAIL = 28;
const EASE = [0.22, 1, 0.36, 1] as const;

const STATE_LABEL: Record<FlowState, string> = {
  done: 'completed', current: 'current step', upcoming: 'not reached yet', alert: 'needs attention', late: 'deadline missed', idle: '',
};

const NODE_TONE: Record<FlowState, string> = {
  done: 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800',
  current: 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/20',
  upcoming: 'border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900',
  alert: 'border-rose-300 bg-rose-50 dark:border-rose-500/50 dark:bg-rose-500/10',
  late: 'border-amber-300 bg-amber-50 dark:border-amber-500/50 dark:bg-[#2a251d]',
  idle: 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800',
};

const MARK_TONE: Record<FlowState, string> = {
  done: 'bg-emerald-600 text-white',
  current: 'bg-brand-600 text-white',
  upcoming: 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  alert: 'bg-rose-600 text-white',
  late: 'bg-amber-700 text-white',
  idle: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200',
};

function StateMark({ state, icon: Icon, draw = false, plain = false }: { state: FlowState; icon?: LucideIcon; draw?: boolean; plain?: boolean }) {
  const Glyph = plain ? null : Icon ?? (state === 'done' ? Check : state === 'late' ? Clock : state === 'alert' ? AlertTriangle : state === 'upcoming' ? Lock : null);
  return (
    <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200', MARK_TONE[state])} aria-hidden="true">
      {draw && Glyph === Check ? (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <motion.path d="M4 12l5 5L20 6" pathLength={1} strokeDasharray="1 1" initial={{ strokeDashoffset: 1 }} animate={{ strokeDashoffset: 0 }} transition={{ duration: 0.35, delay: 0.08, ease: EASE }} />
        </svg>
      ) : Glyph ? <Glyph className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full bg-current" />}
    </span>
  );
}

/** Counts to `value` when it changes. Screen readers only ever get `final`. */
function Tally({ value, start, text = String, final }: { value: number; start: number; text?: (value: number) => string; final: string }) {
  const shown = useRef(start);
  const [now, setNow] = useState(start);
  useEffect(() => {
    if (shown.current === value) { setNow(value); return undefined; }
    const run = animate(shown.current, value, {
      duration: Math.min(0.6, 0.25 + Math.abs(value - shown.current) * 0.04), ease: 'easeOut',
      onUpdate: (v) => { shown.current = v; setNow(Math.round(v)); },
      onComplete: () => { shown.current = value; setNow(value); },
    });
    return () => run.stop();
  }, [value]);
  return <><span aria-hidden="true">{text(now)}</span><span className="sr-only">{final}</span></>;
}

/** The travelling sheet of paper, centred on 0,0. */
function Paper() {
  return (
    <>
      <path d="M-8,-9 a2,2 0 0 1 2,-2 H3 L8,-6 V9 a2,2 0 0 1 -2,2 H-6 a2,2 0 0 1 -2,-2 Z" className="fill-white stroke-brand-600 dark:fill-slate-800 dark:stroke-brand-300" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M3,-11 V-6 H8 M-4,-1 H4 M-4,3 H4 M-4,7 H1" className="stroke-brand-600 dark:stroke-brand-300" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
}

/** Horizontal-first elbow with rounded corners. */
function elbow(x1: number, y1: number, x2: number, y2: number, midX: number): string {
  if (Math.abs(y1 - y2) < 1) return `M${x1},${y1} H${x2}`;
  const dir = y2 > y1 ? 1 : -1;
  const out = midX > x1 ? 1 : -1;
  const inn = x2 > midX ? 1 : -1;
  const r = Math.min(8, Math.abs(y2 - y1) / 2, Math.abs(midX - x1), Math.abs(x2 - midX));
  return `M${x1},${y1} H${midX - out * r} Q${midX},${y1} ${midX},${y1 + dir * r} V${y2 - dir * r} Q${midX},${y2} ${midX + inn * r},${y2} H${x2}`;
}

/**
 * Clickable flow chart. Nodes are real buttons in a list (Tab or arrow keys), connectors are
 * measured SVG paths that draw in once when a step becomes active. Wide containers lay the
 * nodes out by column and row; narrow ones stack them in reading order.
 */
export function FlowDiagram({
  label, nodes, edges, columns, selectedId, onSelect, minColumn = 160, travel = false, play = null, onPlayEnd, follow = false, className,
}: FlowDiagramProps) {
  useLanguage();
  const reduced = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const items = useRef(new Map<string, HTMLLIElement>());
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [stacked, setStacked] = useState(false);
  const gap = travel ? TRAVEL_GAP : GAP;

  // `phase` counts through a run: 2k waits before step k, 2k + 1 travels it, 2k + 2 has arrived. Null is the finished chart.
  const [run, setRun] = useState<{ play: FlowPlay | null; phase: number | null }>({ play, phase: play && !reduced ? 0 : null });
  if (run.play !== play) setRun({ play, phase: play && !reduced ? 0 : null });
  const phase = run.play === play ? run.phase : play && !reduced ? 0 : null;
  const tracks = useRef(new Map<string, SVGPathElement>());
  const fills = useRef(new Map<string, SVGPathElement>());
  const papers = useRef(new Map<string, SVGGElement>());
  const finish = useRef(onPlayEnd);
  finish.current = onPlayEnd;
  const firstPlay = useRef(play);

  useEffect(() => {
    const el = wrap.current;
    if (!play || !el) return undefined;
    if (reduced) { setRun({ play, phase: null }); finish.current?.(); return undefined; }
    let live = true;
    let travelling: { stop: () => void } | undefined;
    let timer = 0;
    const wait = (seconds: number) => new Promise<void>((done) => { timer = window.setTimeout(done, seconds * 1000); });
    const start = async () => {
      await wait(play.delay ?? 0.25);
      for (let k = 0; k < play.steps.length && live; k += 1) {
        setRun({ play, phase: 2 * k + 1 });
        const step = play.steps[k];
        await new Promise<void>((done) => {
          travelling = animate(0, 1, {
            duration: play.steps.length === 1 ? 0.9 : 0.6, ease: [0.4, 0, 0.55, 1], onComplete: done,
            onUpdate: (p) => step.forEach((key) => {
              const track = tracks.current.get(key);
              if (!track) return;
              const point = track.getPointAtLength(track.getTotalLength() * p);
              const paper = papers.current.get(key);
              paper?.setAttribute('transform', `translate(${point.x} ${point.y})`);
              if (paper) paper.style.opacity = String(Math.min(1, p / 0.12, (1 - p) / 0.12));
              const fill = fills.current.get(key);
              if (fill && play.mode === 'journey') fill.style.strokeDashoffset = String(1 - p);
            }),
          });
        });
        if (!live) return;
        setRun({ play, phase: 2 * k + 2 });
        await wait(k === play.steps.length - 1 ? 0.5 : 0.16);
      }
      if (!live) return;
      setRun({ play, phase: null });
      finish.current?.();
    };
    // The run waits until the whole chart can be seen. If only part of it is in view, it starts after a short pause.
    let settle = 0;
    const begin = () => { observer.disconnect(); window.clearTimeout(settle); void start(); };
    const observer = new IntersectionObserver(([entry]) => {
      const share = entry.intersectionRect.height / Math.max(1, Math.min(entry.boundingClientRect.height, window.innerHeight * 0.8));
      if (share >= 0.95) begin();
      else if (share >= 0.3) settle ||= window.setTimeout(begin, 2200);
      else { window.clearTimeout(settle); settle = 0; }
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
    observer.observe(el);
    // Dialogs lock scrolling until they have closed.
    const bringIn = follow && play !== firstPlay.current ? window.setTimeout(() => {
      const { top, bottom } = el.getBoundingClientRect();
      if (top < 80 || bottom > window.innerHeight) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 350) : 0;
    return () => { live = false; window.clearTimeout(bringIn); window.clearTimeout(settle); observer.disconnect(); travelling?.stop(); window.clearTimeout(timer); };
  }, [play, reduced, follow]);

  const steps = play && !reduced ? play.steps : [];
  const stepOf = (key: string) => steps.findIndex((step) => step.includes(key));
  /** Step at which a paper arrives at (or leaves) a node. -1 when this run does not touch it. */
  const arrival = (id: string) => steps.findIndex((step) => step.some((key) => key.endsWith(`>${id}`)));
  const departure = (id: string) => steps.findIndex((step) => step.some((key) => key.startsWith(`${id}>`)));

  const colCount = Math.max(...nodes.map((n) => n.col), 0) + 1;
  const ordered = useMemo(() => [...nodes].sort((a, b) => a.col - b.col || a.row - b.row), [nodes]);

  const measure = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    setStacked(el.clientWidth < colCount * minColumn + (colCount - 1) * gap);
    const next: Record<string, Box> = {};
    items.current.forEach((li, id) => { next[id] = { x: li.offsetLeft, y: li.offsetTop, w: li.offsetWidth, h: li.offsetHeight }; });
    setBoxes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [colCount, minColumn, gap]);

  useLayoutEffect(() => { measure(); }, [measure, stacked, nodes]);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    items.current.forEach((li) => observer.observe(li));
    return () => observer.disconnect();
  }, [measure, nodes.length]);

  const linear = useMemo(() => edges.every((e) => {
    const from = ordered.findIndex((n) => n.id === e.from);
    return ordered[from + 1]?.id === e.to;
  }), [edges, ordered]);

  const paths = edges.flatMap((edge) => {
    const a = boxes[edge.from];
    const b = boxes[edge.to];
    if (!a || !b) return [];
    const from = nodes.find((n) => n.id === edge.from);
    const to = nodes.find((n) => n.id === edge.to);
    let d: string;
    let head: string;
    const downwards = stacked ? linear : from?.col === to?.col;
    if (downwards) {
      const x = stacked ? a.x + 24 : a.x + a.w / 2;
      d = `M${x},${a.y + a.h} V${b.y - 2}`;
      head = `M${x - 4},${b.y - 7} L${x},${b.y - 2} L${x + 4},${b.y - 7}`;
    } else if (stacked) {
      // Branches share a rail on the left so no connector crosses a node.
      const y1 = a.y + a.h / 2 + 6;
      const y2 = b.y + b.h / 2 - 6;
      d = elbow(a.x, y1, b.x - 2, y2, a.x - RAIL / 2);
      head = `M${b.x - 7},${y2 - 4} L${b.x - 2},${y2} L${b.x - 7},${y2 + 4}`;
    } else {
      const y1 = a.y + a.h / 2;
      const y2 = b.y + b.h / 2;
      d = elbow(a.x + a.w, y1, b.x - 2, y2, b.x - gap / 2);
      head = `M${b.x - 7},${y2 - 4} L${b.x - 2},${y2} L${b.x - 7},${y2 + 4}`;
    }
    const key = `${edge.from}>${edge.to}`;
    const step = stepOf(key);
    return [{
      key, d, head, active: Boolean(edge.active),
      travelling: phase !== null && phase === 2 * step + 1,
      filled: phase === null || step < 0 || play?.mode === 'move' || phase >= 2 * step + 2,
    }];
  });

  const handleKey = (event: KeyboardEvent<HTMLOListElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : step ? index + step : -1;
    if (!buttons[target]) return;
    event.preventDefault();
    buttons[target].focus();
  };

  const rowOffset = columns ? 2 : 1;

  return (
    <div ref={wrap} className={cn('relative', className)}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        {/* Active paths last so a shared stretch shows the accent. */}
        {paths.map((p) => (
          <g key={p.key} className="stroke-slate-300 dark:stroke-slate-600" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path ref={(el) => { if (el) tracks.current.set(p.key, el); else tracks.current.delete(p.key); }} d={p.d} /><path d={p.head} />
          </g>
        ))}
        {paths.filter((p) => p.active).map((p) => (
          <g key={p.key} className="stroke-brand-600 dark:stroke-brand-400" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {travel ? (
              <>
                <path data-flow-active ref={(el) => { if (el) fills.current.set(p.key, el); else fills.current.delete(p.key); }} d={p.d} pathLength={1} strokeDasharray="1 1" style={{ strokeDashoffset: p.filled ? 0 : 1 }} />
                <path d={p.head} className="transition-opacity duration-200" style={{ opacity: p.filled ? 1 : 0 }} />
              </>
            ) : (
              <>
                <motion.path data-flow-active d={p.d} pathLength={1} strokeDasharray="1 1" initial={reduced ? false : { strokeDashoffset: 1 }} animate={{ strokeDashoffset: 0 }} transition={{ duration: 0.6, ease: EASE }} />
                <motion.path d={p.head} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, delay: reduced ? 0 : 0.5 }} />
              </>
            )}
          </g>
        ))}
        {/* Papers sit under the steps, so they slip behind one card and out of the next. */}
        {paths.filter((p) => p.travelling).map((p) => (
          <g key={p.key} data-flow-paper ref={(el) => { if (el) papers.current.set(p.key, el); else papers.current.delete(p.key); }} style={{ opacity: 0 }}><Paper /></g>
        ))}
      </svg>

      <ol
        aria-label={label}
        onKeyDown={handleKey}
        className={cn('relative', stacked ? cn('flex flex-col', travel ? 'gap-11' : 'gap-5', !linear && 'pl-7') : 'grid gap-y-5')}
        style={stacked ? undefined : { gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`, columnGap: gap }}
      >
        {!stacked && columns?.map((c, i) => (
          <li key={`head-${c.title}`} className="text-sm" style={{ gridColumn: i + 1, gridRow: 1 }}>
            <span className="block font-medium text-slate-900 dark:text-white">{c.title}</span>
            {c.meta && <span className="block text-xs text-slate-600 dark:text-slate-300">{c.meta}</span>}
          </li>
        ))}
        {ordered.map((n, index) => {
          const heading = stacked && columns && ordered[index - 1]?.col !== n.col ? columns[n.col] : undefined;
          const arrives = arrival(n.id);
          const leaves = departure(n.id);
          const waiting = phase !== null && play?.mode === 'journey' && arrives >= 0 && phase < 2 * arrives + 2;
          const look: FlowState = waiting ? 'upcoming' : n.state;
          const before = play?.countFrom?.[n.id];
          const moved = phase === null || (arrives >= 0 ? phase >= 2 * arrives + 2 : leaves < 0 || phase >= 2 * leaves + 1);
          const reveal = cn(travel && !waiting && 'transition-opacity duration-300', waiting && 'opacity-0');
          return [
            heading && (
              <li key={`head-${n.col}`} className="relative z-10 bg-[#fcfdff] py-1 text-sm dark:bg-slate-900">
                <span className="font-medium text-slate-900 dark:text-white">{heading.title}</span>
                {heading.meta && <span className="ml-2 text-xs text-slate-600 dark:text-slate-300">{heading.meta}</span>}
              </li>
            ),
            <li
              key={n.id} className={travel ? 'relative' : undefined}
              ref={(el) => { if (el) items.current.set(n.id, el); else items.current.delete(n.id); }}
              style={stacked ? undefined : { gridColumn: n.col + 1, gridRow: n.row + rowOffset }}
            >
              {travel && n.state === 'current' && !waiting && (
                <motion.span
                  key={`now-${play?.steps.length ?? 0}`} aria-hidden="true" className="pointer-events-none absolute -inset-[3px] rounded-[14px] border-[3px] border-brand-500/40 dark:border-brand-400/40"
                  initial={{ opacity: reduced ? 0.5 : 0 }} animate={{ opacity: reduced ? 0.5 : [0, 1, 0.3, 1, 0.5] }} transition={{ duration: reduced ? 0 : 4.8, ease: 'easeInOut' }}
                />
              )}
              <button
                type="button"
                onClick={() => onSelect?.(n.id)}
                aria-current={n.state === 'current' ? 'step' : undefined}
                aria-pressed={selectedId === undefined ? undefined : selectedId === n.id}
                className={cn(
                  'focus-ring flex h-full min-h-[64px] w-full items-start gap-3 rounded-xl border p-3 text-left transition-[background-color,border-color,box-shadow] hover:border-brand-500 dark:hover:border-brand-400',
                  travel ? 'relative duration-300' : 'duration-200',
                  NODE_TONE[look],
                  selectedId === n.id && !waiting && 'border-solid border-brand-600 shadow-[0_0_0_1px_#1c66b4] dark:border-brand-300 dark:shadow-[0_0_0_1px_#9abfe2]',
                )}
              >
                <StateMark state={look} icon={n.icon} plain={waiting && play?.countFrom === undefined} draw={arrives >= 0 && !waiting && play?.mode === 'journey'} />
                <span className="min-w-0 flex-1">
                  {n.kicker && <span className="block text-xs text-slate-600 dark:text-slate-300">{n.kicker}</span>}
                  {n.count !== undefined && <span className={cn('block text-2xl font-semibold leading-none tabular-nums text-slate-900 dark:text-white', reveal)}>
                    {before === undefined ? n.count : <Tally value={moved ? n.count : before} start={before} final={String(n.count)} />}
                  </span>}
                  <span className={cn('block text-sm font-medium leading-snug text-slate-900 dark:text-white', n.count !== undefined && 'mt-1.5')}>{n.title}</span>
                  {n.meta && <span className={cn('mt-0.5 block text-xs leading-snug text-slate-600 dark:text-slate-300', reveal)}>
                    {n.metaCount && arrives >= 0 ? <Tally value={waiting ? 0 : n.metaCount.value} start={phase === null ? n.metaCount.value : 0} text={n.metaCount.text} final={n.meta} /> : n.meta}
                  </span>}
                  {STATE_LABEL[n.state] && <span className="sr-only">, {tr(STATE_LABEL[n.state])}</span>}
                </span>
              </button>
            </li>,
          ];
        })}
      </ol>
    </div>
  );
}
