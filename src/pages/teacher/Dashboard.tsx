import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Bell, BookOpen, CalendarClock, CalendarDays, CheckCircle2, ClipboardCheck, ClipboardList, Clock,
  MapPin, Pin, Users,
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
import { Card, CardHeader } from '../../components/ui/Card';
import { MoreLink } from '../../components/ui/MoreLink';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { StatCard } from '../../components/ui/StatCard';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { DashboardSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr, dateLocale } from '../../lib/tr';

const CLASS_STATUS: Record<TeacherTodayClass['status'], { label: string; variant: BadgeVariant; accent: string; dot: string }> = {
  completed: { label: 'Completed', variant: 'emerald', accent: 'border-slate-200/70 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40', dot: 'bg-emerald-500' },
  ongoing: { label: 'In progress', variant: 'indigo', accent: 'border-brand-300 bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/[0.08]', dot: 'bg-brand-500' },
  upcoming: { label: 'Upcoming', variant: 'sky', accent: 'border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900/60', dot: 'bg-sky-500' },
};

/** Teacher → Dashboard: today's schedule, grading queue, weekly pulse, courses and notices. */
export default function TeacherDashboard() {
  useDocumentTitle('Teacher Dashboard');
  const { user } = useApp();
  const navigate = useNavigate();
  const teacherId = user?.linkedId ?? 't1';
  const { data, loading, error, refetch } = useApi<TeacherDashboardData>(() => getTeacherDashboard(teacherId), [teacherId]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load your dashboard')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
      </Card>
    );
  }

  const { teacher, stats, todayClasses, pendingSubmissions, myCourses, notices, recentActivities, weeklyActivity } = data;
  const ongoing = todayClasses.find((c) => c.status === 'ongoing') ?? null;
  const nextClass = ongoing ?? todayClasses.find((c) => c.status === 'upcoming') ?? null;
  const todayLabel = new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const todayIso = toISODate(new Date());

  return (
    <div>
      <PageHeader
        title={tr('Dashboard')}
        description={todayLabel}
        actions={
          <>
            <Button variant="outline" icon={CalendarDays} onClick={() => navigate('/teacher/timetable')}>{tr('Timetable')}</Button>
            <Button icon={ClipboardCheck} onClick={() => navigate('/teacher/assignments')}>{tr('Grade submissions')}</Button>
          </>
        }
      />

      <div className="space-y-5 lg:space-y-6">
        {/* Today first: the class happening now or next, the day's list, and work to grade */}
        <div className="grid items-start gap-5 lg:gap-6 xl:grid-cols-12">
          <div className="contents xl:col-span-7 xl:block xl:space-y-6">
          <section className="paper order-1 min-w-0 rounded-2xl p-5 sm:p-7" aria-labelledby="today-title">
            <div className="flex items-center gap-3">
              <Avatar name={teacher.name} color={teacher.avatarColor} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{teacher.name}</p>
                <p className="text-[13px] leading-snug text-slate-600 dark:text-slate-300">
                  {teacher.designation}{teacher.designation.toLowerCase().includes(teacher.department.toLowerCase()) ? '' : ` · ${teacher.department}`}
                </p>
              </div>
            </div>

            <div className="mt-6">
              {nextClass ? (
                <>
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                    <span className={cn('h-2 w-2 rounded-full', ongoing ? 'bg-emerald-500' : 'bg-brand-500')} aria-hidden="true" />
                    {ongoing ? tr('Happening now') : tr('Up next today')}
                  </p>
                  <p className="mt-1.5 break-words text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-slate-900 dark:text-white sm:text-[30px]">{nextClass.courseTitle}</p>
                  <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[15px] text-slate-700 dark:text-slate-200">
                    <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" /> {formatClock(nextClass.start)} – {formatClock(nextClass.end)}</span>
                    <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" /> {nextClass.room}</span>
                    <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" /> {nextClass.className}</span>
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[26px] font-semibold leading-[1.15] tracking-[-0.02em] text-slate-900 dark:text-white sm:text-[30px]">{todayClasses.length > 0 ? tr('All done for today') : tr('No classes today')}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {todayClasses.length > 0 ? tr('You’ve completed all {0} class{1} scheduled for today.', todayClasses.length, todayClasses.length === 1 ? '' : 'es') : tr('You can catch up on grading or plan the next lesson.')}
                  </p>
                </>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between gap-3 border-t border-[color:var(--hairline)] pt-4">
              <h2 id="today-title" className="text-[17px] font-semibold tracking-[-0.012em] text-slate-900 dark:text-white">{tr('Today’s classes')}</h2>
              <MoreLink to="/teacher/timetable">{tr('Full timetable')}</MoreLink>
            </div>
            {todayClasses.length === 0 ? (
              <EmptyState
                compact icon={CalendarClock} title={tr('No classes scheduled today')}
                description={tr('Your weekly timetable has no periods for today. Use the time to grade submissions or prepare upcoming lessons.')}
                action={<Button size="sm" variant="outline" icon={CalendarDays} onClick={() => navigate('/teacher/timetable')}>{tr('View weekly timetable')}</Button>}
              />
            ) : (
              <ol className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayClasses.map((slot, i) => {
                  const meta = CLASS_STATUS[slot.status];
                  const Icon = courseIconFor(slot.courseIcon);
                  return (
                    <motion.li
                      key={slot.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: i * 0.05 }}
                      className="flex items-center gap-3 py-3.5 sm:gap-4"
                    >
                      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', slot.status === 'ongoing' ? 'bg-brand-600 text-white' : slot.status === 'completed' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300')}>
                        {slot.period}
                      </span>
                      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}>
                        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words text-sm font-semibold text-slate-900 dark:text-white">{slot.courseTitle}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                          <span className="hidden sm:inline-flex sm:items-center sm:gap-1"><Users className="h-3 w-3" aria-hidden="true" /> {slot.className}</span>
                        </p>
                      </div>
                      <Badge variant={meta.variant} dot className="shrink-0">{tr(meta.label)}</Badge>
                    </motion.li>
                  );
                })}
              </ol>
            )}
          </section>

            <Card className="order-3 min-w-0 p-5 sm:p-7">
              <CardHeader title={tr('Submissions and grading')} subtitle={tr('Submissions received vs assignments graded over the last 7 days')} action={<MoreLink to="/teacher/assignments">{tr('View all')}</MoreLink>} />
              {weeklyActivity.some((d) => d.submissions || d.graded) ? (
                <div className="mt-6 h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyActivity} margin={{ top: 8, right: 8, left: -22, bottom: 0 }} barGap={4} barCategoryGap="26%">
                      <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                      <XAxis dataKey="day" tickFormatter={(d: string) => tr(d)} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                      <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 12, fontWeight: 500 }} iconType="circle" iconSize={8} />
                      <Bar dataKey="submissions" name={tr('Submitted')} fill="var(--chart-sky)" radius={[6, 6, 0, 0]} maxBarSize={24} />
                      <Bar dataKey="graded" name={tr('Graded')} fill="var(--chart-emerald)" radius={[6, 6, 0, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState compact icon={ClipboardList} title={tr('Nothing in the last 7 days')} description={tr('Submissions and grades from this week will appear here.')} />
              )}
            </Card>
          </div>

          <Card className="order-2 min-w-0 overflow-hidden xl:col-span-5">
            <CardHeader
              className="px-5 pt-5 sm:px-6 sm:pt-6" title={tr('Awaiting grading')} subtitle={tr('Oldest submissions first')}
              action={stats.pendingGrading > 0 ? <Badge variant="amber" dot>{tr('{0} pending', stats.pendingGrading)}</Badge> : undefined}
            />
            {pendingSubmissions.length === 0 ? (
              <EmptyState icon={CheckCircle2} title={tr('All caught up')} description={tr('There are no submissions waiting for marks right now.')} />
            ) : (
              <>
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingSubmissions.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                      <Avatar name={a.studentName ?? 'Student'} color={a.studentAvatarColor ?? 'indigo'} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words text-sm font-semibold text-slate-900 dark:text-white">{a.title}</p>
                        <p className="line-clamp-2 break-words text-xs text-slate-500 dark:text-slate-300">
                          {a.studentName ?? tr('Student')}{a.studentRollNo ? ` · ${a.studentRollNo}` : ''} · {a.courseCode}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('{0} · out of {1}', a.submittedAt ? tr('Submitted {0}', timeAgo(a.submittedAt)) : tr('Submitted'), a.maxMarks)}</p>
                      </div>
                      <Button size="xs" variant="outline" onClick={() => navigate('/teacher/assignments')}>{tr('Grade')}</Button>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-slate-100 px-5 py-3 dark:border-slate-800 sm:px-6">
                  <Button size="sm" fullWidth variant="secondary" iconRight={ArrowRight} onClick={() => navigate('/teacher/assignments')}>{tr('Open grading workspace')}</Button>
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Key figures */}
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:gap-5 xl:grid-cols-4">
          <StatCard onClick={() => navigate('/teacher/timetable')} label={tr('Classes today')} value={stats.classesToday} icon={CalendarClock} hint={stats.classesToday > 0 ? tr('{0} completed', todayClasses.filter((c) => c.status === 'completed').length) : tr('No periods on your timetable today')} />
          <StatCard onClick={() => navigate('/teacher/classes')} label={tr('Students taught')} value={stats.totalStudents} icon={Users} hint={tr('Across {0} course{1}', stats.courses, stats.courses === 1 ? '' : 's')} />
          <StatCard onClick={() => navigate('/teacher/assignments')} label={tr('Pending grading')} value={stats.pendingGrading} icon={ClipboardCheck} hint={stats.pendingGrading > 0 ? tr('Submissions waiting for marks') : tr('Grading queue is clear')} />
          <StatCard onClick={() => navigate('/teacher/assignments')} label={tr('Graded this week')} value={stats.gradedThisWeek} icon={CheckCircle2} hint={tr('Last 7 days')} />
        </div>

        <div className="grid items-start gap-5 lg:gap-6 xl:grid-cols-12">
          <div className="min-w-0 space-y-5 lg:space-y-6 xl:col-span-7">
            <Card className="overflow-hidden pb-2">
              <CardHeader className="px-5 pt-5 sm:px-6 sm:pt-6" title={tr('Recent activity')} subtitle={tr('Latest updates from your classes')} />
              {recentActivities.length === 0 ? (
                <EmptyState icon={ClipboardList} title={tr('Nothing new yet')} description={tr('Campus activity will show up here as it happens.')} />
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {recentActivities.map((act) => {
                    const meta = ACTIVITY_META[act.type] ?? ACTIVITY_META.announcement;
                    const Icon = meta.icon;
                    return (
                      <li key={act.id} className="flex items-start gap-3 px-5 py-3 sm:px-6">
                        <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100">{act.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{act.description}</p>
                          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{timeAgo(act.timestamp)}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <Card className="overflow-hidden pb-2 xl:col-span-5">
            <CardHeader className="px-5 pt-5 sm:px-6 sm:pt-6" title={tr('Notices for faculty')} subtitle={tr('Latest circulars and announcements')} />
            {notices.length === 0 ? (
              <EmptyState icon={Bell} title={tr('No notices right now')} description={tr('New circulars for teachers will appear here.')} />
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                {notices.map((n) => {
                  const meta = NOTICE_CATEGORY_META[n.category];
                  const Icon = meta.icon;
                  return (
                    <li key={n.id} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                      <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {n.pinned && <Badge variant="amber" icon={Pin}>{tr('Pinned')}</Badge>}
                          <Badge variant={meta.tone}>{tr(meta.label)}</Badge>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold leading-snug text-slate-900 dark:text-white">{n.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{n.content}</p>
                        <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{formatDate(n.date)} · {n.author}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <section aria-labelledby="courses-title">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="courses-title" className="text-[22px] font-semibold tracking-[-0.018em] text-slate-900 dark:text-white">{tr('My courses')}</h2>
            <MoreLink to="/teacher/classes">{tr('View all classes')}</MoreLink>
          </div>
          {myCourses.length === 0 ? (
            <Card className="p-6"><EmptyState icon={BookOpen} title={tr('No courses assigned yet')} description={tr('Once the administration assigns you to a course, it will show up here.')} /></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-3 2xl:grid-cols-4">
              {myCourses.map((c, i) => {
                const Icon = courseIconFor(c.icon);
                return (
                  <motion.article
                    key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                    className="card card-hover overflow-hidden"
                  ><Link to="/teacher/classes" className="focus-ring block h-full rounded-2xl"
                  >
                    <div className={cn('relative flex items-start justify-between gap-3 p-4 ', COURSE_GRADIENTS[c.color] ?? COURSE_GRADIENTS.indigo)}>
                      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/75 dark:bg-white/10"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <span className="relative rounded-lg bg-white/75 dark:bg-black/20 px-2 py-0.5 text-xs font-semibold ">{c.code}</span>
                    </div>
                    <div className="p-4">
                      <h3 className="font-display text-base font-semibold tracking-tight text-slate-900 dark:text-white">{c.title}</h3>
                      <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-300">{c.className}</p>
                      <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> <strong className="font-semibold text-slate-800 dark:text-slate-100">{c.students}</strong>{' '}{tr('students')}</span>
                        <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> <strong className="font-semibold text-slate-800 dark:text-slate-100">{c.lessons}</strong>{' '}{tr('lessons')}</span>
                      </div>
                    </div>
                  </Link></motion.article>
                );
              })}
            </div>
          )}
        </section>

        <p className="text-[13px] text-slate-600 dark:text-slate-300">{tr('Data as of {0} · figures refresh each time you open this page.', todayIso.split('-').reverse().join('/'))}</p>
      </div>
    </div>
  );
}
