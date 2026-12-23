import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen, CalendarDays, Clock, Coffee, Download, MapPin, PartyPopper, Sun, UserRound,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentTimetable, type EnrichedSlot } from '../../services/courseService';
import {
  COURSE_GRADIENTS, DAY_NAMES, MONTH_NAMES, cn, downloadTextFile, formatClock, timeToMinutes,
} from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type SlotState = 'completed' | 'ongoing' | 'upcoming';

function slotState(slot: EnrichedSlot, isTodayColumn: boolean): SlotState | 'idle' {
  if (!isTodayColumn) return 'idle';
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const start = timeToMinutes(slot.start);
  const end = timeToMinutes(slot.end);
  if (mins >= end) return 'completed';
  if (mins >= start) return 'ongoing';
  return 'upcoming';
}

/** Start date (Monday) of the week containing `date`. */
function mondayOf(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return d;
}

/** Student → Timetable: weekly schedule board grouped by day with today highlighted. */
export default function StudentTimetable() {
  useDocumentTitle('Timetable');
  const { user, toast, t } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data: slots, loading, error, refetch } = useApi(() => getStudentTimetable(studentId), [studentId]);

  const now = new Date();
  const todayName = DAY_NAMES[now.getDay()];
  const monday = useMemo(() => mondayOf(new Date()), []);

  const byDay = useMemo(() => {
    const map: Record<string, EnrichedSlot[]> = {};
    WEEK_DAYS.forEach((d) => { map[d] = []; });
    (slots ?? []).forEach((slot) => {
      if (!map[slot.day]) map[slot.day] = [];
      map[slot.day].push(slot);
    });
    Object.keys(map).forEach((d) => map[d].sort((a, b) => a.start.localeCompare(b.start)));
    return map;
  }, [slots]);

  const todaySlots = byDay[todayName] ?? [];
  const totalPeriods = (slots ?? []).length;
  const totalMinutes = (slots ?? []).reduce((sum, s) => sum + Math.max(0, timeToMinutes(s.end) - timeToMinutes(s.start)), 0);
  const hoursPerWeek = Math.round((totalMinutes / 60) * 10) / 10;
  const uniqueCourses = useMemo(() => new Set((slots ?? []).map((s) => s.courseId)).size, [slots]);

  const exportCsv = () => {
    if (!slots || slots.length === 0) return;
    const header = ['Day', 'Start', 'End', 'Course', 'Code', 'Teacher', 'Room'];
    const rows = [...slots]
      .sort((a, b) => WEEK_DAYS.indexOf(a.day as (typeof WEEK_DAYS)[number]) - WEEK_DAYS.indexOf(b.day as (typeof WEEK_DAYS)[number]) || a.start.localeCompare(b.start))
      .map((s) => [s.day, formatClock(s.start), formatClock(s.end), s.courseTitle, s.courseCode, s.teacherName, s.room]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    downloadTextFile('sahilms-timetable.csv', csv);
    toast('Timetable exported', { description: 'Your weekly timetable was saved as a CSV file.', variant: 'success' });
  };

  if (loading && !slots) return <PageSkeleton cards={3} />;
  if (error || !slots) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load your timetable" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={t('navTimetable')}
        description="Your weekly class schedule with rooms, teachers and timings. Today’s column is highlighted so you always know what’s next."
        actions={
          <Button variant="outline" size="sm" icon={Download} onClick={exportCsv} disabled={slots.length === 0}>
            Export CSV
          </Button>
        }
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex items-center gap-4 p-5">
          <span className="icon-tile bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><CalendarDays className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Today · {todayName}</p>
            <p className="mt-1 font-display text-[26px] font-extrabold leading-none text-slate-900 dark:text-white">{todaySlots.length}<span className="ml-1 text-sm font-semibold text-slate-600 dark:text-slate-400">periods</span></p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="icon-tile bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><Clock className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Periods per week</p>
            <p className="mt-1 font-display text-[26px] font-extrabold leading-none text-slate-900 dark:text-white">{totalPeriods}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="icon-tile bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><Sun className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Class time / week</p>
            <p className="mt-1 font-display text-[26px] font-extrabold leading-none text-slate-900 dark:text-white">{hoursPerWeek}<span className="ml-1 text-sm font-semibold text-slate-600 dark:text-slate-400">hrs</span></p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="icon-tile bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><BookOpen className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Subjects</p>
            <p className="mt-1 font-display text-[26px] font-extrabold leading-none text-slate-900 dark:text-white">{uniqueCourses}</p>
          </div>
        </Card>
      </div>

      {slots.length === 0 ? (
        <Card className="mt-5 p-6">
          <EmptyState icon={CalendarDays} title="No timetable published yet" description="Once your school publishes the class timetable, your periods will appear here day by day." />
        </Card>
      ) : (
        <>
          {/* Today strip */}
          <Card className="mt-5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><Sun className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Today at a glance</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                </div>
              </div>
              <Badge variant="indigo" dot>{todaySlots.length} class{todaySlots.length === 1 ? '' : 'es'} today</Badge>
            </div>
            {todaySlots.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-saffron-50 text-brand-500 dark:from-brand-500/15 dark:to-saffron-500/10 dark:text-brand-300"><PartyPopper className="h-5 w-5" aria-hidden="true" /></span>
                <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">No classes today — enjoy your day! 🎉</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {todayName === 'Sunday' ? 'It’s Sunday. Use the time to catch up on assignments or read a book.' : 'No periods are scheduled for today. Check the week below for upcoming classes.'}
                </p>
              </div>
            ) : (
              <div role="region" aria-label="Today's periods" tabIndex={0} className="focus-ring flex gap-3 overflow-x-auto p-5 sm:p-6">
                {todaySlots.map((slot) => {
                  const state = slotState(slot, true);
                  const Icon = courseIconFor(slot.courseIcon);
                  const gradient = COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo;
                  return (
                    <div
                      key={slot.id}
                      className={cn(
                        'flex min-w-[220px] flex-1 flex-col rounded-2xl border p-4 transition sm:min-w-[240px]',
                        state === 'ongoing'
                          ? 'border-brand-300 bg-brand-50/70 ring-2 ring-brand-500/20 dark:border-brand-500/40 dark:bg-brand-500/10'
                          : state === 'completed'
                            ? 'border-slate-100 bg-slate-50/60 opacity-75 dark:border-slate-800 dark:bg-slate-900/40'
                            : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', gradient)}>
                          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        {state === 'ongoing' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" /> Live now</span>
                        ) : state === 'completed' ? (
                          <Badge variant="slate">Done</Badge>
                        ) : state === 'upcoming' ? (
                          <Badge variant="sky">Up next</Badge>
                        ) : null}
                      </div>
                      <p className="mt-3 text-sm font-bold leading-snug text-slate-900 dark:text-white">{slot.courseTitle}</p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">{slot.courseCode}</p>
                      <div className="mt-3 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <p className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</p>
                        <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {slot.room}</p>
                        <p className="flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {slot.teacherName}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Week board */}
          <div className="mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Weekly schedule</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Week of {monday.getDate()} {MONTH_NAMES[monday.getMonth()].slice(0, 3)} – {new Date(monday.getTime() + 5 * 86400000).getDate()} {MONTH_NAMES[new Date(monday.getTime() + 5 * 86400000).getMonth()].slice(0, 3)} {monday.getFullYear()}
              </p>
            </div>

            <div role="region" aria-label="Weekly timetable" tabIndex={0} className="focus-ring -mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
              <div className="grid min-w-[1080px] grid-cols-6 gap-3.5 xl:min-w-0">
                {WEEK_DAYS.map((day, dayIndex) => {
                  const daySlots = byDay[day] ?? [];
                  const isToday = day === todayName;
                  const date = new Date(monday);
                  date.setDate(monday.getDate() + dayIndex);
                  return (
                    <section
                      key={day}
                      aria-label={`${day} timetable`}
                      className={cn(
                        'flex min-w-0 flex-col rounded-2xl border p-2.5',
                        isToday
                          ? 'border-brand-300 bg-brand-50/50 dark:border-brand-500/40 dark:bg-brand-500/[0.07]'
                          : 'border-slate-200/70 bg-slate-100/50 dark:border-slate-800 dark:bg-slate-900/40',
                      )}
                    >
                      {/* Day header */}
                      <header className="flex items-center justify-between gap-2 px-1.5 pb-3 pt-1">
                        <div>
                          <p className={cn('text-sm font-extrabold', isToday ? 'text-brand-700 dark:text-brand-300' : 'text-slate-800 dark:text-slate-100')}>{day.slice(0, 3)}</p>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">{date.getDate()} {MONTH_NAMES[date.getMonth()].slice(0, 3)}</p>
                        </div>
                        {isToday ? (
                          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">Today</span>
                        ) : (
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-300">{daySlots.length}</span>
                        )}
                      </header>

                      {/* Slots */}
                      <div className="flex flex-1 flex-col gap-2.5">
                        {daySlots.length === 0 ? (
                          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 px-2 py-8 text-center dark:border-slate-700">
                            <Coffee className="h-5 w-5 text-slate-300 dark:text-slate-600" aria-hidden="true" />
                            <p className="mt-2 text-[11px] font-semibold text-slate-400">No classes</p>
                          </div>
                        ) : (
                          daySlots.map((slot, i) => {
                            const Icon = courseIconFor(slot.courseIcon);
                            const gradient = COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo;
                            const state = slotState(slot, isToday);
                            return (
                              <motion.article
                                key={slot.id}
                                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: Math.min(dayIndex * 0.03 + i * 0.04, 0.4) }}
                                className={cn(
                                  'relative rounded-xl border bg-white p-3 shadow-card transition hover:shadow-card-hover dark:bg-slate-900',
                                  state === 'ongoing'
                                    ? 'border-brand-400 ring-2 ring-brand-500/20 dark:border-brand-400'
                                    : 'border-slate-200/80 dark:border-slate-700/80',
                                  state === 'completed' && 'opacity-70',
                                )}
                              >
                                <div className={cn('absolute inset-x-0 top-0 h-1 rounded-t-xl bg-gradient-to-r', gradient)} aria-hidden="true" />
                                <div className="flex items-start justify-between gap-2 pt-1">
                                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm', gradient)}>
                                    <Icon className="h-4 w-4" aria-hidden="true" />
                                  </span>
                                  {state === 'ongoing' && <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-white">Live</span>}
                                  {state === 'completed' && <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">Done</span>}
                                </div>
                                <p className="mt-2.5 text-[13px] font-bold leading-snug text-slate-900 dark:text-white">{slot.courseTitle}</p>
                                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 dark:text-brand-300">
                                  <Clock className="h-3 w-3" aria-hidden="true" /> {slot.start} – {slot.end}
                                </p>
                                <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                                  <p className="flex items-center gap-1.5"><MapPin className="h-3 w-3 shrink-0" aria-hidden="true" /> <span className="truncate">{slot.room}</span></p>
                                  <p className="flex items-center gap-1.5"><UserRound className="h-3 w-3 shrink-0" aria-hidden="true" /> <span className="truncate">{slot.teacherName}</span></p>
                                </div>
                              </motion.article>
                            );
                          })
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-600 dark:text-slate-400">
            Timings are shown in IST · Periods may change on exam days or events — check Notices for updates.
          </p>
        </>
      )}
    </div>
  );
}
