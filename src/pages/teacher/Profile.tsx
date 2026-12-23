import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, ArrowRight, BadgeCheck, Bell, BookOpen, Briefcase, CalendarDays, CalendarOff, CheckCircle2,
  Clock, FileText, Globe, GraduationCap, Home, KeyRound, Languages, Lock, Mail, MapPin, Monitor, Moon,
  Palette, Phone, RefreshCcw, ShieldCheck, Sparkles, Sun, User, UserRound, Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getTeacherProfile, type TeacherProfileData } from '../../services/teacherService';
import { changePassword, getCredentialSummary } from '../../services/authService';
import { DAY_ORDER } from '../../services/courseService';
import { resetDb } from '../../services/mockDb';
import { MIN_PASSWORD_LENGTH, validateNewPassword } from '../../lib/password';
import { courseIconFor } from '../../lib/courseVisuals';
import {
  COURSE_GRADIENTS, cn, formatClock, formatDate, getAcademicYear, timeToMinutes,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input } from '../../components/ui/Input';
import { Tabs } from '../../components/ui/Tabs';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

type TabId = 'overview' | 'preferences' | 'security';

const NOTIF_KEY = 'sahilms_teacher_notif_prefs';

interface NotifPrefs {
  grading: boolean;
  timetable: boolean;
  leaves: boolean;
  notices: boolean;
}

const DEFAULT_NOTIFS: NotifPrefs = { grading: true, timetable: true, leaves: true, notices: false };

function readNotifs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotifPrefs>;
      return { ...DEFAULT_NOTIFS, ...parsed };
    }
  } catch {
    // ignore
  }
  return DEFAULT_NOTIFS;
}

const LEAVE_STATUS_META: Record<'pending' | 'approved' | 'rejected', { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Pending', variant: 'amber' },
  approved: { label: 'Approved', variant: 'emerald' },
  rejected: { label: 'Rejected', variant: 'rose' },
};

function dayCount(fromDate: string, toDate: string): number {
  if (!fromDate || !toDate || toDate < fromDate) return 0;
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000) + 1;
}

function InfoRow({ icon: Icon, label, value, mono }: { icon: typeof User; label: string; value: string; mono?: boolean }) {
  return (
    <div className="relative min-w-0 py-3 pl-11">
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"><span className="absolute left-0 top-3 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>{label}</dt>
      <dd className={cn('mt-0.5 [overflow-wrap:anywhere] text-sm font-semibold text-slate-800 dark:text-slate-100', mono && 'font-mono text-[13px]')}>{value || '—'}</dd>
    </div>
  );
}

/** Teacher → Profile & Settings: personal and professional record, assigned classes, timetable summary and leave history. */
export default function TeacherProfile() {
  useDocumentTitle('Profile & Settings');
  const { user, theme, toggleTheme, language, setLanguage, toast } = useApp();
  const navigate = useNavigate();
  const teacherId = user?.linkedId ?? 't1';

  const { data, loading, error, refetch } = useApi<TeacherProfileData>(() => getTeacherProfile(teacherId), [teacherId]);

  const [tab, setTab] = useState<TabId>('overview');
  const [notifs, setNotifs] = useState<NotifPrefs>(() => readNotifs());
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Password form backed by the mock database credentials
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwErrors, setPwErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [pwFormError, setPwFormError] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [credVersion, setCredVersion] = useState(0);

  const credential = useMemo(
    () => getCredentialSummary('teacher', teacherId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teacherId, credVersion, data],
  );

  useEffect(() => {
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs)); } catch { /* ignore */ }
  }, [notifs]);

  const teacher = data?.teacher;

  const weeklyByDay = useMemo(() => {
    const map: Record<string, number> = {};
    DAY_ORDER.forEach((d) => { map[d] = 0; });
    (data?.timetable ?? []).forEach((slot) => { map[slot.day] = (map[slot.day] ?? 0) + 1; });
    return map;
  }, [data]);

  const weeklyPeriods = data?.timetable.length ?? 0;
  const teachingMinutes = useMemo(
    () => (data?.timetable ?? []).reduce((sum, s) => sum + Math.max(0, timeToMinutes(s.end) - timeToMinutes(s.start)), 0),
    [data],
  );

  const handlePassword = async (event: FormEvent) => {
    event.preventDefault();
    const errors: typeof pwErrors = {};
    if (!currentPw) errors.current = 'Enter your current password.';
    const newProblem = validateNewPassword(newPw, currentPw || undefined);
    if (newProblem) errors.next = newProblem;
    if (confirmPw !== newPw) errors.confirm = 'Passwords do not match.';
    setPwErrors(errors);
    setPwFormError('');
    if (Object.keys(errors).length > 0) return;
    setSavingPw(true);
    try {
      await changePassword('teacher', teacherId, currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setCredVersion((v) => v + 1);
      toast('Password updated', {
        description: 'Your new password is saved to your account. Use it the next time you sign in.',
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The password could not be updated. Please try again.';
      if (message.toLowerCase().includes('current password')) setPwErrors((p) => ({ ...p, current: message }));
      else setPwFormError(message);
      toast('Could not update password', { description: message, variant: 'error' });
    } finally {
      setSavingPw(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDb();
    } catch (error) {
      toast('Could not reset demo data', { description: error instanceof Error ? error.message : undefined, variant: 'error' });
      setResetting(false);
      return;
    }
    try {
      localStorage.removeItem(NOTIF_KEY);
      localStorage.removeItem('sahilms_notif_prefs');
    } catch { /* ignore */ }
    setNotifs(DEFAULT_NOTIFS);
    await refetch();
    setCredVersion((v) => v + 1);
    setResetting(false);
    setResetOpen(false);
    toast('Demo data reset', { description: 'All mock records have been restored to their original seeded state.', variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data || !teacher) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load your profile" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  const { stats, courses, timetable, leaves } = data;
  const isActive = teacher.status === 'active';

  return (
    <div>
      <PageHeader
        title="Profile & Settings"
        description="Your personal and professional record, assigned classes and app preferences."
      />

      {/* Profile hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="relative isolate overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900"
        aria-label="Profile summary"
      >
        <div className="relative h-28 overflow-hidden bg-gradient-to-r from-navy-900 via-brand-700 to-brand-500 sm:h-32">
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-saffron-300/30 blur-2xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-saffron-500 via-white to-emerald-500" aria-hidden="true" />
        </div>

        <div className="relative px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="rounded-3xl bg-white p-1.5 shadow-card-hover dark:bg-slate-900">
                <Avatar name={teacher.name} color={teacher.avatarColor} size="xl" className="!h-20 !w-20 !text-2xl sm:!h-24 sm:!w-24" />
              </div>
              <div className="pb-1">
                <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{teacher.name}</h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {teacher.designation}{teacher.designation.toLowerCase().includes(teacher.department.toLowerCase()) ? '' : ` · ${teacher.department}`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo" icon={BadgeCheck}>{teacher.employeeId}</Badge>
              <Badge variant={isActive ? 'emerald' : 'amber'} dot>{isActive ? 'Active faculty' : 'On leave'}</Badge>
              <Badge variant="slate" icon={GraduationCap}>{teacher.experienceYears} yrs experience</Badge>
            </div>
          </div>

          {/* Quick stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Students taught', value: String(stats.students), sub: 'unique students across classes', icon: Users, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
              { label: 'Courses assigned', value: String(stats.courses), sub: `${weeklyPeriods} period${weeklyPeriods === 1 ? '' : 's'} per week`, icon: BookOpen, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
              { label: 'Teaching hours', value: `${(teachingMinutes / 60).toFixed(1)} h`, sub: 'contact time each week', icon: Clock, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { label: 'Pending leaves', value: String(stats.pendingLeaves), sub: stats.pendingLeaves > 0 ? 'awaiting approval' : 'nothing awaiting review', icon: CalendarOff, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', s.tile)}><s.icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </div>
                <p className="mt-1.5 font-display text-xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
                <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      <Tabs
        className="mt-6"
        ariaLabel="Profile sections"
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: 'overview', label: 'Profile details', icon: User },
          { id: 'preferences', label: 'Preferences', icon: Palette },
          { id: 'security', label: 'Security & demo', icon: ShieldCheck },
        ]}
      />

      {/* -------------------------------- Overview ------------------------------- */}
      {tab === 'overview' && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="mt-5 grid gap-5 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-7">
            {/* Personal & professional */}
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><UserRound className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Personal information</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Contact details on record with the school office</p>
                </div>
              </div>
              <div className="mt-4 grid gap-x-6 divide-y divide-slate-100 dark:divide-slate-800 sm:grid-cols-2 sm:divide-y-0">
                <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                  <InfoRow icon={User} label="Full name" value={teacher.name} />
                  <InfoRow icon={Mail} label="Email address" value={teacher.email} />
                  <InfoRow icon={Phone} label="Mobile number" value={`+91 ${teacher.phone}`} />
                  <InfoRow icon={User} label="Gender" value={teacher.gender} />
                </dl>
                <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                  <InfoRow icon={BadgeCheck} label="Employee ID" value={teacher.employeeId} mono />
                  <InfoRow icon={CalendarDays} label="Joining date" value={formatDate(new Date(teacher.joinDate))} />
                  <InfoRow icon={Briefcase} label="Designation" value={teacher.designation} />
                  <InfoRow icon={MapPin} label="Department" value={teacher.department} />
                </dl>
              </div>
              {teacher.bio && (
                <div className="mt-2 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"><Sparkles className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> About</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{teacher.bio}</p>
                </div>
              )}
            </Card>

            {/* Assigned courses */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><BookOpen className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Assigned courses</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Classes you are teaching in {getAcademicYear()}</p>
                  </div>
                </div>
                <Button size="xs" variant="outline" iconRight={ArrowRight} onClick={() => navigate('/teacher/classes')}>All classes</Button>
              </div>
              {courses.length === 0 ? (
                <EmptyState compact icon={BookOpen} title="No courses assigned yet" description="Once the administration assigns you a course, it will show up here." />
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {courses.map((c) => {
                    const Icon = courseIconFor(c.icon);
                    return (
                      <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', COURSE_GRADIENTS[c.color] ?? COURSE_GRADIENTS.indigo)}>
                          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{c.title}</p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{c.code} · {c.className} · {c.credits} credits</p>
                        </div>
                        <div className="hidden shrink-0 text-right sm:block">
                          <p className="text-[13px] font-extrabold tabular-nums text-slate-800 dark:text-slate-100">{c.studentCount}</p>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Students</p>
                        </div>
                        <div className="hidden shrink-0 text-right md:block">
                          <p className="text-[13px] font-extrabold tabular-nums text-slate-800 dark:text-slate-100">{c.lessonCount}</p>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Lessons</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <div className="space-y-5 xl:col-span-5">
            {/* Professional summary */}
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Professional profile</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Qualifications and subjects</p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3">
                {[
                  { label: 'Qualification', value: teacher.qualification },
                  { label: 'Experience', value: `${teacher.experienceYears} year${teacher.experienceYears === 1 ? '' : 's'}` },
                  { label: 'Department', value: teacher.department },
                  { label: 'Designation', value: teacher.designation },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{item.label}</dt>
                    <dd className="mt-1 text-[13px] font-bold text-slate-800 dark:text-slate-100">{item.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Subjects taught</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {teacher.subjects.length === 0 ? (
                    <span className="text-xs text-slate-400">No subjects listed</span>
                  ) : teacher.subjects.map((s) => <Badge key={s} variant="indigo">{s}</Badge>)}
                </div>
              </div>
              {teacher.classes.length > 0 && (
                <div className="mt-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Class teacher / assigned classes</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {teacher.classes.map((c) => <Badge key={c} variant="slate">{c}</Badge>)}
                  </div>
                </div>
              )}
            </Card>

            {/* Weekly timetable summary */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Weekly timetable</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">Periods per day · {timetable.length} total</p>
                  </div>
                </div>
                <Button size="xs" variant="outline" iconRight={ArrowRight} onClick={() => navigate('/teacher/timetable')}>Open</Button>
              </div>
              {timetable.length === 0 ? (
                <EmptyState compact icon={CalendarDays} title="No periods scheduled" description="Your teaching periods will appear here once the timetable is published." />
              ) : (
                <ul className="mt-4 space-y-2">
                  {DAY_ORDER.map((day) => {
                    const count = weeklyByDay[day] ?? 0;
                    const maxCount = Math.max(1, ...DAY_ORDER.map((d) => weeklyByDay[d] ?? 0));
                    const daySlots = timetable.filter((s) => s.day === day).sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
                    const isToday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()] === day;
                    return (
                      <li key={day} className="flex items-center gap-3">
                        <span className={cn('w-9 shrink-0 text-[11px] font-extrabold uppercase tracking-wide', isToday ? 'text-brand-600 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400')}>{day.slice(0, 3)}</span>
                        <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className={cn('h-full rounded-full', count > 0 ? 'bg-gradient-to-r from-brand-500 to-indigo-400' : 'bg-transparent')} style={{ width: `${count > 0 ? Math.max(8, (count / maxCount) * 100) : 0}%` }} />
                        </div>
                        <span className={cn('w-[54px] shrink-0 text-right text-[11px] font-bold tabular-nums', count > 0 ? 'text-slate-700 dark:text-slate-200' : 'text-slate-600 dark:text-slate-400')}>{count > 0 ? `${count} period${count === 1 ? '' : 's'}` : 'Free'}</span>
                        {daySlots.length > 0 && (
                          <span className="hidden shrink-0 text-[10px] font-semibold text-slate-400 lg:inline">{formatClock(daySlots[0].start)}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Leave history */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><CalendarOff className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                  <div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Recent leave requests</h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{leaves.length} application{leaves.length === 1 ? '' : 's'} on record</p>
                  </div>
                </div>
                <Button size="xs" variant="outline" iconRight={ArrowRight} onClick={() => navigate('/teacher/leaves')}>Manage</Button>
              </div>
              {leaves.length === 0 ? (
                <EmptyState compact icon={CalendarOff} title="No leave requests yet" description="Applications you submit will be listed here." />
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {leaves.slice(0, 4).map((leave) => {
                    const meta = LEAVE_STATUS_META[leave.status];
                    const days = dayCount(leave.fromDate, leave.toDate);
                    return (
                      <li key={leave.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-slate-900 dark:text-white">{leave.type} · {days} day{days === 1 ? '' : 's'}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <FileText className="h-3 w-3" aria-hidden="true" />
                            {formatDate(new Date(`${leave.fromDate}T00:00:00`))}
                            {leave.toDate !== leave.fromDate && ` – ${formatDate(new Date(`${leave.toDate}T00:00:00`))}`}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-600 dark:text-slate-400">{leave.reason}</p>
                        </div>
                        <Badge variant={meta.variant} className="shrink-0">{meta.label}</Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ------------------------------ Preferences ------------------------------ */}
      {tab === 'preferences' && (
        <div role="tabpanel" id="panel-preferences" aria-labelledby="tab-preferences" className="mt-5 grid gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Palette className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Appearance</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Choose how SAHI LMS looks on this device</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2" role="group" aria-label="Theme">
              {[
                { id: 'light' as const, label: 'Light', hint: 'Clean and bright for daytime teaching', icon: Sun, preview: 'from-slate-50 to-white', dot: 'bg-slate-200' },
                { id: 'dark' as const, label: 'Dark', hint: 'Easy on the eyes for evening prep', icon: Moon, preview: 'from-slate-900 to-slate-800', dot: 'bg-slate-700' },
              ].map((opt) => {
                const active = theme === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id} type="button" onClick={() => { if (theme !== opt.id) toggleTheme(); }}
                    aria-pressed={active}
                    className={cn(
                      'focus-ring rounded-2xl border p-4 text-left transition',
                      active ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/50',
                    )}
                  >
                    <div className={cn('mb-3 h-20 overflow-hidden rounded-xl border border-slate-200/60 bg-gradient-to-br p-2 dark:border-slate-700/60', opt.preview)} aria-hidden="true">
                      <div className="flex h-full gap-1.5">
                        <div className="w-1/4 rounded-md bg-brand-600/80" />
                        <div className="flex flex-1 flex-col gap-1.5">
                          <div className={cn('h-3 rounded-md', opt.dot)} />
                          <div className="flex flex-1 gap-1.5">
                            <div className="flex-1 rounded-md bg-saffron-400/70" />
                            <div className={cn('flex-1 rounded-md', opt.dot)} />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" /> {opt.label}
                      </span>
                      {active && <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white"><CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Active</span>}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 sm:p-6 xl:col-span-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Languages className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Language</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Interface labels in English or Hindi</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2" role="group" aria-label="Language">
              {[
                { id: 'en' as const, label: 'English', native: 'English', hint: 'Default interface language', icon: Globe },
                { id: 'hi' as const, label: 'Hindi', native: 'हिन्दी', hint: 'मुख्य लेबल हिंदी में', icon: Languages },
              ].map((opt) => {
                const active = language === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id} type="button" onClick={() => { setLanguage(opt.id); toast(opt.id === 'hi' ? 'भाषा हिंदी में बदल गई' : 'Language set to English', { variant: 'success' }); }}
                    aria-pressed={active}
                    className={cn(
                      'focus-ring rounded-2xl border p-4 text-left transition',
                      active ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/50',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-500 text-white shadow-sm"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                      {active && <CheckCircle2 className="h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" />}
                    </span>
                    <p className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">{opt.native}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{opt.label} · {opt.hint}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              Navigation and common labels switch language instantly. Detailed page content is shown in English in this demo.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 xl:col-span-12">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><Bell className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Notification preferences</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Saved on this device for the demo</p>
              </div>
            </div>
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {([
                { key: 'grading' as const, label: 'Grading alerts', hint: 'When students submit assignments for your courses' },
                { key: 'timetable' as const, label: 'Timetable changes', hint: 'Room swaps, extra periods and schedule updates' },
                { key: 'leaves' as const, label: 'Leave decisions', hint: 'When your leave requests are approved or declined' },
                { key: 'notices' as const, label: 'Staff circulars', hint: 'Meetings, duties and general announcements' },
              ]).map((item) => {
                const checked = notifs[item.key];
                return (
                  <li key={item.key} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.hint}</p>
                    </div>
                    <button
                      type="button" role="switch" aria-checked={checked} aria-label={item.label}
                      onClick={() => setNotifs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                      className={cn('focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700')}
                    >
                      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}

      {/* --------------------------- Security & demo data ------------------------- */}
      {tab === 'security' && (
        <div role="tabpanel" id="panel-security" aria-labelledby="tab-security" className="mt-5 grid gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><KeyRound className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Change password</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Saved to your account — needed the next time you sign in</p>
                </div>
              </div>
              {credential && (
                <Badge variant="emerald" icon={ShieldCheck}>Updated {formatDate(new Date(credential.updatedAt))}</Badge>
              )}
            </div>
            <form onSubmit={handlePassword} noValidate className="mt-5 space-y-4">
              {pwFormError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {pwFormError}
                </div>
              )}
              <Field label="Current password" htmlFor="pw-current" error={pwErrors.current} required>
                <Input id="pw-current" type="password" autoComplete="current-password" placeholder="Enter current password" value={currentPw} error={Boolean(pwErrors.current)} onChange={(e) => { setCurrentPw(e.target.value); if (pwErrors.current || pwFormError) { setPwErrors((p) => ({ ...p, current: undefined })); setPwFormError(''); } }} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" htmlFor="pw-new" error={pwErrors.next} hint={`At least ${MIN_PASSWORD_LENGTH} characters with a letter and a number`} required>
                  <Input id="pw-new" type="password" autoComplete="new-password" placeholder="Enter new password" value={newPw} error={Boolean(pwErrors.next)} onChange={(e) => { setNewPw(e.target.value); if (pwErrors.next || pwFormError) { setPwErrors((p) => ({ ...p, next: undefined })); setPwFormError(''); } }} />
                </Field>
                <Field label="Confirm new password" htmlFor="pw-confirm" error={pwErrors.confirm} required>
                  <Input id="pw-confirm" type="password" autoComplete="new-password" placeholder="Re-enter new password" value={confirmPw} error={Boolean(pwErrors.confirm)} onChange={(e) => { setConfirmPw(e.target.value); if (pwErrors.confirm) setPwErrors((p) => ({ ...p, confirm: undefined })); }} />
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400"><Lock className="h-3.5 w-3.5" aria-hidden="true" /> Stored in this browser’s demo database and checked at sign-in.</p>
                <Button type="submit" loading={savingPw} icon={savingPw ? undefined : ShieldCheck}>
                  {savingPw ? 'Updating…' : 'Update password'}
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Account & session</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Signed in with the demo faculty account</p>
                </div>
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                {[
                  { label: 'Signed in as', value: user?.name ?? teacher.name },
                  { label: 'Login identifier', value: user?.identifier ?? teacher.email },
                  { label: 'Role', value: 'Teacher (Faculty)' },
                  { label: 'Session storage', value: 'Browser localStorage (demo)' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0 dark:border-slate-800">
                    <dt className="shrink-0 text-slate-500 dark:text-slate-400">{row.label}</dt>
                    <dd className="break-all text-right font-bold text-slate-800 dark:text-slate-100">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>

            <Card className="border-rose-200/80 p-5 dark:border-rose-500/30 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><AlertTriangle className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Reset demo data</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Restore the original sample records</p>
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                This restores all students, fees, assignments, attendance, library loans and notices to their original seeded state.
                Anything you or your students changed during the demo — grades, submissions, payments, leave requests — will be undone.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button variant="danger" icon={RefreshCcw} onClick={() => setResetOpen(true)}>Reset demo data</Button>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400"><Monitor className="h-3.5 w-3.5" aria-hidden="true" /> Only affects this browser</span>
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <Home className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                You’ll stay signed in. Theme and language preferences are kept.
              </div>
            </Card>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => { if (!resetting) setResetOpen(false); }}
        onConfirm={handleReset}
        title="Reset all demo data?"
        message="Every change made in this demo (marks, submissions, fee payments, leave decisions, book loans, etc.) will be lost and the original sample data will be restored."
        confirmLabel={resetting ? 'Resetting…' : 'Yes, reset everything'}
        cancelLabel="Keep my changes"
        variant="danger"
        icon={RefreshCcw}
        loading={resetting}
      />
    </div>
  );
}
