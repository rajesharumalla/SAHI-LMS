import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, BadgeCheck, Bell, BookOpen, CalendarDays, CheckCircle2, Droplets, FileText, Globe,
  GraduationCap, Home, KeyRound, Languages, Lock, Mail, MapPin, Monitor, Moon, Palette, Phone,
  RefreshCcw, ShieldCheck, Sparkles, Sun, User, UserRound, Users, Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentProfile, type StudentProfileData } from '../../services/studentService';
import { changePassword, getCredentialSummary } from '../../services/authService';
import { resetDb } from '../../services/mockDb';
import { MIN_PASSWORD_LENGTH, passwordStrength, validateNewPassword } from '../../lib/password';
import type { FeeStatus } from '../../types';
import { cn, formatDate, formatDateTime, formatINR, getAcademicYear } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input } from '../../components/ui/Input';
import { Tabs } from '../../components/ui/Tabs';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

type TabId = 'overview' | 'preferences' | 'security';

const FEE_STATUS_META: Record<FeeStatus, { label: string; variant: 'emerald' | 'amber' | 'rose' }> = {
  paid: { label: 'Fees cleared', variant: 'emerald' },
  partial: { label: 'Partially paid', variant: 'amber' },
  due: { label: 'Payment due', variant: 'rose' },
};

const NOTIF_KEY = 'sahilms_notif_prefs';

interface NotifPrefs {
  assignments: boolean;
  exams: boolean;
  fees: boolean;
  notices: boolean;
}

const DEFAULT_NOTIFS: NotifPrefs = { assignments: true, exams: true, fees: true, notices: false };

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

const STRENGTH_META = [
  { label: 'Too short', bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
  { label: 'Weak', bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
  { label: 'Fair', bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  { label: 'Good', bar: 'bg-sky-500', text: 'text-sky-600 dark:text-sky-400' },
  { label: 'Strong', bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
] as const;

function StrengthMeter({ password }: { password: string }) {
  const strength = passwordStrength(password);
  const meta = STRENGTH_META[strength.score];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex items-center gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', i < strength.score ? meta.bar : 'bg-slate-200 dark:bg-slate-700')}
          />
        ))}
      </div>
      <p className={cn('mt-1 text-[11px] font-semibold', meta.text)}>Password strength: {meta.label}</p>
    </div>
  );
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

/** Student → Profile & Settings: personal, guardian and academic details plus appearance, language, security and demo controls. */
export default function StudentProfile() {
  useDocumentTitle('Profile & Settings');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, theme, toggleTheme, language, setLanguage, toast, t, refreshUser, logout } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi<StudentProfileData>(() => getStudentProfile(studentId), [studentId]);

  const [tab, setTab] = useState<TabId>(() => {
    const fromQuery = searchParams.get('tab');
    return fromQuery === 'security' || fromQuery === 'preferences' ? fromQuery : 'overview';
  });
  const [notifs, setNotifs] = useState<NotifPrefs>(() => readNotifs());
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Real (mock-database backed) password form
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwErrors, setPwErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [pwFormError, setPwFormError] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [credVersion, setCredVersion] = useState(0);

  const credential = useMemo(
    () => getCredentialSummary('student', studentId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [studentId, credVersion, data],
  );

  useEffect(() => {
    try { localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs)); } catch { /* ignore */ }
  }, [notifs]);

  const student = data?.student;
  const stats = useMemo(() => {
    if (!data) return null;
    return {
      courses: data.enrollments.length,
      completedLessons: data.enrollments.reduce((sum, e) => sum + e.completedLessonIds.length, 0),
      assignments: data.assignments.length,
      paidPercent: data.student.totalFee > 0 ? Math.round((data.student.paidFee / data.student.totalFee) * 100) : 0,
    };
  }, [data]);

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
      await changePassword('student', studentId, currentPw, newPw);
      // Keep the live session (and the shell banner) in sync with the database.
      refreshUser({ passwordIsDefault: false });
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
      if (message.toLowerCase().includes('current password')) {
        setPwErrors((prev) => ({ ...prev, current: message }));
      } else {
        setPwFormError(message);
      }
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
    } catch { /* ignore */ }
    setNotifs(DEFAULT_NOTIFS);
    if (studentId !== 's1') {
      // Newly admitted students don't exist in the seeded database anymore — sign out safely.
      logout();
      navigate('/login', { replace: true });
      toast('Demo data reset', { description: 'All demo records were restored. Please sign in again.', variant: 'success' });
      return;
    }
    await refetch();
    setCredVersion((v) => v + 1);
    setResetting(false);
    setResetOpen(false);
    toast('Demo data reset', { description: 'All mock records have been restored to their original seeded state.', variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data || !student || !stats) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load your profile" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  const feeMeta = FEE_STATUS_META[student.feeStatus];
  const dob = student.dob ? new Date(student.dob) : null;
  const dobValid = dob && !Number.isNaN(dob.getTime());

  return (
    <div>
      <PageHeader
        title={t('navProfileSettings')}
        description="Manage your personal details, academic information and app preferences."
      />

      {/* Profile hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="relative isolate overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900"
        aria-label="Profile summary"
      >
        <div className="relative h-28 overflow-hidden bg-gradient-to-r from-brand-700 via-brand-600 to-indigo-500 sm:h-32">
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-saffron-300/30 blur-2xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-saffron-500 via-white to-emerald-500" aria-hidden="true" />
        </div>

        <div className="relative px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="rounded-3xl bg-white p-1.5 shadow-card-hover dark:bg-slate-900">
                <Avatar name={student.name} color={student.avatarColor} size="xl" className="!h-20 !w-20 !text-2xl sm:!h-24 sm:!w-24" />
              </div>
              <div className="pb-1">
                <h2 className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{student.name}</h2>
                <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {student.classSection} · Roll no. {student.rollNo}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo" icon={GraduationCap}>{student.academicYear}</Badge>
              <Badge variant="emerald" icon={BadgeCheck}>Active student</Badge>
              <Badge variant={feeMeta.variant} icon={Wallet}>{feeMeta.label}</Badge>
            </div>
          </div>

          {/* Quick stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Overall GPA', value: student.gpa.toFixed(1), sub: 'out of 10', icon: GraduationCap, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
              { label: 'Attendance', value: `${student.attendancePercent}%`, sub: `${data.attendanceSummary.present} of ${data.attendanceSummary.total} days`, icon: CalendarDays, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
              { label: 'Enrolled courses', value: String(stats.courses), sub: `${stats.completedLessons} lessons completed`, icon: BookOpen, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
              { label: 'Fees paid', value: `${stats.paidPercent}%`, sub: `${formatINR(student.paidFee)} of ${formatINR(student.totalFee)}`, icon: Wallet, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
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
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><UserRound className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Personal information</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Details on record with the school office</p>
              </div>
            </div>
            <div className="mt-4 grid gap-x-6 divide-y divide-slate-100 dark:divide-slate-800 sm:grid-cols-2 sm:divide-y-0">
              <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                <InfoRow icon={User} label="Full name" value={student.name} />
                <InfoRow icon={Mail} label="Email address" value={student.email} />
                <InfoRow icon={Phone} label="Mobile number" value={`+91 ${student.phone}`} />
                <InfoRow icon={User} label="Gender" value={student.gender} />
              </dl>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                <InfoRow icon={CalendarDays} label="Date of birth" value={dobValid ? formatDate(dob) : '—'} />
                <InfoRow icon={Droplets} label="Blood group" value={student.bloodGroup} />
                <InfoRow icon={MapPin} label="Address" value={`${student.address}, ${student.city}, ${student.state}`} />
                <InfoRow icon={FileText} label="Admission date" value={formatDate(new Date(student.admissionDate))} />
              </dl>
            </div>
          </Card>

          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Users className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Parent / guardian</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Primary contact for attendance and fees</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                <Avatar name={student.guardian.name} color={student.avatarColor} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{student.guardian.name}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">{student.guardian.relation} · {student.guardian.occupation}</p>
                </div>
              </div>
              <dl className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                <InfoRow icon={Phone} label="Guardian mobile" value={`+91 ${student.guardian.phone}`} />
              </dl>
            </Card>

            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Academic information</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Current enrolment details</p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3">
                {[
                  { label: 'Class / programme', value: student.classSection },
                  { label: 'Stream', value: student.stream },
                  { label: 'Roll number', value: student.rollNo },
                  { label: 'Academic year', value: student.academicYear || getAcademicYear() },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{item.label}</dt>
                    <dd className="mt-1 text-[13px] font-bold text-slate-800 dark:text-slate-100">{item.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50/70 px-3 py-2.5 text-[11px] leading-relaxed text-brand-700 dark:bg-brand-500/10 dark:text-brand-200">
                <Sparkles className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Need to correct any of these details? Contact the school administration office with supporting documents.
              </p>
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
                { id: 'light' as const, label: 'Light', hint: 'Clean and bright for daytime study', icon: Sun, preview: 'from-slate-50 to-white', dot: 'bg-slate-200' },
                { id: 'dark' as const, label: 'Dark', hint: 'Easy on the eyes for late-night revision', icon: Moon, preview: 'from-slate-900 to-slate-800', dot: 'bg-slate-700' },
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
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-500 text-white shadow-sm"><opt.icon className="h-5 w-5" aria-hidden="true" /></span>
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
                { key: 'assignments' as const, label: 'Assignment reminders', hint: 'Due-date reminders and grading alerts' },
                { key: 'exams' as const, label: 'Exam updates', hint: 'Datesheet changes and result publications' },
                { key: 'fees' as const, label: 'Fee reminders', hint: 'Upcoming due dates and payment receipts' },
                { key: 'notices' as const, label: 'School notices', hint: 'Events, holidays and general circulars' },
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
                credential.isDefaultPassword ? (
                  <Badge variant="amber" icon={AlertTriangle}>Default password in use</Badge>
                ) : (
                  <Badge variant="emerald" icon={ShieldCheck}>Personal password set</Badge>
                )
              )}
            </div>

            {credential?.isDefaultPassword && (
              <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  You’re signing in with the <strong>default password</strong> issued when your profile was created.
                  Choose a personal password below — your account switches to it immediately.
                </p>
              </div>
            )}

            <form onSubmit={handlePassword} noValidate className="mt-5 space-y-4">
              {pwFormError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {pwFormError}
                </div>
              )}
              <Field
                label="Current password" htmlFor="pw-current" error={pwErrors.current} required
                hint={credential?.isDefaultPassword ? 'Use the default password shared with you at admission' : undefined}
              >
                <Input id="pw-current" type="password" autoComplete="current-password" placeholder="Enter current password" value={currentPw} error={Boolean(pwErrors.current)} onChange={(e) => { setCurrentPw(e.target.value); if (pwErrors.current || pwFormError) { setPwErrors((p) => ({ ...p, current: undefined })); setPwFormError(''); } }} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" htmlFor="pw-new" error={pwErrors.next} hint={`At least ${MIN_PASSWORD_LENGTH} characters with a letter and a number`} required>
                  <Input id="pw-new" type="password" autoComplete="new-password" placeholder="Create a new password" value={newPw} error={Boolean(pwErrors.next)} onChange={(e) => { setNewPw(e.target.value); if (pwErrors.next || pwFormError) { setPwErrors((p) => ({ ...p, next: undefined })); setPwFormError(''); } }} />
                  {newPw && <StrengthMeter password={newPw} />}
                </Field>
                <Field label="Confirm new password" htmlFor="pw-confirm" error={pwErrors.confirm} required>
                  <Input id="pw-confirm" type="password" autoComplete="new-password" placeholder="Re-enter new password" value={confirmPw} error={Boolean(pwErrors.confirm)} onChange={(e) => { setConfirmPw(e.target.value); if (pwErrors.confirm) setPwErrors((p) => ({ ...p, confirm: undefined })); }} />
                  {confirmPw && confirmPw === newPw && !pwErrors.confirm && (
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Passwords match</p>
                  )}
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
                  <p className="text-xs text-slate-600 dark:text-slate-400">Live sign-in details from your profile record</p>
                </div>
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                {[
                  { label: 'Signed in as', value: user?.name ?? student.name },
                  { label: 'Login identifier', value: credential?.identifier ?? user?.identifier ?? student.rollNo },
                  { label: 'Role', value: 'Student' },
                  { label: 'Password status', value: credential ? (credential.isDefaultPassword ? 'Default password — change it' : 'Personal password set') : 'Not created yet' },
                  { label: 'Password updated', value: credential ? formatDate(new Date(credential.updatedAt)) : '—' },
                  { label: 'Last sign-in', value: credential?.lastLoginAt ? formatDateTime(new Date(credential.lastLoginAt)) : 'This session' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0 dark:border-slate-800">
                    <dt className="shrink-0 text-slate-500 dark:text-slate-400">{row.label}</dt>
                    <dd className="text-right font-bold text-slate-800 dark:text-slate-100">{row.value}</dd>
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
                Anything you changed during the demo — payments, submissions, book issues — will be undone.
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
        message="Every change you made in this demo (fee payments, assignment submissions, lesson progress, book loans, etc.) will be lost and the original sample data will be restored."
        confirmLabel={resetting ? 'Resetting…' : 'Yes, reset everything'}
        cancelLabel="Keep my changes"
        variant="danger"
        icon={RefreshCcw}
        loading={resetting}
      />
    </div>
  );
}
