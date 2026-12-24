import type { SchoolEvent } from '../types';
import type { EnrichedSlot } from '../services/courseService';
import { DAY_NAMES, timeToMinutes } from './utils';
import { dateLocale, tr } from './i18n';

/** Local calendar date as YYYY-MM-DD, the format school events use. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Monday of the week that contains `date`. */
export function mondayOf(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
}

export function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function clock(minutes: number, withSuffix: boolean): string {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')}${withSuffix ? ` ${h >= 12 ? 'PM' : 'AM'}` : ''}`;
}

export function formatMinutes(minutes: number): string {
  return clock(minutes, true);
}

/** "8:00 – 8:45 AM", with AM or PM on both times only when they differ. */
export function formatRange(slot: { start: string; end: string }): string {
  const start = timeToMinutes(slot.start);
  const end = timeToMinutes(slot.end);
  return `${clock(start, start < 720 !== end < 720)} – ${clock(end, true)}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return tr('{0} min', m);
  return m === 0 ? tr('{0} h', h) : tr('{0} h {1} min', h, m);
}

export function formatDay(date: Date, options: Intl.DateTimeFormatOptions): string {
  return date.toLocaleDateString(dateLocale(), options);
}

/** "21 – 26 December 2026", repeating the month or year only when they differ. */
export function formatDates(from: Date, to: Date): string {
  const year = from.getFullYear() !== to.getFullYear();
  const month = year || from.getMonth() !== to.getMonth();
  const start = formatDay(from, { day: 'numeric', month: month ? 'long' : undefined, year: year ? 'numeric' : undefined });
  return `${start} – ${formatDay(to, { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

export function eventsOn(events: SchoolEvent[], date: Date): SchoolEvent[] {
  const key = dayKey(date);
  return events.filter((e) => e.date <= key && key <= (e.endDate ?? e.date));
}

/** Everything the timetable shows for one calendar date. */
export interface DayPlan {
  date: Date;
  key: string;
  name: string;
  /** Classes that run on this date. Empty on a school holiday. */
  slots: EnrichedSlot[];
  /** Weekly classes that do not run because of a holiday. */
  paused: number;
  holiday: SchoolEvent | null;
  events: SchoolEvent[];
}

export function planDay(slots: EnrichedSlot[], events: SchoolEvent[], date: Date): DayPlan {
  const name = DAY_NAMES[date.getDay()];
  const weekly = slots.filter((s) => s.day === name).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const today = eventsOn(events, date);
  const holiday = today.find((e) => e.type === 'holiday') ?? null;
  return { date, key: dayKey(date), name, slots: holiday ? [] : weekly, paused: holiday ? weekly.length : 0, holiday, events: today };
}

export interface PlacedSlot { slot: EnrichedSlot; lane: number; lanes: number }

/** Puts classes that overlap side by side, so none is hidden behind another. */
export function placeSlots(slots: EnrichedSlot[]): PlacedSlot[] {
  const placed: PlacedSlot[] = [];
  let group: PlacedSlot[] = [];
  let ends: number[] = [];
  const close = () => { group.forEach((p) => { p.lanes = ends.length; }); group = []; ends = []; };
  slots.forEach((slot) => {
    const start = timeToMinutes(slot.start);
    if (ends.length > 0 && ends.every((end) => end <= start)) close();
    let lane = ends.findIndex((end) => end <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = timeToMinutes(slot.end);
    const item = { slot, lane, lanes: 1 };
    group.push(item);
    placed.push(item);
  });
  close();
  return placed;
}

export interface Clash { day: string; a: EnrichedSlot; b: EnrichedSlot }

export function findClashes(slots: EnrichedSlot[]): Clash[] {
  const clashes: Clash[] = [];
  slots.forEach((a, i) => slots.slice(i + 1).forEach((b) => {
    if (a.day === b.day && a.start < b.end && a.end > b.start) clashes.push({ day: a.day, a, b });
  }));
  return clashes;
}

export interface Occurrence { slot: EnrichedSlot; plan: DayPlan }

/** What is happening at this moment and which class comes next, skipping holidays. */
export function whereWeAre(slots: EnrichedSlot[], events: SchoolEvent[], now: Date) {
  const minutes = minutesOf(now);
  const today = planDay(slots, events, now);
  const current = today.slots.filter((s) => timeToMinutes(s.start) <= minutes && minutes < timeToMinutes(s.end));
  let next: Occurrence[] = [];
  // Six weeks reaches past any school break that is likely to be on the calendar.
  for (let i = 0; i <= 42 && slots.length > 0 && next.length === 0; i += 1) {
    const plan = i === 0 ? today : planDay(slots, events, addDays(now, i));
    const coming = plan.slots.filter((s) => i > 0 || timeToMinutes(s.start) > minutes);
    next = coming.filter((s) => s.start === coming[0].start).map((slot) => ({ slot, plan }));
  }
  return { today, current, next, minutes };
}
