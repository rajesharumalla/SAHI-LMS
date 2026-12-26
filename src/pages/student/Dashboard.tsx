import { Link, useNavigate } from 'react-router-dom';
import { useMemo, useState } from 'react';
import {
  ArrowRight, BarChart3, Bell, BookOpen, CalendarDays, CheckCircle2, Clock, MapPin, Play,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentAttendance } from '../../services/attendanceService';
import { getStudentResults } from '../../services/examService';
import { getStudentById } from '../../services/studentService';
import { getStudentFees } from '../../services/feeService';
import { listAssignments } from '../../services/assignmentService';
import { getStudentCourses, getStudentTimetable } from '../../services/courseService';
import { getReadNoticeIds, listActivities, listEvents, listNotices, markNoticeRead } from '../../services/noticeService';
import { FocusTimer } from '../../components/learning/FocusTimer';
import { SeriesToggle } from '../../components/ui/SeriesToggle';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { Card, CardHeader } from '../../components/ui/Card';
import { MoreLink } from '../../components/ui/MoreLink';
import { PageHeader } from '../../components/ui/PageHeader';
import { studyWeek } from '../../lib/realFigures';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ProgressRing, ProgressBar } from '../../components/ui/Progress';
import { Countdown } from '../../components/ui/Countdown';
import { DashboardSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState, EmptyState } from '../../components/ui/EmptyState';
import { courseIconFor } from '../../lib/courseVisuals';
import { NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { COURSE_GRADIENTS, DAY_NAMES, cn, formatDate, formatINR, formatClock, getAcademicTerm, timeAgo, timeToMinutes, percent } from '../../lib/utils';
import type { AssignmentWithCourse } from '../../services/assignmentService';
import type { EnrichedSlot } from '../../services/courseService';
import type { SchoolEvent } from '../../types';
import { addDays, formatDay, planDay } from '../../lib/timetable';
import { tr, dateLocale } from '../../lib/tr';
import { ChartArea } from '../../components/ui/ChartArea';
import { CountUp } from '../../components/ui/AnimatedCounter';

const ACTIVITY_SERIES = [
  { key: 'lessons', label: 'Lessons completed', color: 'var(--chart-accent)' },
  { key: 'submitted', label: 'Assignments submitted', color: 'var(--chart-amber)' },
  { key: 'marked', label: 'Marks received', color: 'var(--chart-emerald)' },
];

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const NO_EVENTS: SchoolEvent[] = [];

function courseGradientSafe(color: string): string {
  return COURSE_GRADIENTS[color] ?? COURSE_GRADIENTS.indigo;
}

/** Today's classes, or the next day that has any. School holidays have none, as on the timetable. */
function useTodaySchedule(timetable: EnrichedSlot[] | null, events: SchoolEvent[]) {
  return useMemo(() => {
    const now = new Date();
    const slots = timetable ?? [];
    const { slots: today, holiday } = planDay(slots, events, now);
    // Six weeks reaches past any school break that is likely to be on the calendar.
    for (let offset = 1; offset <= 42 && slots.length > 0; offset += 1) {
      const plan = planDay(slots, events, addDays(now, offset));
      if (plan.slots.length > 0) {
        const upcomingDay = formatDay(plan.date, offset < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' });
        return { today, holiday, upcoming: plan.slots, upcomingDay };
      }
    }
    return { today, holiday, upcoming: [] as EnrichedSlot[], upcomingDay: '' };
  }, [timetable, events]);
}

function slotStatus(slot: EnrichedSlot): 'completed' | 'ongoing' | 'upcoming' {
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const start = timeToMinutes(slot.start);
  const end = timeToMinutes(slot.end);
  if (nowMinutes >= end) return 'completed';
  if (nowMinutes >= start) return 'ongoing';
  return 'upcoming';
}

/** Bar shape with rounded top corners for the weekly chart. */
function RoundedBar(props: { x?: number; y?: number; width?: number; height?: number; fill?: string; radius?: number }) {
  const { x = 0, y = 0, width = 0, height = 0, fill = 'var(--chart-accent)' } = props;
  const r = Math.min(6, width / 2, Math.max(0, height));
  if (height <= 0) return null;
  return (
    <path
      d={`M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`}
      fill={fill}
    />
  );
}

export default function StudentDashboard() {
  useDocumentTitle('Dashboard');
  const { user, t } = useApp();
  const navigate = useNavigate();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi(async () => {
    const [student, courses, timetable, assignments, attendance, results, activities, notices, readIds, fees, events] = await Promise.all([
      getStudentById(studentId),
      getStudentCourses(studentId),
      getStudentTimetable(studentId),
      listAssignments({ studentId }),
      getStudentAttendance(studentId),
      getStudentResults(studentId),
      listActivities({ userId: studentId, limit: 1000 }),
      listNotices('students'),
      getReadNoticeIds(user?.id ?? 's1'),
      getStudentFees(studentId),
      listEvents(),
    ]);
    return { student, courses, timetable, assignments, attendance, results, weekly: studyWeek(assignments, activities, studentId), notices, readIds, fees, events };
  }, [studentId, user?.id]);

  const [hiddenSeries, setHiddenSeries] = useState<string[]>([]);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const schedule = useTodaySchedule(data?.timetable ?? null, data?.events ?? NO_EVENTS);

  if (loading && !data) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load your dashboard')} message={error ?? tr('Please try again.')} onRetry={refetch} />
      </Card>
    );
  }

  const { student, courses, assignments, attendance, results, weekly, notices, readIds, fees } = data;
  const attendancePercent = attendance.summary.percent;
  const upcoming = assignments
    .filter((a) => a.status === 'pending' || a.status === 'overdue')
    .sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));
  const pendingUpcoming = upcoming.slice(0, 4);
  const unfinished = courses.filter((c) => c.progress < 100).sort((a, b) => b.progress - a.progress);
  const continueCourses = (unfinished.length ? unfinished : courses).slice(0, 4);
  const attendanceTone = attendancePercent >= 90 ? 'emerald' : attendancePercent >= 75 ? 'amber' : 'rose';
  const totalLessons = courses.reduce((sum, c) => sum + c.totalLessons, 0);
  const completedLessons = courses.reduce((sum, c) => sum + c.completedCount, 0);
  const avgCourseProgress = courses.length ? Math.round(courses.reduce((sum, c) => sum + c.progress, 0) / courses.length) : 0;
  const todayLabel = new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const unreadNotices = notices.filter((n) => !readIds.includes(n.id));
  const activeToday = weekly.filter((p) => p.lessons || p.submitted || p.marked).length;

  const openNotice = async (noticeId: string) => {
    try {
      if (user) await markNoticeRead(user.id, noticeId);
    } catch { /* non-blocking */ }
    navigate('/student/notices');
  };

  const [lead, ...otherCourses] = continueCourses;
  const LeadIcon = lead ? courseIconFor(lead.icon) : BookOpen;

  return (
    <div>
      <PageHeader
        title={t('navDashboard')} description={todayLabel}
        actions={
          <>
            <Badge variant="indigo" dot size="md">{student.classSection.replace(' - ', ' · ')}</Badge>
            <Badge variant="slate" size="md">{tr('Roll No · {0}', student.rollNo)}</Badge>
          </>
        }
      />

      <div className="space-y-5 lg:space-y-6">
      {/* Next lesson first, attendance beside it */}
      <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
        <section className="paper flex flex-col rounded-2xl p-5 sm:p-7 xl:col-span-8" aria-labelledby="welcome-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="welcome-title" className="text-[17px] font-semibold tracking-[-0.012em] text-ink">{t('continueLearning')}</h2>
              <p className="mt-0.5 text-[13px] text-slate-600 dark:text-slate-300">{student.name} · {t('academicYear')} {student.academicYear} · {tr(getAcademicTerm())}</p>
            </div>
            <Button size="sm" variant="outline" icon={BookOpen} onClick={() => navigate('/student/assignments')}>{upcoming.length} {t('upcomingAssignments')}</Button>
          </div>

          {lead ? (
            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300"><LeadIcon className="h-4 w-4 shrink-0" aria-hidden="true" />{lead.title}</p>
                <p className="mt-1.5 break-words text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[30px]">{lead.nextLesson?.title ?? tr('Every lesson finished')}</p>
                <div className="mt-4 flex max-w-md items-center gap-3">
                  <ProgressBar value={lead.progress} className="flex-1" height="xs" label={tr('{0} progress', lead.title)} />
                  <span className="shrink-0 text-[13px] tabular-nums text-slate-600 dark:text-slate-300">{tr('{0} of {1} lessons', lead.completedCount, lead.totalLessons)}</span>
                </div>
              </div>
              <Button size="lg" icon={Play} className="shrink-0" onClick={() => navigate(`/student/courses/${lead.id}`)}>{lead.nextLesson ? tr('Resume lesson') : tr('Open course')}</Button>
            </div>
          ) : (
            <EmptyState compact icon={BookOpen} title={tr('No courses yet')} description={tr('Your lessons will appear here once you are enrolled.')} />
          )}

          {otherCourses.length > 0 && (
            <ul className="mt-6 flex flex-1 flex-col justify-end divide-y divide-[color:var(--hairline)] border-t border-[color:var(--hairline)]">
              {otherCourses.map((course) => {
                const CourseIcon = courseIconFor(course.icon);
                return (
                  <li key={course.id}>
                    <Link to={`/student/courses/${course.id}`} className="focus-ring group -mx-2 grid min-h-[60px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 rounded-xl px-2 py-2 transition-colors hover:bg-white/70 active:bg-white dark:hover:bg-white/[0.05] dark:active:bg-white/10 sm:grid-cols-[auto_minmax(0,1fr)_200px_auto]">
                      <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', courseGradientSafe(course.color))}><CourseIcon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium leading-snug text-ink">{course.title}</span>
                        <span className="mt-0.5 block text-[13px] text-slate-600 dark:text-slate-300">{tr('{0} of {1} lessons', course.completedCount, course.totalLessons)}</span>
                      </span>
                      <span className="hidden items-center gap-3 sm:flex">
                        <ProgressBar value={course.progress} className="flex-1" height="xs" label={tr('{0} progress', course.title)} />
                        <span className="w-10 text-right text-sm font-medium tabular-nums">{course.progress}%</span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none dark:text-slate-400" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Attendance card */}
        <Card className="flex flex-col p-5 sm:p-7 xl:col-span-4">
          <CardHeader title={t('attendance')} subtitle={tr('Overall · last {0} school days', attendance.summary.total)} action={<MoreLink to="/student/attendance">{t('viewAll')}</MoreLink>} />
          <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
            <ProgressRing value={attendancePercent} size={132} strokeWidth={10} color={`var(--chart-${attendanceTone})`} label={tr('Attendance {0}%', attendancePercent)}>
              <span className="font-display text-3xl font-semibold leading-none text-ink"><CountUp text={`${attendancePercent}%`} /></span>
              <span className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-300">{t('present')}</span>
            </ProgressRing>
            <div className="grid w-full max-w-[220px] grid-cols-3 divide-x divide-slate-200 dark:divide-slate-700 sm:max-w-none sm:flex-1 xl:max-w-[220px] xl:flex-none 2xl:max-w-none 2xl:flex-1">
              {[
                { label: t('present'), value: attendance.summary.present - attendance.summary.late, color: 'text-emerald-700 dark:text-emerald-400' },
                { label: tr('Late'), value: attendance.summary.late, color: 'text-amber-600 dark:text-amber-400' },
                { label: t('absent'), value: attendance.summary.absent, color: 'text-rose-600 dark:text-rose-400' },
              ].map((item) => (
                <div key={item.label} className="px-2 py-1 text-center">
                  <p className={cn('font-display text-xl font-semibold leading-none', item.color)}><CountUp text={item.value} /></p>
                  <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">{tr(item.label)}</p>
                </div>
              ))}
            </div>
          </div>
          <p className={cn('mt-5 border-t border-slate-200 pt-4 text-sm dark:border-slate-800', attendanceTone === 'emerald' ? 'text-emerald-700 dark:text-emerald-300' : attendanceTone === 'amber' ? 'text-amber-700 dark:text-amber-300' : 'text-rose-700 dark:text-rose-300')}>
            {t(attendanceTone === 'emerald' ? 'attendanceOnTarget' : attendanceTone === 'amber' ? 'attendanceAboveMin' : 'attendanceBelowMin')}
          </p>
        </Card>
      </div>

      {/* Due work and today's classes */}
      <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
        {/* Upcoming assignments */}
        <Card className="flex flex-col p-5 sm:p-7 xl:col-span-6">
          <CardHeader title={t('upcomingAssignments')} subtitle={tr('{0} pending · due soon', upcoming.length)} action={<MoreLink to="/student/assignments">{t('viewAll')}</MoreLink>} />

          <div className="mt-4 flex-1">
            {pendingUpcoming.length === 0 ? (
              <EmptyState compact icon={CheckCircle2} title={tr('All caught up')} description={tr('You have no pending assignments right now.')} />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingUpcoming.map((a: AssignmentWithCourse) => {
                  const Icon = courseIconFor(a.courseIcon);
                  const overdue = a.status === 'overdue' || +new Date(a.dueDate) < Date.now();
                  return (
                    <li key={a.id}>
                      <Link
                        to={`/student/assignments/${a.id}`}
                        className="focus-ring group -mx-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-2 py-3 transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60 dark:active:bg-slate-800"
                      >
                        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', '', courseGradientSafe(a.courseColor))}>
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 break-words text-sm font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{a.title}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-slate-600 dark:text-slate-300">{a.courseTitle}</span>
                          <span className="block text-[13px] leading-snug text-slate-600 dark:text-slate-300">{tr('Due {0}, {1}', formatDate(a.dueDate), formatClock(new Date(a.dueDate).toTimeString().slice(0, 5)))}</span>
                        </span>
                        <span className="ml-14 w-full sm:ml-auto sm:w-auto">
                          <Countdown dueDate={a.dueDate} variant="compact" tone={overdue ? 'rose' : 'amber'} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {[
              { label: tr('Pending'), value: assignments.filter((a) => a.status === 'pending').length, tone: 'text-amber-600 dark:text-amber-400' },
              { label: tr('Submitted'), value: assignments.filter((a) => a.status === 'submitted').length, tone: 'text-sky-600 dark:text-sky-300' },
              { label: tr('Graded'), value: assignments.filter((a) => a.status === 'graded').length, tone: 'text-emerald-700 dark:text-emerald-400' },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className={cn('font-display text-lg font-semibold', s.tone)}>{s.value}</p>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr(s.label)}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* Today's classes */}
        <Card className="flex flex-col p-5 sm:p-7 xl:col-span-6">
          <CardHeader
            title={t('todaysClasses')}
            subtitle={schedule.today.length > 0 ? tr('{0} periods · {1} – {2}', schedule.today.length, schedule.today[0].start, schedule.today[schedule.today.length - 1].end) : tr(DAY_NAMES[new Date().getDay()])}
            action={<MoreLink to="/student/timetable">{t('viewTimetable')}</MoreLink>}
          />

          {schedule.today.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-5 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">{schedule.holiday ? tr('School is closed today') : t('noClassesToday')}</p>
              {schedule.holiday && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{schedule.holiday.title}</p>}
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{schedule.upcoming.length > 0 && tr('Next classes on {0}.', schedule.upcomingDay)}</p>
              {schedule.upcoming.length > 0 && (
                <ul className="mt-3 w-full space-y-1.5 text-left">
                  {schedule.upcoming.slice(0, 3).map((slot, i) => (
                    <li key={slot.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                      <span className="w-5 text-center font-semibold text-slate-500 dark:text-slate-400">{i + 1}</span>
                      <span className="flex-1 break-words font-medium text-slate-700 dark:text-slate-200">{slot.courseTitle}</span>
                      <span className="font-medium text-slate-500 dark:text-slate-300">{slot.start}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <ol className="mt-4 flex-1 divide-y divide-slate-100 dark:divide-slate-800">
              {schedule.today.map((slot, index) => {
                const Icon = courseIconFor(slot.courseIcon);
                const status = slotStatus(slot);
                return (
                  <li key={slot.id} className={cn('-mx-2 flex min-h-[70px] items-center gap-3 px-2 py-3', status === 'ongoing' && 'rounded-xl bg-brand-50 dark:bg-brand-500/15')}>
                    <div className="flex w-10 shrink-0 flex-col items-center">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">P{index + 1}</span>
                      <span className={cn('mt-0.5 font-display text-sm font-semibold', status === 'ongoing' ? 'text-brand-600 dark:text-brand-300' : 'text-slate-700 dark:text-slate-200')}>{slot.start}</span>
                    </div>
                    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', courseGradientSafe(slot.courseColor))}>
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">{slot.courseTitle}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-600 dark:text-slate-300">
                        <span>{slot.teacherName}</span>
                        <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                      </p>
                    </div>
                    {status === 'ongoing' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white"><span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />{' '}{tr('Now')}</span>
                    ) : status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-label={tr('Completed')} />
                    ) : (
                      <span className="hidden shrink-0 text-xs text-slate-600 dark:text-slate-300 sm:block">{tr('until {0}', slot.end)}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-300"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> {schedule.today.length > 0 ? tr('Next up: {0}', schedule.today.find((s) => slotStatus(s) === 'upcoming')?.courseTitle ?? tr('All classes done for today')) : tr('Next: {0}', schedule.upcomingDay || '—')}</span>
          </div>
        </Card>

        {/* Results, progress and fees */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:col-span-12">
          <Card className="flex flex-col p-5 sm:p-6">
            <CardHeader title={t('overallGpa')} action={<MoreLink to="/student/exams">{tr('View results')}</MoreLink>} />
            <p className="mt-4 text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">{results.results.length ? results.overallGpa.toFixed(1) : '—'}<span className="ml-1.5 text-lg font-medium tracking-normal text-slate-600 dark:text-slate-300">/10</span></p>
            <ProgressBar value={results.results.length ? results.overallGpa * 10 : 0} className="mt-4" height="xs" label={t('overallGpa')} />
            <p className="mt-auto pt-4 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{tr('Grade {0}', results.results.length ? results.grade : '—')}{' · '}{tr('Best:')}{' '}<span className="font-semibold text-ink">{results.bestSubject?.subject ?? '—'}</span>{' '}{tr('· Focus:')}{' '}<span className="font-semibold text-ink">{results.focusSubject?.subject ?? '—'}</span></p>
          </Card>

          <Card className="flex flex-col p-5 sm:p-6">
            <CardHeader title={tr('Courses progress')} action={<MoreLink to="/student/courses">{t('viewAll')}</MoreLink>} />
            <p className="mt-4 text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">{completedLessons}<span className="ml-1.5 text-lg font-medium tracking-normal text-slate-600 dark:text-slate-300">/{totalLessons}</span></p>
            <ProgressBar value={percent(completedLessons, totalLessons)} className="mt-4" height="xs" label={tr('Lessons completed across courses')} />
            <p className="mt-auto pt-4 text-[13px] text-slate-600 dark:text-slate-300">{tr('Lessons completed across courses')}{' · '}{tr('{0}% avg', avgCourseProgress)}</p>
          </Card>

          <Card className="flex flex-col p-5 sm:col-span-2 sm:p-6 lg:col-span-1">
            <CardHeader title={fees.summary.due > 0 ? tr('Next fee due') : tr('Fees')} action={<MoreLink to="/student/fees">{t('viewAll')}</MoreLink>} />
            {fees.summary.due > 0 ? (
              <>
                <p className="mt-4 text-[34px] font-semibold leading-[44px] tracking-[-0.03em] tabular-nums text-ink"><CountUp text={formatINR(fees.summary.nextDueAmount)} /></p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <p className="text-[13px] text-slate-600 dark:text-slate-300">{tr('Due {0}', fees.summary.nextDueDate ? formatDate(fees.summary.nextDueDate) : '—')}</p>
                  <Button size="sm" onClick={() => navigate('/student/fees')}>{t('payNow')}</Button>
                </div>
              </>
            ) : <p className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.018em] text-ink">{tr('All dues cleared')}</p>}
          </Card>
        </div>
      </div>

      {/* The week so far and notices */}
      <div className="grid gap-5 lg:gap-6 xl:grid-cols-12">
        <Card className="flex flex-col p-5 sm:p-7 xl:col-span-8">
          <CardHeader
            title={t('weeklyActivity')} subtitle={tr('Lessons completed, work submitted and marks received in the last 7 days')}
            action={<Badge variant="slate">{tr('{0} active days', activeToday)}</Badge>}
          />
          {activeToday === 0 ? (
            <EmptyState compact icon={BarChart3} title={tr('Nothing in the last 7 days')} description={tr('Finish a lesson or submit an assignment and it will show here.')} className="flex-1" />
          ) : (<>
          <div className="mt-6 h-[280px] w-full">
            <ChartArea name="student-dashboard-1" width="100%" height="100%">
              <BarChart data={weekly} onClick={(state) => { if (typeof state?.activeTooltipIndex === 'number') setActiveDay(state.activeTooltipIndex); }} className="cursor-pointer" barGap={4} barCategoryGap="22%" margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value: string) => {
                    const point = weekly.find((p) => p.day === value);
                    return point?.isToday ? `${tr(value)} · ${tr('Today')}` : tr(value);
                  }}
                />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12 }} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip />} />
                {ACTIVITY_SERIES.filter(({ key }) => !hiddenSeries.includes(key)).map(({ key, label, color }) => (
                  <Bar isAnimationActive={false} key={key} dataKey={key} name={label} fill={color} shape={<RoundedBar />} maxBarSize={16} />
                ))}
              </BarChart>
            </ChartArea>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <SeriesToggle series={ACTIVITY_SERIES} hidden={hiddenSeries} onChange={setHiddenSeries} />
            <p aria-live="polite" className="text-[13px] text-slate-600 dark:text-slate-300">
              {activeDay !== null && weekly[activeDay]
                ? <><strong className="text-ink">{weekly[activeDay].date}:</strong>{' '}{tr('{0} lessons, {1} submitted, {2} marked', weekly[activeDay].lessons, weekly[activeDay].submitted, weekly[activeDay].marked)}</>
                : tr('Select a day for details.')}
            </p>
          </div>
          </>)}
        </Card>

        {/* Notifications */}
        <Card className="flex flex-col p-5 sm:p-7 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {unreadNotices.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-xs font-semibold text-white">{unreadNotices.length}</span>}
              </span>
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.012em] text-ink">{tr('Notifications')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} unread notice{1} for students', unreadNotices.length, unreadNotices.length === 1 ? '' : 's')}</p>
              </div>
            </div>
            <MoreLink to="/student/notices">{t('viewAll')}</MoreLink>
          </div>

          {notices.length === 0 && <EmptyState compact icon={Bell} title={tr('No notices yet')} />}
          <ul className="mt-4 flex-1 divide-y divide-slate-100 dark:divide-slate-800">
            {notices.slice(0, 5).map((notice) => {
              const meta = NOTICE_CATEGORY_META[notice.category];
              const Icon = meta.icon;
              const unread = !readIds.includes(notice.id);
              return (
                <li key={notice.id}>
                  <button
                    type="button" onClick={() => openNotice(notice.id)}
                    className="focus-ring group flex w-full items-start gap-3 rounded-xl px-1 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span className={cn('line-clamp-2 text-sm leading-snug text-slate-700 group-hover:text-brand-700 dark:text-slate-200 dark:group-hover:text-brand-300', unread && 'font-semibold text-ink')}>{notice.title}</span>
                        {unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-label={tr('Unread')} />}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-300">{tr(meta.label)} · {timeAgo(notice.date)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <FocusTimer courses={courses} />
      </div>
    </div>
  );
}
