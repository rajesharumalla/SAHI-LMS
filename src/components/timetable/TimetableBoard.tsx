import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, CalendarOff, ChevronLeft, ChevronRight, MapPin, TriangleAlert, UserRound, Users,
} from 'lucide-react';
import type { SchoolEvent } from '../../types';
import type { EnrichedSlot } from '../../services/courseService';
import { DAY_ORDER } from '../../services/courseService';
import { useNow } from '../../hooks/useNow';
import {
  addDays, dayKey, findClashes, formatDay, formatDuration, formatMinutes, formatRange, minutesOf, mondayOf, placeSlots, planDay, whereWeAre, formatDates,
  type DayPlan, type Occurrence,
} from '../../lib/timetable';
import { COURSE_GRADIENTS, COURSE_SOFT_BG, cn, timeToMinutes } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { tr, useLanguage } from '../../lib/tr';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';

/** Height of one hour in the week view. A 45 minute class has room for its name, time, room and person. */
const HOUR = 128;
/** The week grid needs this much width. Below it, the week is listed day by day instead of squeezed. */
const GRID_WIDTH = 820;

type Phase = 'done' | 'now' | 'next' | 'later';

export interface TimetableBoardProps {
  slots: EnrichedSlot[];
  events: SchoolEvent[];
  /** Students see who teaches a class. Teachers and the office see which class it is. */
  person: 'teacher' | 'class';
  /** Whose timetable this is, printed at the top of the paper copy. */
  owner: string;
  /** Page that belongs to a class, when one exists. */
  linkFor?: (slot: EnrichedSlot) => { to: string; label: string } | null;
  /** Shows the "now and next" panel above the timetable. */
  overview?: boolean;
  heading?: ReactNode;
}

function personOf(slot: EnrichedSlot, person: TimetableBoardProps['person']) {
  return person === 'teacher' ? slot.teacherName : slot.className;
}

function PhaseTag({ phase }: { phase: Phase }) {
  if (phase === 'now') return <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold leading-4 text-white">{tr('Now')}</span>;
  if (phase === 'next') return <span className="shrink-0 rounded-full border border-brand-600 px-2 text-xs font-semibold leading-[18px] text-brand-700 dark:border-brand-300 dark:text-brand-200">{tr('Next')}</span>;
  return null;
}

/* -------------------------------- Now and next ------------------------------- */

function NowPanel({ slots, events, person, now, onOpen }: Pick<TimetableBoardProps, 'slots' | 'events' | 'person'> & { now: Date; onOpen: (o: Occurrence) => void }) {
  const { today, current, next, minutes } = whereWeAre(slots, events, now);
  const upcoming = next[0] ?? null;
  const daysAway = upcoming ? Math.round((addDays(upcoming.plan.date, 0).getTime() - addDays(now, 0).getTime()) / 86400000) : 0;
  const startsIn = upcoming && daysAway === 0 ? timeToMinutes(upcoming.slot.start) - minutes : null;
  const weekMinutes = slots.reduce((sum, s) => sum + Math.max(0, timeToMinutes(s.end) - timeToMinutes(s.start)), 0);

  const heading = today.holiday ? tr('School is closed today')
    : today.slots.length === 0 ? tr('No classes today')
      : startsIn === null ? tr('Classes are finished for today')
        : minutes < timeToMinutes(today.slots[0].start) ? tr('Classes have not started yet')
          : tr('Between classes');

  const when = !upcoming ? '' : daysAway === 0 ? tr('in {0}', formatDuration(startsIn ?? 0))
    : daysAway === 1 ? tr('Tomorrow') : formatDay(upcoming.plan.date, { weekday: 'long', day: 'numeric', month: 'short' });

  const facts: Array<[string, string]> = [
    [tr('Classes today'), String(today.slots.length)],
    [tr('Periods per week'), String(slots.length)],
    [tr('Class time / week'), formatDuration(weekMinutes)],
    [tr('Subjects'), String(new Set(slots.map((s) => s.courseId)).size)],
  ];

  return (
    <section aria-label={tr('Now and next')} className="paper mb-5 rounded-3xl">
      <div className="grid md:grid-cols-2">
        <div className="p-5 sm:p-7">
          <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">
            {formatDay(now, { weekday: 'long', day: 'numeric', month: 'long' })} · <time>{formatMinutes(minutes)}</time>
          </p>
          {current.length === 0 ? (
            <>
              <h2 className="mt-2 text-[22px] font-semibold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white sm:text-[26px]">{heading}</h2>
              {today.holiday && <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{today.holiday.title}</p>}
            </>
          ) : current.map((slot) => {
            const start = timeToMinutes(slot.start);
            const end = timeToMinutes(slot.end);
            return (
              <div key={slot.id} className="mt-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-slate-900 dark:text-white sm:text-[26px]">
                    <button type="button" onClick={() => onOpen({ slot, plan: today })} className="focus-ring rounded-lg text-left hover:text-brand-700 dark:hover:text-brand-200">{slot.courseTitle}</button>
                  </h2>
                  <PhaseTag phase="now" />
                </div>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{slot.room} · {personOf(slot, person)}</p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--track)]" aria-hidden="true">
                  <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${((minutes - start) / (end - start)) * 100}%` }} />
                </div>
                <p className="mt-2 flex justify-between gap-3 text-[13px] tabular-nums text-slate-600 dark:text-slate-300">
                  <span>{formatRange(slot)}</span><span>{tr('{0} left', formatDuration(end - minutes))}</span>
                </p>
              </div>
            );
          })}
        </div>
        <div className="border-t border-[color:var(--hairline)] p-5 sm:p-7 md:border-l md:border-t-0">
          <p className="text-[13px] font-medium text-slate-600 dark:text-slate-300">{tr('Next class')}{when && ` · ${when}`}</p>
          {!upcoming ? (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{tr('No upcoming class was found in the next six weeks.')}</p>
          ) : next.map(({ slot, plan }) => (
            <div key={slot.id} className="mt-2">
              <h2 className="text-lg font-semibold leading-snug tracking-[-0.012em] text-slate-900 dark:text-white">
                <button type="button" onClick={() => onOpen({ slot, plan })} className="focus-ring rounded-lg text-left hover:text-brand-700 dark:hover:text-brand-200">{slot.courseTitle}</button>
              </h2>
              <p className="mt-1.5 text-sm tabular-nums text-slate-600 dark:text-slate-300">{formatRange(slot)}</p>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">{slot.room} · {personOf(slot, person)}</p>
            </div>
          ))}
        </div>
      </div>
      <dl className="grid grid-cols-2 border-t border-[color:var(--hairline)] sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse px-5 py-3.5 sm:px-7 sm:py-4">
            <dt className="text-xs text-slate-600 dark:text-slate-300">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums tracking-[-0.012em] text-slate-900 dark:text-white">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------------------------------- Week grid --------------------------------- */

interface ViewProps {
  days: DayPlan[];
  person: TimetableBoardProps['person'];
  now: Date;
  phaseOf: (plan: DayPlan, slot: EnrichedSlot) => Phase;
  clashing: Set<string>;
  onOpen: (o: Occurrence) => void;
}

function EmptyDay({ plan, className }: { plan: DayPlan; className?: string }) {
  return (
    <div className={cn('text-xs leading-relaxed text-slate-600 dark:text-slate-300', className)}>
      {plan.holiday ? (
        <>
          <p className="font-medium text-slate-800 dark:text-slate-100">{tr('School holiday')}</p>
          {plan.paused > 0 && <p className="mt-0.5">{plan.paused === 1 ? tr('1 usual class does not run') : tr('{0} usual classes do not run', plan.paused)}</p>}
        </>
      ) : <p>{tr('No classes')}</p>}
    </div>
  );
}

function WeekGrid({ days, person, now, phaseOf, clashing, onOpen, bounds }: ViewProps & { bounds: [number, number] }) {
  const [from, to] = bounds;
  const y = (minutes: number) => ((minutes - from) / 60) * HOUR;
  const minutes = minutesOf(now);
  const todayKey = dayKey(now);
  const showNow = days.some((d) => d.key === todayKey) && minutes >= from && minutes <= to;
  const anyEvent = days.some((d) => d.events.length > 0);
  const placed = days.map((d) => placeSlots(d.slots));
  // Days without classes give some of their width to the days that need it.
  const columns = placed.map((list) => {
    const lanes = Math.max(0, ...list.map((p) => p.lanes));
    return `minmax(0, ${lanes === 0 ? 0.7 : lanes === 1 ? 1 : lanes * 0.8}fr)`;
  });
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60);
  const header = cn('sticky top-16 z-20 border-b border-[color:var(--hairline)] bg-white px-2.5 dark:bg-slate-900', anyEvent ? 'h-[104px]' : 'h-[62px]');

  return (
    <div className="grid" style={{ gridTemplateColumns: `72px ${columns.join(' ')}` }}>
      <div aria-hidden="true">
        <div className={header} />
        <div className="relative mt-4" style={{ height: y(to) + 12 }}>
          {hours.map((h) => !(showNow && Math.abs(h - minutes) < 9) && (
            <span key={h} className="absolute right-3 -translate-y-1/2 whitespace-nowrap text-xs tabular-nums text-slate-600 dark:text-slate-300" style={{ top: y(h) }}>{formatMinutes(h).replace(':00', '')}</span>
          ))}
          {showNow && <span data-now className="absolute right-1.5 -translate-y-1/2 whitespace-nowrap rounded-full bg-brand-600 px-1.5 text-xs font-semibold leading-5 tabular-nums text-white" style={{ top: y(minutes) }}>{formatMinutes(minutes).replace(/ [AP]M/, '')}</span>}
        </div>
      </div>
      {days.map((plan, i) => {
        const isToday = plan.key === todayKey;
        return (
          <section key={plan.key} aria-label={formatDay(plan.date, { weekday: 'long', day: 'numeric', month: 'long' })} className="flex flex-col border-l border-[color:var(--hairline)]">
            <header className={cn(header, 'pt-2.5')}>
              <div className="flex h-8 flex-wrap items-baseline gap-x-2 overflow-hidden" aria-current={isToday ? 'date' : undefined}>
                <span className={cn('text-[13px] font-medium', isToday ? 'text-brand-700 dark:text-brand-200' : 'text-slate-600 dark:text-slate-300')}>{tr(plan.name.slice(0, 3))}</span>
                <span className={cn('text-lg font-semibold tabular-nums', isToday ? 'inline-flex h-8 min-w-[32px] items-center justify-center rounded-full bg-brand-600 px-1.5 text-white' : 'leading-8 text-slate-900 dark:text-white')}>{plan.date.getDate()}</span>
                {isToday && <span className="text-xs font-medium leading-8 text-brand-700 dark:text-brand-200">{tr('Today')}</span>}
              </div>
              {plan.events.length > 0 && <p className="mt-0.5 line-clamp-3 text-xs leading-4 text-slate-700 dark:text-slate-200" title={plan.events.map((e) => e.title).join(', ')}>{plan.events.map((e) => e.title).join(', ')}</p>}
            </header>
            <div className={cn('flex-1 pt-4', isToday && 'bg-brand-50/60 dark:bg-brand-500/[0.07]')}>
              <div className="relative" style={{ height: y(to) + 12, backgroundImage: 'linear-gradient(var(--hairline) 1px, transparent 1px)', backgroundSize: `100% ${HOUR}px` }}>
                {plan.slots.length === 0 && <EmptyDay plan={plan} className="px-2.5 pt-3" />}
                {plan.slots.length > 0 && placed[i].map((p, n) => {
                  const next = placed[i][n + 1];
                  const reached = Math.max(...placed[i].slice(0, n + 1).map((q) => timeToMinutes(q.slot.end)));
                  const gap = next ? timeToMinutes(next.slot.start) - reached : 0;
                  return gap >= 45 && <p key={`gap-${p.slot.id}`} className="absolute inset-x-0 -translate-y-1/2 text-center text-xs text-slate-600 dark:text-slate-300" style={{ top: y(reached + gap / 2) }}><span className="bg-white px-1.5 dark:bg-slate-900">{tr('{0} free', formatDuration(gap))}</span></p>;
                })}
                {showNow && <div aria-hidden="true" className={cn('pointer-events-none absolute inset-x-0 h-px', isToday ? 'bg-brand-600 dark:bg-brand-300' : 'bg-brand-600/25 dark:bg-brand-300/25')} style={{ top: y(minutes) }} />}
                <ul>
                  {placed[i].map(({ slot, lane, lanes }) => {
                    const phase = phaseOf(plan, slot);
                    const start = timeToMinutes(slot.start);
                    const height = Math.max(44, y(timeToMinutes(slot.end)) - y(start) - 2);
                    return (
                      <li key={slot.id} className="absolute px-1" style={{ top: y(start) + 1, height, left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}>
                        <SlotBlock slot={slot} person={person} phase={phase} clash={clashing.has(slot.id)} height={height} onOpen={() => onOpen({ slot, plan })} />
                        {/* Sits on the edge of the block, so it never covers or shortens a name. */}
                        <span aria-hidden="true" className="pointer-events-none absolute -top-3.5 right-3 z-10 flex rounded-full bg-white dark:bg-slate-900"><PhaseTag phase={phase} /></span>
                      </li>
                    );
                  })}
                </ul>
                {showNow && isToday && <span aria-hidden="true" className="pointer-events-none absolute -left-1 z-10 h-2 w-2 -translate-y-1/2 rounded-full bg-brand-600 dark:bg-brand-300" style={{ top: y(minutes) }} />}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function SlotBlock({ slot, person, phase, clash, height, onOpen }: { slot: EnrichedSlot; person: TimetableBoardProps['person']; phase: Phase; clash: boolean; height: number; onOpen: () => void }) {
  return (
    <button
      type="button" onClick={onOpen}
      className={cn(
        'focus-ring block h-full w-full overflow-hidden rounded-xl bg-white text-left transition-shadow duration-150 hover:shadow-card-hover dark:bg-slate-900',
        phase === 'now' ? 'ring-2 ring-brand-600 dark:ring-brand-300' : phase === 'next' ? 'ring-1 ring-brand-600 dark:ring-brand-300' : 'ring-1 ring-[color:var(--hairline)] hover:ring-slate-400 dark:hover:ring-slate-500',
      )}
    >
      <span className={cn('block h-full px-2.5 py-2', phase === 'done' ? 'bg-slate-50 dark:bg-slate-800/50' : COURSE_SOFT_BG[slot.courseColor] ?? COURSE_SOFT_BG.indigo)}>
        <span className="flex items-start justify-between gap-1.5">
          <span className={cn('text-[13px] font-semibold leading-[17px] [overflow-wrap:anywhere]', height < 90 ? 'line-clamp-1' : 'line-clamp-2', phase === 'done' ? 'text-slate-700 dark:text-slate-200' : 'text-slate-900 dark:text-white')}>{slot.courseTitle}</span>
          {clash && <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />}
        </span>
        <span className="mt-1 block text-xs leading-[15px] tabular-nums text-slate-700 dark:text-slate-200">{formatRange(slot)}</span>
        <span className="block truncate text-xs leading-[15px] text-slate-600 dark:text-slate-300">{slot.room}</span>
        <span className="block truncate text-xs leading-[15px] text-slate-600 dark:text-slate-300">{personOf(slot, person)}</span>
        {(phase === 'now' || phase === 'next') && <span className="sr-only">{phase === 'now' ? tr('Now') : tr('Next')}</span>}
        {phase === 'done' && <span className="sr-only">{tr('Finished')}</span>}
        {clash && <span className="sr-only">{tr('Overlaps with another class')}</span>}
      </span>
    </button>
  );
}

/* ---------------------------------- Day lists --------------------------------- */

function NowRow({ minutes }: { minutes: number }) {
  return (
    <li data-now className="flex items-center gap-2 py-1.5" aria-label={tr('The time is {0}', formatMinutes(minutes))}>
      <span aria-hidden="true" className="rounded-full bg-brand-600 px-2 text-xs font-semibold leading-5 tabular-nums text-white">{formatMinutes(minutes)}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-brand-600 dark:bg-brand-300" />
    </li>
  );
}

function DayList({ plan, person, now, phaseOf, clashing, onOpen, compact = false }: Omit<ViewProps, 'days'> & { plan: DayPlan; compact?: boolean }) {
  const minutes = minutesOf(now);
  const isToday = plan.key === dayKey(now);
  let nowPlaced = !isToday || compact;
  let reached = -1;
  const rows: ReactNode[] = [];
  plan.slots.forEach((slot) => {
    const start = timeToMinutes(slot.start);
    const end = timeToMinutes(slot.end);
    const phase = phaseOf(plan, slot);
    const Icon = courseIconFor(slot.courseIcon);
    const PersonIcon = person === 'teacher' ? UserRound : Users;
    const gap = reached >= 0 ? start - reached : 0;
    if (!compact && gap > 0) rows.push(<li key={`gap-${slot.id}`} className="py-1.5 pl-[72px] text-xs text-slate-600 dark:text-slate-300 sm:pl-[104px]">{tr('{0} free', formatDuration(gap))}</li>);
    if (!nowPlaced && minutes < start) { rows.push(<NowRow key="now" minutes={minutes} />); nowPlaced = true; }
    if (!nowPlaced && minutes < end) nowPlaced = true;
    reached = Math.max(reached, end);
    rows.push(
      <li key={slot.id} className={cn(compact && 'border-t border-[color:var(--hairline)] first:border-0')}>
        <button
          type="button" onClick={() => onOpen({ slot, plan })}
          className={cn(
            'focus-ring flex w-full items-stretch gap-3 text-left transition-colors sm:gap-4',
            compact ? 'rounded-lg py-2.5' : 'rounded-2xl',
          )}
        >
          <span className={cn('shrink-0 text-right text-[13px] leading-5 tabular-nums text-slate-600 dark:text-slate-300', compact ? 'w-[60px]' : 'w-[60px] pt-3.5 sm:w-[88px]')}>
            <span className="block font-semibold text-slate-900 dark:text-white">{formatMinutes(start)}</span>
            <span className="block">{formatMinutes(end)}</span>
          </span>
          <span className={cn(
            'min-w-0 flex-1',
            !compact && 'rounded-2xl p-3.5 sm:flex sm:items-center sm:gap-4 sm:p-4',
            !compact && (phase === 'done' ? 'bg-slate-100/70 dark:bg-slate-800/50' : COURSE_SOFT_BG[slot.courseColor] ?? COURSE_SOFT_BG.indigo),
            !compact && (phase === 'now' ? 'ring-2 ring-inset ring-brand-600 dark:ring-brand-300' : phase === 'next' ? 'ring-1 ring-inset ring-brand-600 dark:ring-brand-300' : 'ring-1 ring-inset ring-[color:var(--hairline)] hover:ring-slate-400 dark:hover:ring-slate-500'),
          )}>
            {!compact && <span className={cn('hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>}
            <span className="block min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white">{slot.courseTitle}</span>
                <PhaseTag phase={phase} />
                {phase === 'done' && <span className="text-xs text-slate-600 dark:text-slate-300">{tr('Finished')}</span>}
                {clashing.has(slot.id) && <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-200"><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />{tr('Overlaps')}</span>}
              </span>
              <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] leading-5 text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{slot.room}</span>
                <span className="inline-flex items-center gap-1.5"><PersonIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{personOf(slot, person)}</span>
              </span>
            </span>
            {!compact && phase === 'now' && <span className="mt-1.5 block shrink-0 text-[13px] font-medium tabular-nums text-brand-700 dark:text-brand-200 sm:mt-0">{tr('{0} left', formatDuration(end - minutes))}</span>}
          </span>
        </button>
      </li>,
    );
  });
  if (!nowPlaced && plan.slots.length > 0) rows.push(<NowRow key="now" minutes={minutes} />);

  return (
    <>
      {plan.events.length > 0 && (
        <ul className={cn('space-y-1 text-[13px] text-slate-700 dark:text-slate-200', compact ? 'pb-1' : 'mb-4')}>
          {plan.events.map((e) => <li key={e.id} className="flex items-start gap-2"><CalendarOff className={cn('mt-0.5 h-4 w-4 shrink-0', e.type !== 'holiday' && 'hidden')} aria-hidden="true" /><span>{e.title}</span></li>)}
        </ul>
      )}
      {plan.slots.length === 0
        ? <EmptyDay plan={plan} className={compact ? 'py-1.5' : 'rounded-2xl bg-slate-100/70 px-5 py-8 text-center !text-sm dark:bg-slate-800/50'} />
        : <ol className={cn(!compact && 'space-y-1')}>{rows}</ol>}
    </>
  );
}

function DayPicker({ days, selected, todayKey, onPick }: { days: DayPlan[]; selected: string; todayKey: string; onPick: (date: Date) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const next = { ArrowRight: (index + 1) % days.length, ArrowLeft: (index + days.length - 1) % days.length, Home: 0, End: days.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onPick(days[next].date);
  };
  return (
    <div role="tablist" aria-label={tr('Choose a day')} className="grid grid-cols-7 gap-1 border-b border-[color:var(--hairline)] px-2 py-3 sm:gap-2 sm:px-5">
      {days.map((plan, i) => {
        const active = plan.key === selected;
        const isToday = plan.key === todayKey;
        const count = plan.slots.length;
        return (
          <button
            key={plan.key} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`tt-tab-${i}`} aria-controls="tt-day" aria-selected={active} tabIndex={active ? 0 : -1}
            onClick={() => onPick(plan.date)} onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'focus-ring flex min-w-0 flex-col items-center rounded-xl py-1.5 transition-colors duration-150',
              active ? 'bg-brand-600 text-white' : isToday ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
            )}
          >
            <span className="text-xs font-medium">{tr(plan.name.slice(0, 3))}</span>
            <span className={cn('text-lg font-semibold leading-6 tabular-nums', !active && !isToday && (count > 0 ? 'text-slate-900 dark:text-white' : ''))}>{plan.date.getDate()}</span>
            <span className="sr-only">{`${formatDay(plan.date, { month: 'long' })}${isToday ? `, ${tr('Today')}` : ''}, ${plan.holiday ? tr('School holiday') : count === 0 ? tr('No classes') : count === 1 ? tr('1 class') : tr('{0} classes', count)}`}</span>
            <span aria-hidden="true" className={cn('mt-0.5 h-1 w-1 rounded-full', count > 0 ? 'bg-current' : 'bg-transparent')} />
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------- Paper copy -------------------------------- */

function PrintSheet({ days, person, owner, title }: { days: DayPlan[]; person: TimetableBoardProps['person']; owner: string; title: string }) {
  const times = [...new Set(days.flatMap((d) => d.slots.map((s) => `${s.start}|${s.end}`)))].sort();
  return createPortal(
    <div className="print-sheet hidden print:block">
      <h1>{tr('Timetable')} · {owner}</h1>
      <p>{title}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">{tr('Time')}</th>
            {days.map((d) => <th key={d.key} scope="col">{formatDay(d.date, { weekday: 'long', day: 'numeric', month: 'short' })}{d.events.map((e) => <small key={e.id}>{e.title}</small>)}</th>)}
          </tr>
        </thead>
        <tbody>
          {times.map((time) => {
            const [start, end] = time.split('|');
            return (
              <tr key={time}>
                <th scope="row">{formatRange({ start, end })}</th>
                {days.map((d) => (
                  <td key={d.key}>
                    {d.slots.filter((s) => s.start === start && s.end === end).map((s) => <div key={s.id}><strong>{s.courseTitle}</strong><span>{s.room}</span><span>{personOf(s, person)}</span></div>)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {times.length === 0 && <p>{tr('No classes')}</p>}
    </div>,
    document.body,
  );
}

/* ------------------------------------- Board ---------------------------------- */

/** Weekly timetable with a week grid, a day view, class details and a paper copy. */
export function TimetableBoard({ slots, events, person, owner, linkFor, overview = false, heading }: TimetableBoardProps) {
  useLanguage();
  const navigate = useNavigate();
  const now = useNow();
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState<boolean | null>(null);
  const [chosenView, setChosenView] = useState<'day' | 'week' | null>(null);
  // Empty means "follow today", so a page left open overnight moves on by itself.
  const [picked, setPicked] = useState<Date | null>(null);
  const [opened, setOpened] = useState<Occurrence | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => { if (el.clientWidth > 0) setWide(el.clientWidth >= GRID_WIDTH); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const view = chosenView ?? (wide === false ? 'day' : 'week');
  const day = picked ?? now;
  const selectedKey = dayKey(day);
  const todayKey = dayKey(now);
  const mondayKey = dayKey(mondayOf(day));

  const week = useMemo(() => {
    const monday = mondayOf(day);
    return Array.from({ length: 7 }, (_, i) => planDay(slots, events, addDays(monday, i)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the week only changes with its Monday
  }, [slots, events, mondayKey]);
  // Sunday takes a column only when it has classes or is today.
  const days = week.filter((d) => DAY_ORDER.includes(d.name as (typeof DAY_ORDER)[number]) || d.slots.length > 0 || d.key === todayKey);
  const selected = week.find((d) => d.key === selectedKey) ?? week[0];

  const bounds = useMemo<[number, number]>(() => [
    Math.floor(Math.min(...slots.map((s) => timeToMinutes(s.start)), 24 * 60) / 60) * 60,
    Math.ceil(Math.max(...slots.map((s) => timeToMinutes(s.end)), 0) / 60) * 60,
  ], [slots]);

  const clashes = useMemo(() => findClashes(slots), [slots]);
  const clashing = useMemo(() => new Set(clashes.flatMap((c) => [c.a.id, c.b.id])), [clashes]);
  const { current, next, minutes } = useMemo(() => whereWeAre(slots, events, now), [slots, events, now]);

  const phaseOf = (plan: DayPlan, slot: EnrichedSlot): Phase => {
    if (next.some((n) => n.plan.key === plan.key && n.slot.id === slot.id)) return 'next';
    if (plan.key !== todayKey) return 'later';
    if (current.some((c) => c.id === slot.id)) return 'now';
    return timeToMinutes(slot.end) <= minutes ? 'done' : 'later';
  };

  const open = (o: Occurrence) => { setOpened(o); setShowDetails(true); };
  const pick = (date: Date) => setPicked(dayKey(date) === todayKey ? null : date);
  const step = (direction: number) => pick(addDays(day, direction * (view === 'day' ? 1 : 7)));

  const weekTitle = formatDates(days[0].date, days[days.length - 1].date);
  const title = view === 'day' ? formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' }) : weekTitle;
  const atToday = view === 'day' ? selectedKey === todayKey : mondayKey === dayKey(mondayOf(now));
  const shared = { person, now, phaseOf, clashing, onOpen: open };
  const link = opened && linkFor ? linkFor(opened.slot) : null;
  const openedPhase = opened ? phaseOf(opened.plan, opened.slot) : 'later';

  return (
    <div>
      {overview && <NowPanel slots={slots} events={events} person={person} now={now} onOpen={open} />}

      {clashes.length > 0 && (
        <div role="note" className="mb-5 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-slate-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-slate-100">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          <div>
            <p className="font-semibold">{tr('Some classes overlap')}</p>
            <ul className="mt-0.5 space-y-0.5">
              {clashes.map(({ day: name, a, b }) => <li key={`${a.id}-${b.id}`}>{tr('{0}: {1} ({2}) and {3} ({4})', tr(name), a.courseTitle, `${a.className}, ${formatRange(a)}`, b.courseTitle, `${b.className}, ${formatRange(b)}`)}</li>)}
            </ul>
          </div>
        </div>
      )}

      <Card>
        <div ref={box}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-[color:var(--hairline)] px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              {heading}
              <h2 aria-live="polite" className="text-[17px] font-semibold tracking-[-0.012em] text-slate-900 dark:text-white">{title}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="!px-2" onClick={() => step(-1)} aria-label={view === 'day' ? tr('Previous day') : tr('Previous week')}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></Button>
                <Button variant="outline" size="sm" onClick={() => setPicked(null)} disabled={atToday}>{view === 'day' ? tr('Today') : tr('This week')}</Button>
                <Button variant="ghost" size="sm" className="!px-2" onClick={() => step(1)} aria-label={view === 'day' ? tr('Next day') : tr('Next week')}><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
              </div>
              <div role="group" aria-label={tr('Timetable view')} className="flex gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
                {(['day', 'week'] as const).map((id) => (
                  <button key={id} type="button" aria-pressed={view === id} onClick={() => setChosenView(id)} className={cn('focus-ring rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors', view === id ? 'bg-white text-slate-900 shadow-card dark:bg-slate-800 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')}>{id === 'day' ? tr('Day') : tr('Week')}</button>
                ))}
              </div>
            </div>
          </div>

          {wide !== null && (view === 'day' ? (
            <>
              <DayPicker days={week} selected={selected.key} todayKey={todayKey} onPick={pick} />
              <motion.div key={selected.key} id="tt-day" role="tabpanel" aria-labelledby={`tt-tab-${week.indexOf(selected)}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }} className="px-3 py-4 sm:px-5 sm:py-5">
                <DayList plan={selected} {...shared} />
              </motion.div>
            </>
          ) : (
            <motion.div key={mondayKey} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }}>
              {wide ? <WeekGrid days={days} bounds={bounds} {...shared} /> : (
                <div className="grid gap-x-8 px-4 py-2 sm:grid-cols-2 sm:px-5">
                  {days.map((plan) => (
                    <section key={plan.key} className="border-t border-[color:var(--hairline)] py-3.5 first:border-0 sm:[&:nth-child(2)]:border-0">
                      <h3 className={cn('mb-1 flex items-center gap-2 text-sm font-semibold', plan.key === todayKey ? 'text-brand-700 dark:text-brand-200' : 'text-slate-900 dark:text-white')}>
                        {formatDay(plan.date, { weekday: 'long', day: 'numeric', month: 'short' })}
                        {plan.key === todayKey && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">{tr('Today')}</span>}
                      </h3>
                      <DayList plan={plan} compact {...shared} />
                    </section>
                  ))}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </Card>

      <PrintSheet days={days} person={person} owner={owner} title={weekTitle} />

      <Modal
        open={showDetails} onClose={() => setShowDetails(false)}
        title={opened?.slot.courseTitle ?? ''}
        description={opened ? opened.slot.courseCode : undefined}
        footer={(
          <>
            <Button variant="outline" onClick={() => setShowDetails(false)}>{tr('Close')}</Button>
            {link && <Button iconRight={ArrowRight} onClick={() => navigate(link.to)}>{link.label}</Button>}
          </>
        )}
      >
        {opened && (
          <>
            <dl className="divide-y divide-[color:var(--hairline)] text-sm">
              {([
                [tr('Time'), <>{formatRange(opened.slot)} <span className="text-slate-600 dark:text-slate-300">({formatDuration(timeToMinutes(opened.slot.end) - timeToMinutes(opened.slot.start))})</span></>],
                [tr('Day'), <span className="inline-flex flex-wrap items-center gap-2">{formatDay(opened.plan.date, { weekday: 'long', day: 'numeric', month: 'long' })}<PhaseTag phase={openedPhase} />{openedPhase === 'done' && <span className="text-slate-600 dark:text-slate-300">{tr('Finished')}</span>}</span>],
                [tr('Room'), opened.slot.room],
                [tr('Teacher'), opened.slot.teacherName],
                [tr('Class'), opened.slot.className],
              ] as Array<[string, ReactNode]>).map(([label, value]) => (
                <div key={label} className="flex gap-4 py-3 first:pt-0 last:pb-0">
                  <dt className="w-20 shrink-0 text-slate-600 dark:text-slate-300">{label}</dt>
                  <dd className="min-w-0 font-medium tabular-nums text-slate-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
            {clashing.has(opened.slot.id) && <p className="mt-4 flex gap-2 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-slate-800 dark:bg-amber-500/10 dark:text-slate-100"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />{tr('This class overlaps with another class at the same time.')}</p>}
          </>
        )}
      </Modal>
    </div>
  );
}
