import { Link, useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, BarChart3, Bell, BookOpen, CalendarClock, CalendarDays, CheckCircle2, Clock,
  Flame, GraduationCap, MapPin, PartyPopper, Sparkles, TrendingUp, Trophy,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentAttendance } from '../../services/attendanceService';
import { getStudentResults } from '../../services/examService';
import { getStudentById } from '../../services/studentService';
import { getStudentWeeklyActivity } from '../../services/dashboardService';
import { getStudentFees } from '../../services/feeService';
import { listAssignments } from '../../services/assignmentService';
import { getStudentCourses, getStudentTimetable } from '../../services/courseService';
import { getReadNoticeIds, listNotices, markNoticeRead } from '../../services/noticeService';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ProgressRing, ProgressBar } from '../../components/ui/Progress';
import { Countdown } from '../../components/ui/Countdown';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState, EmptyState } from '../../components/ui/EmptyState';
import { courseIconFor } from '../../lib/courseVisuals';
import { NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { COURSE_GRADIENTS, DAY_NAMES, cn, formatDate, formatINR, formatClock, getAcademicTerm, timeAgo, timeToMinutes, percent } from '../../lib/utils';
import type { AssignmentWithCourse } from '../../services/assignmentService';
import type { EnrichedSlot } from '../../services/courseService';

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function courseGradientSafe(color: string): string {
  return COURSE_GRADIENTS[color] ?? COURSE_GRADIENTS.indigo;
}

function greetingKey(): string {
  const h = new Date().getHours();
  if (h < 12) return 'goodMorning';
  if (h < 17) return 'goodAfternoon';
  return 'goodEvening';
}

/** Today's schedule (or the next weekday that has classes). */
function useTodaySchedule(timetable: EnrichedSlot[] | null) {
  return useMemo(() => {
    if (!timetable) return { today: [] as EnrichedSlot[], upcoming: [] as EnrichedSlot[], upcomingDay: '', isToday: true };
    const currentDay = DAY_NAMES[new Date().getDay()];
    const today = timetable.filter((s) => s.day === currentDay).sort((a, b) => a.start.localeCompare(b.start));
    let upcomingDay = '';
    let upcoming: EnrichedSlot[] = [];
    for (let offset = 1; offset <= 7; offset += 1) {
      const d = DAY_NAMES[(new Date().getDay() + offset) % 7];
      const slots = timetable.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
      if (slots.length > 0) { upcomingDay = d; upcoming = slots; break; }
    }
    return { today, upcoming, upcomingDay, isToday: true };
  }, [timetable]);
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

/** Decorative hero illustration: student with books, cap and the Indian flag. */
function StudentHeroArt() {
  return (
    <svg viewBox="0 0 300 230" className="h-full w-full drop-shadow-xl" role="presentation" aria-hidden="true">
      <defs>
        <linearGradient id="heroShirt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
        <linearGradient id="heroBack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
        </linearGradient>
      </defs>

      {/* backdrop */}
      <circle cx="152" cy="118" r="104" fill="url(#heroBack)" />
      <circle cx="152" cy="118" r="82" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" strokeDasharray="5 8" />
      <ellipse cx="152" cy="212" rx="86" ry="10" fill="rgba(15,23,42,0.18)" />

      {/* flag pole + tricolour */}
      <g transform="translate(226 44)">
        <rect x="0" y="0" width="3.5" height="132" rx="1.75" fill="#fde68a" />
        <circle cx="1.75" cy="-2" r="4" fill="#fbbf24" />
        <g className="origin-left animate-[flagWave_3.2s_ease-in-out_infinite]">
          <path d="M3.5 6c16-6 28 6 44 0v46c-16 6-28-6-44 0V6Z" fill="#ffffff" />
          <path d="M3.5 6c12-4.5 22 2 34 2.5V24c-12 .8-22-5-34-4V6Z" fill="#f97316" />
          <path d="M3.5 34c12-1 22 4.5 34 3.5V52c-12-6-22-6-34-5V34Z" fill="#16a34a" />
          <circle cx="25" cy="29" r="6.5" fill="none" stroke="#1e3a8a" strokeWidth="1.6" />
          <circle cx="25" cy="29" r="1.6" fill="#1e3a8a" />
          {Array.from({ length: 12 }).map((_, i) => (
            <line key={i} x1="25" y1="29" x2={25 + 6 * Math.cos((i * Math.PI) / 6)} y2={29 + 6 * Math.sin((i * Math.PI) / 6)} stroke="#1e3a8a" strokeWidth="0.7" />
          ))}
        </g>
      </g>

      {/* student */}
      <g>
        {/* legs */}
        <rect x="116" y="176" width="22" height="36" rx="10" fill="#312e81" />
        <rect x="150" y="176" width="22" height="36" rx="10" fill="#312e81" />
        <rect x="110" y="206" width="32" height="10" rx="5" fill="#0f172a" />
        <rect x="146" y="206" width="32" height="10" rx="5" fill="#0f172a" />
        {/* body */}
        <path d="M104 174c0-30 16-48 42-48s42 18 42 48c0 8-6 12-14 12h-56c-8 0-14-4-14-12Z" fill="url(#heroShirt)" />
        {/* collar + tie */}
        <path d="M132 128l14 12 14-12-6-4h-16l-6 4Z" fill="#c7d2fe" />
        <path d="M144 140l6 4 6-4-2 28-4 5-4-5-2-28Z" fill="#f97316" />
        {/* id card */}
        <rect x="160" y="160" width="18" height="14" rx="3" fill="#4338ca" />
        <rect x="163" y="164" width="12" height="2.5" rx="1.25" fill="#c7d2fe" />
        <rect x="163" y="168" width="8" height="2.5" rx="1.25" fill="#a5b4fc" />
        {/* arm holding books */}
        <path d="M104 152c-12 10-16 24-10 34 4 6 12 6 18 2l16-12" fill="none" stroke="#e0e7ff" strokeWidth="16" strokeLinecap="round" />
        {/* books in arm */}
        <g transform="rotate(-10 98 196)">
          <rect x="72" y="188" width="62" height="12" rx="4" fill="#f97316" />
          <rect x="76" y="177" width="58" height="12" rx="4" fill="#38bdf8" />
          <rect x="80" y="166" width="52" height="12" rx="4" fill="#34d399" />
          <rect x="80" y="166" width="10" height="12" rx="4" fill="rgba(255,255,255,0.35)" />
          <rect x="76" y="177" width="10" height="12" rx="4" fill="rgba(255,255,255,0.35)" />
          <rect x="72" y="188" width="10" height="12" rx="4" fill="rgba(255,255,255,0.35)" />
        </g>
        {/* other arm with notebook raised */}
        <path d="M188 156c14 2 24 12 24 24 0 8-6 13-14 12-8-1-14-8-18-18" fill="none" stroke="#e0e7ff" strokeWidth="16" strokeLinecap="round" />
        {/* head */}
        <circle cx="146" cy="104" r="30" fill="#f2b98a" />
        {/* hair */}
        <path d="M116 104c-4-22 8-38 30-38 22 0 34 14 30 38-4-10-12-16-22-17-8 6-22 8-38 17Z" fill="#1f2937" />
        {/* eyes + smile */}
        <circle cx="137" cy="106" r="3" fill="#1f2937" />
        <circle cx="157" cy="106" r="3" fill="#1f2937" />
        <circle cx="136" cy="105" r="1" fill="#ffffff" />
        <circle cx="156" cy="105" r="1" fill="#ffffff" />
        <path d="M139 118c4 5 12 5 16 0" fill="none" stroke="#9a3412" strokeWidth="2.6" strokeLinecap="round" />
        {/* graduation cap */}
        <path d="M146 46 96 66l50 20 50-20-50-20Z" fill="#1e1b4b" />
        <path d="M122 77v16c0 10 11 17 24 17s24-7 24-17V77l-24 9-24-9Z" fill="#312e81" />
        <path d="M196 66v30" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
        <circle cx="196" cy="98" r="4.5" fill="#fbbf24" />
      </g>

      {/* floating sparkles */}
      <g fill="#fde68a">
        <circle cx="52" cy="54" r="3" />
        <circle cx="76" cy="30" r="2" />
        <circle cx="250" cy="180" r="2.5" />
        <path d="M40 96l2.5 6 6 2.5-6 2.5L40 113l-2.5-6-6-2.5 6-2.5L40 96Z" fill="#fff" opacity="0.9" />
        <path d="M244 24l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#fde68a" />
      </g>
    </svg>
  );
}

/** Bar shape with rounded top corners for the weekly chart. */
function RoundedBar(props: { x?: number; y?: number; width?: number; height?: number; fill?: string; radius?: number }) {
  const { x = 0, y = 0, width = 0, height = 0, fill = '#6366f1' } = props;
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
    const [student, courses, timetable, assignments, attendance, results, weekly, notices, readIds, fees] = await Promise.all([
      getStudentById(studentId),
      getStudentCourses(studentId),
      getStudentTimetable(studentId),
      listAssignments({ studentId }),
      getStudentAttendance(studentId),
      getStudentResults(studentId),
      getStudentWeeklyActivity(studentId),
      listNotices('students'),
      getReadNoticeIds(user?.id ?? 's1'),
      getStudentFees(studentId),
    ]);
    return { student, courses, timetable, assignments, attendance, results, weekly, notices, readIds, fees };
  }, [studentId, user?.id]);

  const schedule = useTodaySchedule(data?.timetable ?? null);

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load your dashboard" message={error ?? 'Please try again.'} onRetry={refetch} />
      </Card>
    );
  }

  const { student, courses, assignments, attendance, results, weekly, notices, readIds, fees } = data;
  const attendancePercent = attendance.summary.percent;
  const upcoming = assignments
    .filter((a) => a.status === 'pending' || a.status === 'overdue')
    .sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));
  const pendingUpcoming = upcoming.slice(0, 4);
  const totalLessons = courses.reduce((sum, c) => sum + c.totalLessons, 0);
  const completedLessons = courses.reduce((sum, c) => sum + c.completedCount, 0);
  const avgCourseProgress = courses.length ? Math.round(courses.reduce((sum, c) => sum + c.progress, 0) / courses.length) : 0;
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const unreadNotices = notices.filter((n) => !readIds.includes(n.id));
  const activeToday = weekly.filter((p) => p.coursesWatched > 0 || p.assignmentsSubmitted > 0).length;

  const openNotice = async (noticeId: string) => {
    try {
      if (user) await markNoticeRead(user.id, noticeId);
    } catch { /* non-blocking */ }
    navigate('/student/notices');
  };

  return (
    <div className="space-y-5">
      {/* Page heading row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-saffron-800 dark:text-saffron-400">{todayLabel}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
            {t(greetingKey())}, <span className="text-gradient">{student.name.split(' ')[0]}</span> 👋
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t('keepLearning')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="indigo" dot size="md">{student.classSection.replace(' - ', ' · ')}</Badge>
          <Badge variant="slate" size="md">Roll No · {student.rollNo}</Badge>
        </div>
      </div>

      {/* Row 1: welcome banner + attendance */}
      <div className="grid gap-5 xl:grid-cols-12">
        <motion.section
          initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
          className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#5b21b6] via-[#4338ca] to-[#f97316] p-6 text-white shadow-card-hover sm:p-8 xl:col-span-8"
          aria-labelledby="welcome-title"
        >
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
          <div className="pointer-events-none absolute -left-10 -top-16 h-56 w-56 rounded-full bg-fuchsia-400/30 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute bottom-0 right-1/4 h-56 w-56 rounded-full bg-saffron-300/40 blur-3xl" aria-hidden="true" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-saffron-200" aria-hidden="true" /> Academic Year {student.academicYear} · {getAcademicTerm()}
              </span>
              <h2 id="welcome-title" className="mt-3.5 font-display text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
                {t('welcomeBackName', { name: student.name.split(' ')[0] })}! <span className="hidden sm:inline" aria-hidden="true">🎓</span>
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-indigo-100/90">
                {t('quoteLine1')} {t('quoteLine2')}{' '}
                <span className="font-semibold text-saffron-200">{t('quoteAttribution')}</span>
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button" onClick={() => navigate('/student/assignments')}
                  className="focus-ring inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-bold text-brand-700 shadow-lg shadow-indigo-950/20 transition hover:bg-indigo-50 "
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" /> {upcoming.length} {t('upcomingAssignments')}
                </button>
                <button
                  type="button" onClick={() => navigate('/student/courses')}
                  className="focus-ring inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-[13px] font-bold text-white backdrop-blur transition hover:bg-white/20 "
                >
                  Continue learning <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="relative mx-auto hidden h-[210px] w-[260px] shrink-0 sm:block lg:block">
              <StudentHeroArt />
              <div className="absolute -left-2 top-3 flex items-center gap-1.5 rounded-xl bg-white/95 px-2.5 py-1.5 text-[11px] font-extrabold text-navy-900 shadow-lg">
                <Trophy className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> GPA {results.overallGpa}
              </div>
              <div className="absolute -bottom-1 right-0 flex items-center gap-1.5 rounded-xl bg-white/95 px-2.5 py-1.5 text-[11px] font-extrabold text-navy-900 shadow-lg">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" /> {attendancePercent}% Attendance
              </div>
            </div>
          </div>
        </motion.section>

        {/* Attendance card */}
        <Card className="flex flex-col p-6 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">{t('attendance')}</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Overall · last {attendance.summary.total} school days</p>
            </div>
            <Link to="/student/attendance" className="focus-ring inline-flex items-center gap-1 rounded-lg text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-300">
              {t('viewAll')} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
            <ProgressRing value={attendancePercent} size={158} strokeWidth={14} color="#059669" colorEnd="#34d399" label={`Attendance ${attendancePercent}%`}>
              <span className="font-display text-[34px] font-extrabold leading-none text-emerald-600 dark:text-emerald-400">{attendancePercent}%</span>
              <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t('present')}</span>
            </ProgressRing>
            <div className="grid w-full max-w-[220px] grid-cols-3 gap-2 sm:max-w-none sm:flex-1 xl:max-w-[220px] xl:flex-none 2xl:max-w-none 2xl:flex-1">
              {[
                { label: t('present'), value: attendance.summary.present - attendance.summary.late, color: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10' },
                { label: 'Late', value: attendance.summary.late, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-500/10' },
                { label: t('absent'), value: attendance.summary.absent, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-500/10' },
              ].map((item) => (
                <div key={item.label} className={cn('rounded-2xl px-2 py-3 text-center', item.bg)}>
                  <p className={cn('font-display text-xl font-extrabold leading-none', item.color)}>{item.value}</p>
                  <p className="mt-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2.5 rounded-2xl bg-emerald-50/80 px-3.5 py-3 dark:bg-emerald-500/10">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white"><TrendingUp className="h-4 w-4" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">{t('excellentPerformance')}</p>
              <p className="truncate text-[11px] text-emerald-800 dark:text-emerald-300/80">{t('greatAttendance')}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Row 2: assignments + today's classes + GPA */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Upcoming assignments */}
        <Card className="flex flex-col p-4 sm:p-6 xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><CalendarClock className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">{t('upcomingAssignments')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{upcoming.length} pending · due soon</p>
              </div>
            </div>
            <Link to="/student/assignments" className="focus-ring inline-flex items-center gap-1 rounded-lg text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-300">
              {t('viewAll')} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4 flex-1">
            {pendingUpcoming.length === 0 ? (
              <EmptyState compact icon={PartyPopper} title="All caught up!" description="You have no pending assignments right now." />
            ) : (
              <ul className="space-y-2.5">
                {pendingUpcoming.map((a: AssignmentWithCourse) => {
                  const Icon = courseIconFor(a.courseIcon);
                  const overdue = a.status === 'overdue' || +new Date(a.dueDate) < Date.now();
                  return (
                    <li key={a.id}>
                      <Link
                        to={`/student/assignments/${a.id}`}
                        className="focus-ring group flex flex-wrap items-center gap-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-3 transition hover:border-brand-200 hover:bg-white hover:shadow-card dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-brand-500/40 dark:hover:bg-slate-900"
                      >
                        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', 'bg-gradient-to-br text-white shadow-sm', courseGradientSafe(a.courseColor))}>
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{a.title}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">{a.courseTitle} · Due {formatDate(a.dueDate)}, {formatClock(new Date(a.dueDate).toTimeString().slice(0, 5))}</span>
                        </span>
                        <span className="ml-auto max-w-full">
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
              { label: 'Pending', value: assignments.filter((a) => a.status === 'pending').length, tone: 'text-amber-600 dark:text-amber-400' },
              { label: 'Submitted', value: assignments.filter((a) => a.status === 'submitted').length, tone: 'text-sky-600 dark:text-sky-400' },
              { label: 'Graded', value: assignments.filter((a) => a.status === 'graded').length, tone: 'text-emerald-700 dark:text-emerald-400' },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className={cn('font-display text-lg font-extrabold', s.tone)}>{s.value}</p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* Today's classes */}
        <Card className="flex flex-col p-6 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">{t('todaysClasses')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {schedule.today.length > 0 ? `${schedule.today.length} periods · ${schedule.today[0].start} – ${schedule.today[schedule.today.length - 1].end}` : DAY_NAMES[new Date().getDay()]}
                </p>
              </div>
            </div>
            <Link to="/student/timetable" className="focus-ring rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800" aria-label={t('viewTimetable')} title={t('viewTimetable')}>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {schedule.today.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-5 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-saffron-50 text-brand-500 dark:from-brand-500/15 dark:to-saffron-500/10 dark:text-brand-300">
                <PartyPopper className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100">{t('noClassesToday')}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Enjoy your day! {schedule.upcoming.length > 0 && `Next classes on ${schedule.upcomingDay}.`}</p>
              {schedule.upcoming.length > 0 && (
                <ul className="mt-3 w-full space-y-1.5 text-left">
                  {schedule.upcoming.slice(0, 3).map((slot, i) => (
                    <li key={slot.id} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                      <span className="w-5 text-center font-bold text-slate-400">{i + 1}</span>
                      <span className="flex-1 truncate font-semibold text-slate-700 dark:text-slate-200">{slot.courseTitle}</span>
                      <span className="font-medium text-slate-500 dark:text-slate-400">{slot.start}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <ol className="mt-4 flex-1 space-y-2.5">
              {schedule.today.map((slot, index) => {
                const Icon = courseIconFor(slot.courseIcon);
                const status = slotStatus(slot);
                return (
                  <li key={slot.id} className={cn('flex items-center gap-3 rounded-2xl border p-3 transition', status === 'ongoing' ? 'border-brand-200 bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40')}>
                    <div className="flex w-10 shrink-0 flex-col items-center">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">P{index + 1}</span>
                      <span className={cn('mt-0.5 font-display text-sm font-extrabold', status === 'ongoing' ? 'text-brand-600 dark:text-brand-300' : 'text-slate-700 dark:text-slate-200')}>{slot.start}</span>
                    </div>
                    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', courseGradientSafe(slot.courseColor))}>
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{slot.courseTitle}</p>
                      <p className="mt-0.5 flex items-center gap-2 truncate text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="truncate">{slot.teacherName}</span>
                        <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                      </p>
                    </div>
                    {status === 'ongoing' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" /> LIVE</span>
                    ) : status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-label="Completed" />
                    ) : (
                      <span className="shrink-0 text-[11px] font-semibold text-slate-600 dark:text-slate-400">{slot.start}–{slot.end}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> {schedule.today.length > 0 ? `Next up: ${schedule.today.find((s) => slotStatus(s) === 'upcoming')?.courseTitle ?? 'All classes done for today'}` : `Next: ${schedule.upcomingDay || '—'}`}</span>
            <Link to="/student/timetable" className="focus-ring font-bold text-brand-600 hover:text-brand-700 dark:text-brand-300">{t('viewTimetable')}</Link>
          </div>
        </Card>

        {/* GPA + Fees + quick stats */}
        <div className="flex flex-col gap-5 xl:col-span-3">
          <section className="relative flex-1 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-500 p-6 text-white shadow-card-hover" aria-labelledby="gpa-title">
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-10 -left-8 h-32 w-32 rounded-full bg-saffron-300/25 blur-xl" aria-hidden="true" />
            <div className="relative flex items-start justify-between">
              <div>
                <p id="gpa-title" className="text-xs font-semibold uppercase tracking-wider text-indigo-100/80">{t('overallGpa')}</p>
                <p className="mt-2 font-display text-[44px] font-extrabold leading-none tracking-tight">{results.overallGpa.toFixed(1)}<span className="ml-1 text-lg font-semibold text-indigo-200/80">/10</span></p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur"><GraduationCap className="h-5 w-5" aria-hidden="true" /></span>
            </div>
            <div className="relative mt-4">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                <motion.div initial={{ width: 0 }} animate={{ width: `${(results.overallGpa / 10) * 100}%` }} transition={{ duration: 1, ease: 'easeOut' }} className="h-full rounded-full bg-gradient-to-r from-saffron-300 to-emerald-300" />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold"><TrendingUp className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> {results.grade} · {t('excellentPerformance')}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-indigo-100/80">
                Best: <span className="font-bold text-white">{results.bestSubject?.subject ?? '—'}</span> · Focus: <span className="font-bold text-white">{results.focusSubject?.subject ?? '—'}</span>
              </p>
            </div>
            <Link to="/student/exams" className="focus-ring relative mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur transition hover:bg-white/25">
              View results <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </section>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Courses progress</p>
              <Badge variant="indigo">{avgCourseProgress}% avg</Badge>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">{completedLessons}</span>
              <span className="text-sm text-slate-500 dark:text-slate-400">/ {totalLessons} lessons completed</span>
            </div>
            <ProgressBar value={percent(completedLessons, totalLessons)} className="mt-3" label="Lessons completed across courses" />
            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{fees.summary.due > 0 ? 'Next fee due' : 'Fees'}</p>
                <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                  {fees.summary.due > 0 ? `${formatINR(fees.summary.nextDueAmount)} · ${fees.summary.nextDueDate ? formatDate(fees.summary.nextDueDate) : '—'}` : 'All dues cleared 🎉'}
                </p>
              </div>
              <Button size="xs" variant={fees.summary.due > 0 ? 'saffron' : 'outline'} onClick={() => navigate('/student/fees')}>
                {fees.summary.due > 0 ? t('payNow') : t('fees')}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Row 3: weekly activity + notifications */}
      <div className="grid gap-5 xl:grid-cols-12">
        <Card className="p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">{t('weeklyActivity')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('weeklyActivitySub')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-saffron-700 dark:bg-orange-500/15 dark:text-orange-300">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" /> {activeToday}-day streak
              </span>
              <Badge variant="slate">{t('last7Days')}</Badge>
            </div>
          </div>

          <div className="mt-5 h-[268px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly} barGap={4} barCategoryGap="22%" margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(value: string) => {
                    const point = weekly.find((p) => p.day === value);
                    return point?.isToday ? `${value} · Today` : value;
                  }}
                />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(value, name) => `${value}${name === 'Hours spent' ? ' hrs' : ''}`} />} />
                <Bar dataKey="coursesWatched" name="Lessons watched" fill="#4f46e5" shape={<RoundedBar />} maxBarSize={16} />
                <Bar dataKey="assignmentsSubmitted" name="Assignments submitted" fill="#f97316" shape={<RoundedBar />} maxBarSize={16} />
                <Bar dataKey="quizzesAttempted" name="Quizzes attempted" fill="#10b981" shape={<RoundedBar />} maxBarSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-600" aria-hidden="true" /> Lessons watched</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-saffron-500" aria-hidden="true" /> Assignments submitted</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" /> Quizzes attempted</span>
            <span className="ml-auto hidden sm:inline">Total study time this week: <span className="font-bold text-slate-700 dark:text-slate-200">{weekly.reduce((s, p) => s + p.hoursSpent, 0)} hrs</span></span>
          </div>
        </Card>

        {/* Notifications */}
        <Card className="flex flex-col p-6 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {unreadNotices.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{unreadNotices.length}</span>}
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">Notifications</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{unreadNotices.length} unread notice{unreadNotices.length === 1 ? '' : 's'} for students</p>
              </div>
            </div>
            <Link to="/student/notices" className="focus-ring inline-flex items-center gap-1 rounded-lg text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-300">
              {t('viewAll')} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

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
                        <span className={cn('line-clamp-2 text-[13px] leading-snug text-slate-700 group-hover:text-brand-700 dark:text-slate-200 dark:group-hover:text-brand-300', unread && 'font-bold text-slate-900 dark:text-white')}>{notice.title}</span>
                        {unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-label="Unread" />}
                      </span>
                      <span className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400">{meta.label} · {timeAgo(notice.date)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {/* Motivational footer strip */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45 }}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-700 via-violet-600 to-saffron-500 px-6 py-5 text-white shadow-card sm:px-8"
      >
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-saffron-300/40 blur-2xl" aria-hidden="true" />
        <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur"><Flame className="h-6 w-6 text-saffron-200" aria-hidden="true" /></span>
            <div>
              <p className="font-display text-lg font-extrabold leading-tight sm:text-xl">{t('streakTitle')}</p>
              <p className="mt-0.5 text-sm text-indigo-100/85">{t('streakSub')}</p>
            </div>
          </div>
          <button
            type="button" onClick={() => navigate('/student/courses')}
            className="focus-ring inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-bold text-brand-700 shadow-lg shadow-indigo-950/20 transition hover:bg-indigo-50 "
          >
            Continue learning <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </motion.section>
    </div>
  );
}
