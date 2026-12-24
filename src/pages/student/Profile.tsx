import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, BadgeCheck, Bell, BookOpen, CalendarDays, CheckCircle2, Droplets, FileText, Globe, GraduationCap, Home, KeyRound, Languages, Lock, Mail, MapPin, Monitor, Moon, Palette, Phone, RefreshCcw, ShieldCheck, Info, Sun, User, UserRound, Users, Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentProfile, type StudentProfileData } from '../../services/studentService';
import { getStudentResults, type StudentResultsData } from '../../services/examService';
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
import { tr, useLanguage } from '../../lib/tr';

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
  { label: 'Good', bar: 'bg-sky-500', text: 'text-sky-600 dark:text-sky-300' },
  { label: 'Strong', bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
] as const;

function StrengthMeter({ password }: { password: string }) {
  useLanguage();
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
      <p className={cn('mt-1 text-xs font-medium', meta.text)}>{tr('Password strength: {0}', tr(meta.label))}</p>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, mono }: { icon: typeof User; label: string; value: string; mono?: boolean }) {
  return (
    <div className="relative min-w-0 py-3 pl-11">
      <dt className="text-xs font-medium text-slate-600 dark:text-slate-300"><span className="absolute left-0 top-3 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>{label}</dt>
      <dd className={cn('mt-0.5 [overflow-wrap:anywhere] text-sm font-medium text-slate-800 dark:text-slate-100', mono && 'font-mono text-sm')}>{value || '—'}</dd>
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

  const { data, loading, error, refetch } = useApi<StudentProfileData & { results: StudentResultsData }>(async () => {
    const [profile, results] = await Promise.all([getStudentProfile(studentId), getStudentResults(studentId)]);
    return { ...profile, results };
  }, [studentId]);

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
    if (!currentPw) errors.current = tr('Enter your current password.');
    const newProblem = validateNewPassword(newPw, currentPw || undefined);
    if (newProblem) errors.next = newProblem;
    if (confirmPw !== newPw) errors.confirm = tr('Passwords do not match.');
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
      toast(tr('Password updated'), {
        description: tr('Your new password is saved to your account. Use it the next time you sign in.'),
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The password could not be updated. Please try again.';
      if (message.toLowerCase().includes('current password')) {
        setPwErrors((prev) => ({ ...prev, current: message }));
      } else {
        setPwFormError(message);
      }
      toast(tr('Could not update password'), { description: message, variant: 'error' });
    } finally {
      setSavingPw(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetDb();
    } catch (error) {
      toast(tr('Could not reset demo data'), { description: error instanceof Error ? error.message : undefined, variant: 'error' });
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
      toast(tr('Demo data reset'), { description: tr('All demo records were restored. Please sign in again.'), variant: 'success' });
      return;
    }
    await refetch();
    setCredVersion((v) => v + 1);
    setResetting(false);
    setResetOpen(false);
    toast(tr('Demo data reset'), { description: tr('All mock records have been restored to their original seeded state.'), variant: 'success' });
  };

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data || !student || !stats) {
    return (
      <Card className="p-6">
        <ErrorState title={tr('Couldn’t load your profile')} message={error ?? tr('Please try again in a moment.')} onRetry={refetch} />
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
        description={tr('Manage your personal details, academic information and app preferences.')}
      />

      {/* Profile hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="relative isolate overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900"
        aria-label={tr('Profile summary')}
      >
        <div className="relative h-28 overflow-hidden paper sm:h-32">
        </div>

        <div className="relative px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="rounded-2xl bg-white p-1.5 shadow-card-hover dark:bg-slate-900">
                <Avatar name={student.name} color={student.avatarColor} size="xl" className="!h-20 !w-20 !text-2xl sm:!h-24 sm:!w-24" />
              </div>
              <div className="pb-1">
                <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{student.name}</h2>
                <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('{0} · Roll no. {1}', student.classSection, student.rollNo)}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo" icon={GraduationCap}>{student.academicYear}</Badge>
              <Badge variant="emerald" icon={BadgeCheck}>{tr('Active student')}</Badge>
              <Badge variant={feeMeta.variant} icon={Wallet}>{tr(feeMeta.label)}</Badge>
            </div>
          </div>

          {/* Quick stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: tr('Overall GPA'), value: data.results.results.length ? data.results.overallGpa.toFixed(1) : '—', sub: data.results.results.length ? tr('out of 10') : tr('No results published'), icon: GraduationCap, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Attendance'), value: `${student.attendancePercent}%`, sub: tr('{0} of {1} days', data.attendanceSummary.present, data.attendanceSummary.total), icon: CalendarDays, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Enrolled courses'), value: String(stats.courses), sub: tr('{0} lessons completed', stats.completedLessons), icon: BookOpen, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
              { label: tr('Fees paid'), value: `${stats.paidPercent}%`, sub: tr('{0} of {1}', formatINR(student.paidFee), formatINR(student.totalFee)), icon: Wallet, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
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
        className="mt-6"
        ariaLabel={tr('Profile sections')}
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        tabs={[
          { id: 'overview', label: tr('Profile details'), icon: User },
          { id: 'preferences', label: tr('Preferences'), icon: Palette },
          { id: 'security', label: tr('Security & demo'), icon: ShieldCheck },
        ]}
      />

      {/* -------------------------------- Overview ------------------------------- */}
      {tab === 'overview' && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" className="mt-5 grid items-start gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Personal information')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Details on record with the school office')}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-x-6 divide-y divide-slate-100 dark:divide-slate-800 sm:grid-cols-2 sm:divide-y-0">
              <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                <InfoRow icon={User} label={tr('Full name')} value={student.name} />
                <InfoRow icon={Mail} label={tr('Email address')} value={student.email} />
                <InfoRow icon={Phone} label={tr('Mobile number')} value={`+91 ${student.phone}`} />
                <InfoRow icon={User} label={tr('Gender')} value={tr(student.gender)} />
              </dl>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                <InfoRow icon={CalendarDays} label={tr('Date of birth')} value={dobValid ? formatDate(dob) : '—'} />
                <InfoRow icon={Droplets} label={tr('Blood group')} value={student.bloodGroup} />
                <InfoRow icon={MapPin} label={tr('Address')} value={`${student.address}, ${student.city}, ${student.state}`} />
                <InfoRow icon={FileText} label={tr('Admission date')} value={formatDate(new Date(student.admissionDate))} />
              </dl>
            </div>
          </Card>

          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Parent / guardian')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Primary contact for attendance and fees')}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <Avatar name={student.guardian.name} color={student.avatarColor} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{student.guardian.name}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr(student.guardian.relation)} · {student.guardian.occupation}</p>
                </div>
              </div>
              <dl className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                <InfoRow icon={Phone} label={tr('Guardian mobile')} value={`+91 ${student.guardian.phone}`} />
              </dl>
            </Card>

            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Academic information')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Current enrolment details')}</p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3">
                {[
                  { label: tr('Class / programme'), value: student.classSection },
                  { label: tr('Stream'), value: student.stream },
                  { label: tr('Roll number'), value: student.rollNo },
                  { label: tr('Academic year'), value: student.academicYear || getAcademicYear() },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(item.label)}</dt>
                    <dd className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{item.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50/70 px-3 py-2 text-xs leading-relaxed text-brand-700 dark:bg-brand-500/10 dark:text-brand-200">
                <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr('Need to correct any of these details? Contact the school administration office with supporting documents.')}</p>
            </Card>
          </div>
        </div>
      )}

      {/* ------------------------------ Preferences ------------------------------ */}
      {tab === 'preferences' && (
        <div role="tabpanel" id="panel-preferences" aria-labelledby="tab-preferences" className="mt-5 grid items-start gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-6">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Appearance')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Choose how SAHI LMS looks on this device')}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2" role="group" aria-label={tr('Theme')}>
              {[
                { id: 'light' as const, label: tr('Light'), hint: tr('Clean and bright for daytime study'), icon: Sun, preview: 'bg-slate-50', dot: 'bg-slate-200' },
                { id: 'dark' as const, label: tr('Dark'), hint: tr('Easy on the eyes for late-night revision'), icon: Moon, preview: 'bg-slate-900', dot: 'bg-slate-700' },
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
                    <div className={cn('mb-3 h-20 overflow-hidden rounded-xl border border-slate-200/60 p-2 dark:border-slate-700/60', opt.preview)} aria-hidden="true">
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
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" /> {tr(opt.label)}
                      </span>
                      {active && <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white"><CheckCircle2 className="h-3 w-3" aria-hidden="true" />{' '}{tr('Active')}</span>}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr(opt.hint)}</p>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 sm:p-6 xl:col-span-6">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Language')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Interface labels in English or Hindi')}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2" role="group" aria-label={tr('Language')}>
              {[
                { id: 'en' as const, label: tr('English'), native: 'English', hint: tr('Default interface language'), icon: Globe },
                { id: 'hi' as const, label: tr('Hindi'), native: 'हिन्दी', hint: 'मुख्य लेबल हिंदी में', icon: Languages },
              ].map((opt) => {
                const active = language === opt.id;
                return (
                  <button
                    key={opt.id} type="button" onClick={() => { setLanguage(opt.id); toast(opt.id === 'hi' ? 'भाषा हिंदी में बदल गई' : tr('Language set to English'), { variant: 'success' }); }}
                    aria-pressed={active}
                    className={cn(
                      'focus-ring rounded-2xl border p-4 text-left transition',
                      active ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20 dark:border-brand-400 dark:bg-brand-500/10' : 'border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/50',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50"><opt.icon className="h-5 w-5" aria-hidden="true" /></span>
                      {active && <CheckCircle2 className="h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" />}
                    </span>
                    <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">{opt.native}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tr(opt.label)} · {tr(opt.hint)}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 px-4 py-2 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">{tr('The interface switches language instantly. Names, course content and saved records stay in the language they were entered in.')}</p>
          </Card>

          <Card className="p-5 sm:p-6 xl:col-span-12">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Notification preferences')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Saved on this device for the demo')}</p>
              </div>
            </div>
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {([
                { key: 'assignments' as const, label: tr('Assignment reminders'), hint: tr('Due-date reminders and grading alerts') },
                { key: 'exams' as const, label: tr('Exam updates'), hint: tr('Datesheet changes and result publications') },
                { key: 'fees' as const, label: tr('Fee reminders'), hint: tr('Upcoming due dates and payment receipts') },
                { key: 'notices' as const, label: tr('School notices'), hint: tr('Events, holidays and general circulars') },
              ]).map((item) => {
                const checked = notifs[item.key];
                return (
                  <li key={item.key} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-4 dark:border-slate-800 dark:bg-slate-800/40">
                    <div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{tr(item.label)}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr(item.hint)}</p>
                    </div>
                    <button
                      type="button" role="switch" aria-checked={checked} aria-label={tr(item.label)}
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
        <div role="tabpanel" id="panel-security" aria-labelledby="tab-security" className="mt-5 grid items-start gap-5 xl:grid-cols-12">
          <Card className="p-5 sm:p-6 xl:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Change password')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Saved to your account, needed the next time you sign in')}</p>
                </div>
              </div>
              {credential && (
                credential.isDefaultPassword ? (
                  <Badge variant="amber" icon={AlertTriangle}>{tr('Default password in use')}</Badge>
                ) : (
                  <Badge variant="emerald" icon={ShieldCheck}>{tr('Personal password set')}</Badge>
                )
              )}
            </div>

            {credential?.isDefaultPassword && (
              <div className="mt-5 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>{tr('You’re signing in with the')}{' '}<strong>{tr('default password')}</strong>{' '}{tr('issued when your profile was created. Choose a personal password below. Your account switches to it immediately.')}</p>
              </div>
            )}

            <form onSubmit={handlePassword} noValidate className="mt-5 space-y-4">
              {pwFormError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-2 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {tr(pwFormError)}
                </div>
              )}
              <Field
                label={tr('Current password')} htmlFor="pw-current" error={pwErrors.current} required
                hint={credential?.isDefaultPassword ? tr('Use the default password shared with you at admission') : undefined}
              >
                <Input id="pw-current" type="password" autoComplete="current-password" placeholder={tr('Enter current password')} value={currentPw} error={Boolean(pwErrors.current)} onChange={(e) => { setCurrentPw(e.target.value); if (pwErrors.current || pwFormError) { setPwErrors((p) => ({ ...p, current: undefined })); setPwFormError(''); } }} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={tr('New password')} htmlFor="pw-new" error={pwErrors.next} hint={tr('At least {0} characters with a letter and a number', MIN_PASSWORD_LENGTH)} required>
                  <Input id="pw-new" type="password" autoComplete="new-password" placeholder={tr('Create a new password')} value={newPw} error={Boolean(pwErrors.next)} onChange={(e) => { setNewPw(e.target.value); if (pwErrors.next || pwFormError) { setPwErrors((p) => ({ ...p, next: undefined })); setPwFormError(''); } }} />
                  {newPw && <StrengthMeter password={newPw} />}
                </Field>
                <Field label={tr('Confirm new password')} htmlFor="pw-confirm" error={pwErrors.confirm} required>
                  <Input id="pw-confirm" type="password" autoComplete="new-password" placeholder={tr('Re-enter new password')} value={confirmPw} error={Boolean(pwErrors.confirm)} onChange={(e) => { setConfirmPw(e.target.value); if (pwErrors.confirm) setPwErrors((p) => ({ ...p, confirm: undefined })); }} />
                  {confirmPw && confirmPw === newPw && !pwErrors.confirm && (
                    <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Passwords match')}</p>
                  )}
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300"><Lock className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Stored in this browser’s demo database and checked at sign-in.')}</p>
                <Button type="submit" loading={savingPw} icon={savingPw ? undefined : ShieldCheck}>
                  {savingPw ? tr('Updating…') : tr('Update password')}
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-5 xl:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Account & session')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Live sign-in details from your profile record')}</p>
                </div>
              </div>
              <dl className="mt-4 space-y-3 text-xs">
                {[
                  { label: tr('Signed in as'), value: user?.name ?? student.name },
                  { label: tr('Login identifier'), value: credential?.identifier ?? user?.identifier ?? student.rollNo },
                  { label: tr('Role'), value: tr('Student') },
                  { label: tr('Password status'), value: credential ? (credential.isDefaultPassword ? tr('Default password, change it') : tr('Personal password set')) : tr('Not created yet') },
                  { label: tr('Password updated'), value: credential ? formatDate(new Date(credential.updatedAt)) : '—' },
                  { label: tr('Last sign-in'), value: credential?.lastLoginAt ? formatDateTime(new Date(credential.lastLoginAt)) : tr('This session') },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0 last:pb-0 dark:border-slate-800">
                    <dt className="shrink-0 text-slate-500 dark:text-slate-300">{tr(row.label)}</dt>
                    <dd className="text-right font-semibold text-slate-800 dark:text-slate-100">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>

            <Card className="border-rose-200/80 p-5 dark:border-rose-500/30 sm:p-6">
              <div className="flex items-center gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Reset demo data')}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Restore the original sample records')}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{tr('This restores all students, fees, assignments, attendance, library loans and notices to their original seeded state. Anything you changed during the demo, payments, submissions, book issues, will be undone.')}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button variant="danger" icon={RefreshCcw} onClick={() => setResetOpen(true)}>{tr('Reset demo data')}</Button>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-300"><Monitor className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Only affects this browser')}</span>
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-2 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">
                <Home className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr('You’ll stay signed in. Theme and language preferences are kept.')}</div>
            </Card>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => { if (!resetting) setResetOpen(false); }}
        onConfirm={handleReset}
        title={tr('Reset all demo data?')}
        message={tr('Every change you made in this demo (fee payments, assignment submissions, lesson progress, book loans, etc.) will be lost and the original sample data will be restored.')}
        confirmLabel={resetting ? tr('Resetting…') : tr('Yes, reset everything')}
        cancelLabel={tr('Keep my changes')}
        variant="danger"
        icon={RefreshCcw}
        loading={resetting}
      />
    </div>
  );
}
