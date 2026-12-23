import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Bell, BookOpen, CalendarClock, CalendarDays, CheckCircle2, ClipboardCheck, ClipboardList, Clock,
  GraduationCap, MapPin, Megaphone, Pin, Sparkles, TrendingUp, Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getTeacherDashboard, type TeacherDashboardData, type TeacherTodayClass } from '../../services/dashboardService';
import { ACTIVITY_META } from '../../lib/activityMeta';
import { NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { courseIconFor } from '../../lib/courseVisuals';
import {
  COURSE_GRADIENTS, cn, formatClock, formatDate, timeAgo, toISODate,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { StatCard } from '../../components/ui/StatCard';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

const CLASS_STATUS: Record<TeacherTodayClass['status'], { label: string; variant: BadgeVariant; accent: string; dot: string }> = {
  completed: { label: 'Completed', variant: 'emerald', accent: 'border-slate-200/70 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40', dot: 'bg-emerald-500' },
  ongoing: { label: 'In progress', variant: 'indigo', accent: 'border-brand-300 bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/[0.08]', dot: 'bg-brand-500 animate-pulse' },
  upcoming: { label: 'Upcoming', variant: 'sky', accent: 'border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900/60', dot: 'bg-sky-500' },
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function shortName(fullName: string): string {
  const cleaned = fullName.replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.|Prof\.)\s*/i, '').trim();
  return cleaned.split(/\s+/)[0] || fullName;
}

/** Teacher → Dashboard: today's schedule, grading queue, weekly pulse, courses and notices. */
export default function TeacherDashboard() {
  useDocumentTitle('Teacher Dashboard');
  const { user } = useApp();
  const navigate = useNavigate();
  const teacherId = user?.linkedId ?? 't1';
  const { data, loading, error, refetch } = useApi<TeacherDashboardData>(() => getTeacherDashboard(teacherId), [teacherId]);

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load your dashboard" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  const { teacher, stats, todayClasses, pendingSubmissions, myCourses, notices, recentActivities, weeklyActivity } = data;
  const ongoing = todayClasses.find((c) => c.status === 'ongoing') ?? null;
  const nextClass = ongoing ?? todayClasses.find((c) => c.status === 'upcoming') ?? null;
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const todayIso = toISODate(new Date());

  return (
    <div>
      <PageHeader
        title="Teacher Dashboard"
        description="Your classes, grading queue and students at a glance."
        actions={
          <>
            <Button variant="outline" size="sm" icon={CalendarDays} onClick={() => navigate('/teacher/timetable')}>Timetable</Button>
            <Button size="sm" icon={ClipboardCheck} onClick={() => navigate('/teacher/assignments')}>Grade submissions</Button>
          </>
        }
      />

      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-brand-800 to-brand-600 p-5 text-white shadow-card-hover sm:p-7"
        aria-label="Welcome banner"
      >
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-30" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full bg-saffron-400/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-52 w-52 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-1.5 backdrop-blur">
              <Avatar name={teacher.name} color={teacher.avatarColor} size="lg" />
            </div>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-200/90">
                <Sparkles className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" /> {greeting()}, {shortName(teacher.name)}
              </p>
              <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight sm:text-2xl">{teacher.name}</h2>
              <p className="mt-0.5 text-xs font-medium text-indigo-100/85">
                {teacher.designation}{teacher.designation.toLowerCase().includes(teacher.department.toLowerCase()) ? '' : ` · ${teacher.department}`} · {todayLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl bg-white/10 p-4 backdrop-blur sm:min-w-[280px]">
            {nextClass ? (
              <>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200/90">
                  <span className={cn('h-2 w-2 rounded-full', ongoing ? 'animate-pulse bg-emerald-400' : 'bg-saffron-300')} aria-hidden="true" />
                  {ongoing ? 'Happening now' : 'Up next today'}
                </p>
                <p className="truncate font-display text-base font-extrabold leading-tight">{nextClass.courseTitle}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-indigo-100/90">
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> {formatClock(nextClass.start)} – {formatClock(nextClass.end)}</span>
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {nextClass.room}</span>
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" /> {nextClass.className}</span>
                </p>
              </>
            ) : todayClasses.length > 0 ? (
              <>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200/90">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> All done for today
                </p>
                <p className="text-[13px] font-semibold leading-snug text-indigo-50">You’ve completed all {todayClasses.length} class{todayClasses.length === 1 ? '' : 'es'} scheduled for today. Great work!</p>
              </>
            ) : (
              <>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200/90">
                  <CalendarClock className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" /> No classes today
                </p>
                <p className="text-[13px] font-semibold leading-snug text-indigo-50">Enjoy the breather — catch up on grading or plan your next lesson.</p>
              </>
            )}
          </div>
        </div>
      </motion.section>

      {/* KPI cards */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Classes today" value={stats.classesToday} icon={CalendarClock} tone="indigo" hint={stats.classesToday > 0 ? `${todayClasses.filter((c) => c.status === 'completed').length} completed` : 'No periods on your timetable today'} />
        <StatCard label="Students taught" value={stats.totalStudents} icon={Users} tone="violet" hint={`Across ${stats.courses} course${stats.courses === 1 ? '' : 's'}`} />
        <StatCard label="Pending grading" value={stats.pendingGrading} icon={ClipboardCheck} tone="saffron" hint={stats.pendingGrading > 0 ? 'Submissions waiting for marks' : 'Grading queue is clear'} />
        <StatCard label="Graded this week" value={stats.gradedThisWeek} icon={CheckCircle2} tone="emerald" hint="Last 7 days" />
      </div>

      {/* Row 1: Today's classes + Pending grading */}
      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <Card className="overflow-hidden xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><CalendarClock className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Today’s classes</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{todayLabel}</p>
              </div>
            </div>
            <Link to="/teacher/timetable" className="focus-ring inline-flex items-center gap-1 rounded-md text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
              Full timetable <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {todayClasses.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No classes scheduled today"
              description="Your weekly timetable has no periods for today. Use the time to grade submissions or prepare upcoming lessons."
              action={<Button size="sm" variant="outline" icon={CalendarDays} onClick={() => navigate('/teacher/timetable')}>View weekly timetable</Button>}
            />
          ) : (
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayClasses.map((slot, i) => {
                const meta = CLASS_STATUS[slot.status];
                const Icon = courseIconFor(slot.courseIcon);
                return (
                  <motion.li
                    key={slot.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, delay: i * 0.05 }}
                    className="flex items-center gap-3 px-5 py-3.5 sm:gap-4 sm:px-6"
                  >
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold', slot.status === 'ongoing' ? 'bg-brand-600 text-white shadow-indigo' : slot.status === 'completed' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300')}>
                      {slot.period}
                    </span>
                    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}>
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{slot.courseTitle}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</span>
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                        <span className="hidden sm:inline-flex sm:items-center sm:gap-1"><Users className="h-3 w-3" aria-hidden="true" /> {slot.className}</span>
                      </p>
                    </div>
                    <Badge variant={meta.variant} dot className="shrink-0">{meta.label}</Badge>
                  </motion.li>
                );
              })}
            </ol>
          )}
        </Card>

        <Card className="overflow-hidden xl:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><ClipboardCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Awaiting grading</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Oldest submissions first</p>
              </div>
            </div>
            {stats.pendingGrading > 0 && <Badge variant="amber" dot>{stats.pendingGrading} pending</Badge>}
          </div>
          {pendingSubmissions.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All caught up!" description="There are no submissions waiting for marks right now." />
          ) : (
            <>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingSubmissions.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                    <Avatar name={a.studentName ?? 'Student'} color={a.studentAvatarColor ?? 'indigo'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{a.title}</p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {a.studentName ?? 'Student'}{a.studentRollNo ? ` · ${a.studentRollNo}` : ''} · {a.courseCode}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {a.submittedAt ? `Submitted ${timeAgo(a.submittedAt)}` : 'Submitted'} · out of {a.maxMarks}
                      </p>
                    </div>
                    <Button size="xs" variant="outline" onClick={() => navigate('/teacher/assignments')}>Grade</Button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-100 px-5 py-3 dark:border-slate-800 sm:px-6">
                <Button size="sm" fullWidth variant="secondary" iconRight={ArrowRight} onClick={() => navigate('/teacher/assignments')}>
                  Open grading workspace
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Row 2: Weekly activity + Notices */}
      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <Card className="p-5 sm:p-6 xl:col-span-7">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Weekly grading pulse</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Submissions received vs assignments graded over the last 7 days</p>
            </div>
          </div>
          <div className="mt-5 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyActivity} margin={{ top: 8, right: 8, left: -22, bottom: 0 }} barGap={4} barCategoryGap="26%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => `${v} assignment${Number(v) === 1 ? '' : 's'}`} />} />
                <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} iconType="circle" iconSize={8} />
                <Bar dataKey="submissions" name="Submitted" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={24} />
                <Bar dataKey="graded" name="Graded" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden xl:col-span-5">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><Megaphone className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Notices for faculty</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Latest circulars and announcements</p>
            </div>
          </div>
          {notices.length === 0 ? (
            <EmptyState icon={Bell} title="No notices right now" description="New circulars for teachers will appear here." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {notices.map((n) => {
                const meta = NOTICE_CATEGORY_META[n.category];
                const Icon = meta.icon;
                return (
                  <li key={n.id} className="flex items-start gap-3 px-5 py-3.5 sm:px-6">
                    <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {n.pinned && <Badge variant="amber" icon={Pin}>Pinned</Badge>}
                        <Badge variant={meta.tone}>{meta.label}</Badge>
                      </div>
                      <p className="mt-1.5 text-[13px] font-bold leading-snug text-slate-900 dark:text-white">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{n.content}</p>
                      <p className="mt-1 text-[10px] font-semibold text-slate-600 dark:text-slate-400">{formatDate(n.date)} · {n.author}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Row 3: My courses + Recent activity */}
      <div className="mt-5 grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">My courses</h2>
            <Link to="/teacher/classes" className="focus-ring inline-flex items-center gap-1 rounded-md text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
              View all classes <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {myCourses.length === 0 ? (
            <Card className="p-6"><EmptyState icon={BookOpen} title="No courses assigned yet" description="Once the administration assigns you to a course, it will show up here." /></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {myCourses.map((c, i) => {
                const Icon = courseIconFor(c.icon);
                return (
                  <motion.article
                    key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                    className="card card-hover overflow-hidden"
                  >
                    <div className={cn('relative flex items-start justify-between gap-3 bg-gradient-to-br p-4 text-white', COURSE_GRADIENTS[c.color] ?? COURSE_GRADIENTS.indigo)}>
                      <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" aria-hidden="true" />
                      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <span className="relative rounded-lg bg-black/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur">{c.code}</span>
                    </div>
                    <div className="p-4">
                      <h3 className="line-clamp-1 font-display text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white">{c.title}</h3>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{c.className}</p>
                      <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> <strong className="font-extrabold text-slate-800 dark:text-slate-100">{c.students}</strong> students</span>
                        <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> <strong className="font-extrabold text-slate-800 dark:text-slate-100">{c.lessons}</strong> lessons</span>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>

        <Card className="overflow-hidden xl:col-span-5">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Recent activity</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">What’s happening across the campus</p>
            </div>
          </div>
          {recentActivities.length === 0 ? (
            <EmptyState icon={ClipboardList} title="Nothing new yet" description="Campus activity will show up here as it happens." />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentActivities.map((act) => {
                const meta = ACTIVITY_META[act.type] ?? ACTIVITY_META.announcement;
                const Icon = meta.icon;
                return (
                  <li key={act.id} className="flex items-start gap-3 px-5 py-3 sm:px-6">
                    <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold leading-snug text-slate-800 dark:text-slate-100">{act.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{act.description}</p>
                      <p className="mt-1 text-[10px] font-semibold text-slate-600 dark:text-slate-400">{timeAgo(act.timestamp)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <p className="mt-6 text-[11px] text-slate-600 dark:text-slate-400">Data as of {todayIso.split('-').reverse().join('/')} · figures refresh each time you open this page.</p>
    </div>
  );
}
