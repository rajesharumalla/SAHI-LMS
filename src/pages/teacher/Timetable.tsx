import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen, CalendarClock, CalendarDays, Clock, Coffee, Download, MapPin, Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getTeacherTimetable } from '../../services/teacherService';
import { DAY_ORDER, type EnrichedSlot } from '../../services/courseService';
import { courseIconFor } from '../../lib/courseVisuals';
import {
  COURSE_GRADIENTS, cn, downloadTextFile, formatClock, timeToMinutes,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function slotStatus(slot: EnrichedSlot): 'completed' | 'ongoing' | 'upcoming' {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins >= timeToMinutes(slot.end)) return 'completed';
  if (mins >= timeToMinutes(slot.start)) return 'ongoing';
  return 'upcoming';
}

/** Teacher → Timetable: weekly teaching schedule with today's periods highlighted. */
export default function TeacherTimetable() {
  useDocumentTitle('Timetable');
  const { user, toast } = useApp();
  const teacherId = user?.linkedId ?? 't1';
  const { data, loading, error, refetch } = useApi<EnrichedSlot[]>(() => getTeacherTimetable(teacherId), [teacherId]);

  const slots = useMemo(() => data ?? [], [data]);
  const todayName = DAY_NAMES[new Date().getDay()];

  const byDay = useMemo(() => {
    const map: Record<string, EnrichedSlot[]> = {};
    DAY_ORDER.forEach((d) => { map[d] = []; });
    slots.forEach((slot) => {
      if (!map[slot.day]) map[slot.day] = [];
      map[slot.day].push(slot);
    });
    Object.values(map).forEach((list) => list.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)));
    return map;
  }, [slots]);

  const todaySlots = byDay[todayName] ?? [];
  const nextToday = todaySlots.find((s) => slotStatus(s) !== 'completed') ?? null;
  const teachingDays = DAY_ORDER.filter((d) => (byDay[d] ?? []).length > 0).length;
  const totalMinutes = slots.reduce((sum, s) => sum + Math.max(0, timeToMinutes(s.end) - timeToMinutes(s.start)), 0);
  const uniqueCourses = new Set(slots.map((s) => s.courseId)).size;

  const handleExport = () => {
    const rows = [['Day', 'Start', 'End', 'Course', 'Code', 'Class', 'Room']];
    DAY_ORDER.forEach((day) => (byDay[day] ?? []).forEach((s) => rows.push([day, formatClock(s.start), formatClock(s.end), s.courseTitle, s.courseCode, s.className, s.room])));
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadTextFile('sahilms-teacher-timetable.csv', csv);
    toast('Timetable exported', { description: 'sahilms-teacher-timetable.csv has been downloaded.', variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <div>
        <PageHeader title="Timetable" description="Your weekly teaching schedule at a glance." />
        <Card className="p-6"><ErrorState title="Couldn’t load your timetable" message={error ?? 'Please try again in a moment.'} onRetry={refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Timetable"
        description={`Your weekly teaching schedule — ${teachingDays} teaching day${teachingDays === 1 ? '' : 's'} across ${uniqueCourses} course${uniqueCourses === 1 ? '' : 's'}.`}
        actions={<Button variant="outline" size="sm" icon={Download} onClick={handleExport} disabled={slots.length === 0}>Export CSV</Button>}
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Periods per week', value: String(slots.length), sub: 'scheduled classes', icon: CalendarClock, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
          { label: 'Teaching hours', value: `${(totalMinutes / 60).toFixed(1)} h`, sub: 'total contact time each week', icon: Clock, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
          { label: 'Courses covered', value: String(uniqueCourses), sub: 'distinct subjects', icon: BookOpen, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
          { label: 'Classes today', value: String(todaySlots.length), sub: todayName, icon: CalendarDays, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Today strip */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <Card className="mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-indigo"><CalendarDays className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Today · {todayName}</p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {todaySlots.length === 0 ? 'No classes scheduled today' : nextToday ? `Next: ${nextToday.courseTitle} at ${formatClock(nextToday.start)}` : `All ${todaySlots.length} classes done for today`}
              </p>
            </div>
          </div>
          {nextToday ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo" icon={MapPin}>{nextToday.room}</Badge>
              <Badge variant="slate">{nextToday.className}</Badge>
              <Badge variant={slotStatus(nextToday) === 'ongoing' ? 'amber' : 'sky'} dot>{slotStatus(nextToday) === 'ongoing' ? 'In progress now' : `${formatClock(nextToday.start)} – ${formatClock(nextToday.end)}`}</Badge>
            </div>
          ) : todaySlots.length > 0 ? (
            <Badge variant="emerald" dot>All done</Badge>
          ) : (
            <Badge variant="slate" icon={Coffee}>Free day</Badge>
          )}
        </Card>
      </motion.div>

      {/* Weekly grid */}
      <Card className="mt-5 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><CalendarClock className="h-[18px] w-[18px]" aria-hidden="true" /></span>
          <div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Weekly schedule</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">Monday to Saturday · {slots.length} period{slots.length === 1 ? '' : 's'} per week</p>
          </div>
        </div>

        {slots.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No periods scheduled" description="You don’t have any teaching periods on the timetable yet. The admin office can add schedule slots to your courses." />
        ) : (
          <div className="mt-5 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {DAY_ORDER.map((day, di) => {
              const daySlots = byDay[day] ?? [];
              const isToday = day === todayName;
              return (
                <motion.section
                  key={day} aria-label={`${day} schedule`}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: di * 0.05 }}
                  className={cn(
                    'rounded-2xl border p-3',
                    isToday ? 'border-brand-300 bg-brand-50/40 dark:border-brand-500/40 dark:bg-brand-500/[0.07]' : 'border-slate-200/70 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40',
                  )}
                >
                  <header className="flex items-center justify-between px-1 pb-2.5 pt-1">
                    <h3 className={cn('text-sm font-extrabold', isToday ? 'text-brand-700 dark:text-brand-300' : 'text-slate-800 dark:text-slate-100')}>{day}</h3>
                    {isToday ? (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">Today</span>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{daySlots.length} period{daySlots.length === 1 ? '' : 's'}</span>
                    )}
                  </header>

                  {daySlots.length === 0 ? (
                    <p className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-4 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-400">
                      <Coffee className="h-3.5 w-3.5" aria-hidden="true" /> Free day
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {daySlots.map((slot) => {
                        const Icon = courseIconFor(slot.courseIcon);
                        const status = isToday ? slotStatus(slot) : null;
                        return (
                          <li
                            key={slot.id}
                            className={cn(
                              'rounded-xl border bg-white p-2.5 shadow-card transition dark:bg-slate-900',
                              status === 'completed' ? 'border-slate-200/70 opacity-70 dark:border-slate-800' : status === 'ongoing' ? 'border-brand-400 ring-2 ring-brand-500/15 dark:border-brand-500' : 'border-slate-200/80 dark:border-slate-700/80',
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}>
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{slot.courseTitle}</p>
                                <p className="truncate text-[10px] text-slate-600 dark:text-slate-400">{slot.courseCode} · {slot.className}</p>
                              </div>
                              {status === 'ongoing' && <Badge variant="indigo" dot>Now</Badge>}
                              {status === 'completed' && <Badge variant="slate">Done</Badge>}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[10px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-300"><Clock className="h-3 w-3" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</span>
                              <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                              <span className="ml-auto inline-flex items-center gap-1"><Users className="h-3 w-3" aria-hidden="true" /> {slot.className}</span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </motion.section>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
