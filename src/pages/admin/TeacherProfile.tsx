import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, BookOpen, Briefcase, CalendarDays, CalendarOff, CheckCircle2, Clock, GraduationCap, Mail,
  MapPin, Phone, Printer, RotateCcw, ShieldCheck, Users, XCircle,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getTeacherProfile, type LeaveRequestWithTeacher } from '../../services/teacherService';
import { getCredentialSummary, resetTeacherPassword } from '../../services/authService';
import { useApp } from '../../context/AppContext';
import { DAY_ORDER } from '../../services/courseService';
import type { EnrichedSlot } from '../../services/courseService';
import {
  COURSE_GRADIENTS, cn, formatClock, formatDate, timeAgo, timeToMinutes,
} from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Tabs } from '../../components/ui/Tabs';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TimetableBoard } from '../../components/timetable/TimetableBoard';
import { listEvents } from '../../services/noticeService';
import { tr } from '../../lib/tr';

type TabId = 'overview' | 'courses' | 'timetable' | 'leaves';

const LEAVE_STATUS: Record<LeaveRequestWithTeacher['status'], { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending', variant: 'amber' },
  approved: { label: 'Approved', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

function Info({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) {
  return (
    <div className="relative min-w-0 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40 pl-14">
      <dt className="text-xs font-medium text-slate-600 dark:text-slate-300"><span className="absolute left-3.5 top-3.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-300"><Icon className="h-4 w-4" aria-hidden="true" /></span>{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere] text-sm font-medium text-slate-800 dark:text-slate-100">{value || '—'}</dd>
    </div>
  );
}

/** Admin → Teacher profile: overview, assigned courses, weekly timetable and leave history. */
export default function AdminTeacherProfile() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useApi(() => getTeacherProfile(id), [id]);
  const { data: events } = useApi(() => listEvents(), []);
  const [tab, setTab] = useState<TabId>('overview');
  const { toast } = useApp();
  const [credVersion, setCredVersion] = useState(0);
  const [resettingPw, setResettingPw] = useState(false);
  const [passwordReset, setPasswordReset] = useState(false);
  const credential = useMemo(
    () => getCredentialSummary('teacher', id),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read after a reset or reload
    [id, credVersion, data],
  );

  const handleResetPassword = async () => {
    setResettingPw(true);
    try {
      const res = await resetTeacherPassword(id);
      setPasswordReset(true);
      setCredVersion((v) => v + 1);
      toast(tr('Starter password restored'), { description: tr('{0} can sign in with the starter password.', res.identifier), variant: 'success' });
    } catch (err) {
      toast(tr('Could not reset password'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setResettingPw(false);
    }
  };
  useDocumentTitle(data ? `${data.teacher.name} · Teacher Profile` : 'Teacher Profile');

  if (loading && !data) return <PageSkeleton cards={4} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load this teacher')} message={error ?? tr('The teacher may have been removed or the link is invalid.')} onRetry={refetch} />
        <div className="flex justify-center"><Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/teachers')}>{tr('Back to teachers')}</Button></div>
      </Card>
    );
  }

  const { teacher, courses, timetable, leaves, stats } = data;
  const byDay: Record<string, EnrichedSlot[]> = {};
  DAY_ORDER.forEach((d) => { byDay[d] = []; });
  timetable.forEach((slot) => { if (!byDay[slot.day]) byDay[slot.day] = []; byDay[slot.day].push(slot); });
  Object.values(byDay).forEach((list) => list.sort((x, y) => timeToMinutes(x.start) - timeToMinutes(y.start)));
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: tr('Teachers'), to: '/admin/teachers' }, { label: teacher.name }]}
        title={teacher.name}
        description={tr('{0} · {1} department · Employee ID {2}', teacher.designation, teacher.department, teacher.employeeId)}
        actions={<Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/teachers')}>{tr('Back to list')}</Button>}
      />

      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="relative isolate overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative h-24 paper sm:h-28">
        </div>
        <div className="relative px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-11 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="shrink-0 rounded-2xl bg-white p-1.5 shadow-card-hover dark:bg-slate-900">
                <Avatar name={teacher.name} color={teacher.avatarColor} size="xl" />
              </div>
              <div className="min-w-0 pb-1 pt-12">
                <h2 className="break-words font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{teacher.name}</h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-300">
                  <span className="inline-flex min-w-0 items-center gap-1"><Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="[overflow-wrap:anywhere]">{teacher.email}</span></span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden="true" /> +91 {teacher.phone}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={teacher.status === 'active' ? 'emerald' : 'amber'} size="md" dot>{teacher.status === 'active' ? tr('Active faculty') : tr('On leave')}</Badge>
              <Badge variant="indigo" size="md" icon={Briefcase}>{teacher.designation}</Badge>
              <Badge variant="violet" size="md" icon={GraduationCap}>{teacher.qualification}</Badge>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: tr('Students taught'), value: stats.students, sub: tr('across assigned classes'), icon: Users, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Courses'), value: stats.courses, sub: tr('currently teaching'), icon: BookOpen, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Experience'), value: tr('{0} yrs', stats.experienceYears), sub: tr('joined {0}', formatDate(new Date(teacher.joinDate))), icon: Briefcase, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Pending leaves'), value: stats.pendingLeaves, sub: tr('awaiting approval'), icon: CalendarOff, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', s.tile)}><s.icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </div>
                <p className="mt-1.5 font-display text-xl font-semibold leading-none text-slate-900 dark:text-white">{s.value}</p>
                <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-300">{tr(s.sub)}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      <Tabs
        className="mt-6" ariaLabel={tr('Teacher profile sections')} active={tab} onChange={(v) => setTab(v as TabId)}
        tabs={[
          { id: 'overview', label: tr('Overview'), icon: GraduationCap },
          { id: 'courses', label: tr('Courses'), icon: BookOpen, count: courses.length },
          { id: 'timetable', label: tr('Timetable'), icon: CalendarDays, count: timetable.length },
          { id: 'leaves', label: tr('Leave history'), icon: CalendarOff, count: leaves.length },
        ]}
      />

      {/* Overview */}
      {tab === 'overview' && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="mt-5 grid items-start gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Professional details')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Employment and qualification record')}</p>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <Info icon={Briefcase} label={tr('Designation')} value={teacher.designation} />
              <Info icon={Users} label={tr('Department')} value={teacher.department} />
              <Info icon={GraduationCap} label={tr('Qualification')} value={teacher.qualification} />
              <Info icon={Clock} label={tr('Experience')} value={`${teacher.experienceYears} year${teacher.experienceYears === 1 ? '' : 's'}`} />
              <Info icon={CalendarDays} label={tr('Joining date')} value={formatDate(new Date(teacher.joinDate))} />
              <Info icon={Mail} label={tr('Official email')} value={teacher.email} />
              <Info icon={Phone} label={tr('Mobile number')} value={`+91 ${teacher.phone}`} />
              <Info icon={Users} label={tr('Gender')} value={tr(teacher.gender)} />
            </dl>
            {teacher.bio && (
              <div className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('About')}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{teacher.bio}</p>
              </div>
            )}
          </Card>

          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Teacher login & password')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Sign-in account linked to this profile')}</p>
                </div>
                {credential && (credential.isDefaultPassword
                  ? <Badge variant="amber">{tr('Starter password')}</Badge>
                  : <Badge variant="emerald" icon={ShieldCheck}>{tr('Personal password')}</Badge>)}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                {[
                  { label: tr('Login ID (email)'), value: credential?.identifier ?? teacher.email, wide: true },
                  { label: tr('Password updated'), value: credential ? formatDate(new Date(credential.updatedAt)) : '—' },
                  { label: tr('Last sign-in'), value: credential?.lastLoginAt ? timeAgo(credential.lastLoginAt) : tr('Never signed in') },
                ].map((item) => (
                  <div key={item.label} className={cn('rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40', item.wide && 'col-span-2')}>
                    <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(item.label)}</dt>
                    <dd className="mt-1 break-all text-sm font-semibold text-slate-800 dark:text-slate-100">{item.value}</dd>
                  </div>
                ))}
              </dl>
              {passwordReset ? (
                <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{tr('The starter password was restored. The teacher must change it at their next sign-in.')}</p>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/50">
                  <p className="max-w-[200px] text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {credential?.isDefaultPassword ? tr('Still using the starter password.') : tr('Forgot password? Reset it to the starter password.')}
                  </p>
                  <Button size="xs" variant="outline" icon={RotateCcw} loading={resettingPw} onClick={handleResetPassword}>
                    {resettingPw ? tr('Resetting…') : tr('Reset password')}
                  </Button>
                </div>
              )}
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Subjects taught')}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {teacher.subjects.length === 0 ? <p className="text-xs text-slate-600 dark:text-slate-300">{tr('No subjects assigned yet.')}</p> : teacher.subjects.map((s) => (
                  <span key={s} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">{s}</span>
                ))}
              </div>
              <h3 className="mt-5 text-sm font-semibold text-slate-800 dark:text-slate-100">{tr('Classes assigned')}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {teacher.classes.length === 0 ? <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Not a class teacher for any section.')}</p> : teacher.classes.map((c) => (
                  <Badge key={c} variant="indigo" size="md">{c}</Badge>
                ))}
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Today’s schedule')}</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr(todayName)}</p>
              {(byDay[todayName] ?? []).length === 0 ? (
                <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">{tr('No classes scheduled for today.')}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {(byDay[todayName] ?? []).map((slot) => {
                    const Icon = courseIconFor(slot.courseIcon);
                    return (
                      <li key={slot.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ', COURSE_GRADIENTS[slot.courseColor] ?? COURSE_GRADIENTS.indigo)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{slot.courseTitle}</p>
                          <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room} · {slot.className}</p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-brand-700 dark:bg-slate-900 dark:text-brand-300">{formatClock(slot.start)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Courses */}
      {tab === 'courses' && (
        <div role="tabpanel" id="panel-courses" aria-labelledby="tab-courses" className="mt-5">
          {courses.length === 0 ? (
            <Card className="p-6"><EmptyState icon={BookOpen} title={tr('No courses assigned')} description={tr('Assign this teacher to a course from the Courses page.')} action={<Link to="/admin/courses"><Button size="sm" variant="outline">{tr('Go to courses')}</Button></Link>} /></Card>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {courses.map((course, i) => {
                const Icon = courseIconFor(course.icon);
                return (
                  <motion.article
                    key={course.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                    className="card card-hover overflow-hidden"
                  >
                    <div className={cn('relative h-20 p-4', COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo)}>
                      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/75 dark:bg-white/10 text-slate-800 dark:text-white"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      <span className="absolute right-3 top-3 rounded-lg bg-white/75 dark:bg-black/20 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:text-white">{course.code}</span>
                    </div>
                    <div className="p-4">
                      <h3 className="font-display text-base font-semibold leading-snug tracking-tight text-slate-900 dark:text-white">{course.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('{0} · {1} credits', course.className, course.credits)}</p>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{course.description}</p>
                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
                        <div><p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{course.studentCount}</p><p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Students')}</p></div>
                        <div><p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{course.moduleCount}</p><p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Modules')}</p></div>
                        <div><p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{course.lessonCount}</p><p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Lessons')}</p></div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Timetable */}
      {tab === 'timetable' && (
        <div role="tabpanel" id="panel-timetable" aria-labelledby="tab-timetable" className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">{tr('{0} period{1} per week across {2} course{3}', timetable.length, timetable.length === 1 ? '' : 's', courses.length, courses.length === 1 ? '' : 's')}</p>
            <div className="flex items-center gap-4">
              <Link to="/admin/courses" className="focus-ring rounded-md text-sm font-medium text-brand-600 hover:underline dark:text-brand-300">{tr('Manage schedule →')}</Link>
              <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()} disabled={timetable.length === 0}>{tr('Print')}</Button>
            </div>
          </div>
          {timetable.length === 0 ? (
            <Card className="p-6"><EmptyState compact icon={CalendarDays} title={tr('No periods scheduled')} description={tr('Add schedule slots to this teacher’s courses from the Courses page.')} /></Card>
          ) : events && (
            <TimetableBoard slots={timetable} events={events} person="class" owner={teacher.name} linkFor={(slot) => ({ to: `/admin/courses?search=${encodeURIComponent(slot.courseCode)}`, label: tr('Open course') })} />
          )}
        </div>
      )}

      {/* Leaves */}
      {tab === 'leaves' && (
        <div role="tabpanel" id="panel-leaves" aria-labelledby="tab-leaves" className="mt-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Leave history')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('All leave requests submitted by {0}', teacher.name.split(' ').slice(-1)[0])}</p>
                </div>
              </div>
              <Link to="/admin/teachers"><Badge variant={stats.pendingLeaves > 0 ? 'amber' : 'slate'}>{tr('{0} pending', stats.pendingLeaves)}</Badge></Link>
            </div>
            {leaves.length === 0 ? (
              <EmptyState compact icon={CalendarOff} title={tr('No leave requests')} description={tr('This teacher hasn’t applied for any leave yet.')} />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaves.map((leave) => {
                  const meta = LEAVE_STATUS[leave.status];
                  const days = Math.max(1, Math.round((new Date(leave.toDate).getTime() - new Date(leave.fromDate).getTime()) / 86400000) + 1);
                  return (
                    <li key={leave.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{tr(leave.type)}</p>
                          <Badge variant="slate">{tr('{0} day{1}', days, days === 1 ? '' : 's')}</Badge>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{formatDate(new Date(leave.fromDate))} → {formatDate(new Date(leave.toDate))}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{leave.reason}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('Applied {0}{1}', formatDate(new Date(leave.appliedOn)), leave.reviewedBy ? tr(' · Reviewed by {0}', leave.reviewedBy) : '')}</p>
                      </div>
                      <Badge variant={meta.variant} icon={leave.status === 'approved' ? CheckCircle2 : leave.status === 'rejected' ? XCircle : Clock}>{tr(meta.label)}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
