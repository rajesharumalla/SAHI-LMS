import { BackgroundMotionButton } from '../components/ui/BackgroundMotionButton';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BookOpen, GraduationCap, KeyRound, Languages, Lock, Mail, Moon, RefreshCcw, ShieldCheck, UserRound, Sun, Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDataVersion } from '../hooks/useDataVersion';
import { getDemoAccount } from '../services/authService';
import { resetDb } from '../services/mockDb';
import { homeForRole } from '../lib/navigation';
import type { AuthUser, Role } from '../types';
import { cn, isValidEmail } from '../lib/utils';
import { Logo, LogoPart, TricolourBar } from '../components/ui/Logo';
import { TAGLINE } from '../lib/logoArt';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { tr } from '../lib/tr';
import { soft } from '../lib/motion';
import { useOpening } from '../hooks/useOpening';

const ROLES: Array<{ id: Role; labelKey: string; icon: typeof Users }> = [
  { id: 'admin', labelKey: 'roleAdmin', icon: ShieldCheck },
  { id: 'teacher', labelKey: 'roleTeacher', icon: BookOpen },
  { id: 'student', labelKey: 'roleStudent', icon: GraduationCap },
];

/** Who can help when a password is forgotten. The office resets it from the person's profile. */
const FORGOT: Record<Role, string> = {
  student: 'Ask your class teacher or the school office. The office can reset your password from your student profile.',
  teacher: 'Ask the school office. An administrator can reset your password from your teacher profile.',
  admin: 'Administrator passwords can’t be reset from this page. Contact the person who manages SAHI LMS at your school.',
};

const ROLE_IDS: Role[] = ['admin', 'teacher', 'student'];

interface Errors {
  identifier?: string;
  password?: string;
  form?: string;
}

/** Split-screen login: illustration on the left, role-based sign in on the right. */
export default function Login() {
  useDocumentTitle('Login', 'Sign in to the SAHI LMS admin, teacher or student portal.');
  const navigate = useNavigate();
  const page = useOpening<HTMLDivElement>();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, login, loginDemo, theme, toggleTheme, language, toggleLanguage, t, toast } = useApp();

  const initialRole = useMemo<Role>(() => {
    const fromQuery = searchParams.get('role');
    return ROLE_IDS.includes(fromQuery as Role) ? (fromQuery as Role) : 'student';
  }, [searchParams]);

  const [role, setRole] = useState<Role>(initialRole);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  // The "already signed in" strip is for people who arrive that way, not for the moment of signing in.
  const [cameSignedIn] = useState(Boolean(user));
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState<'manual' | 'demo' | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useDataVersion();
  const demo = getDemoAccount(role);

  const selectRole = (next: Role) => {
    if (next === role || submitting) return;
    setRole(next);
    setErrors({});
    // Clear credentials typed for the previous role so the hint matches.
    setIdentifier('');
    setPassword('');
  };

  const validate = (): Errors => {
    const next: Errors = {};
    const id = identifier.trim();
    if (!id) next.identifier = tr('Enter your email address or roll number.');
    else if (role === 'student') {
      if (!/^[A-Za-z0-9._@-]{4,}$/.test(id)) next.identifier = tr('Enter a valid roll number (e.g. SAH-2026-1042) or email address.');
    } else if (!isValidEmail(id)) {
      next.identifier = tr('Enter a valid email address, e.g. name@sahilms.edu.in.');
    }
    if (!password) next.password = tr('Password is required.');
    else if (password.length < 6) next.password = tr('Password must be at least 6 characters long.');
    return next;
  };

  const startSignIn = async (mode: 'manual' | 'demo') => {
    if (submitting) return;
    const nextErrors = mode === 'manual' ? validate() : {};
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitting(mode);
    try {
      const authUser: AuthUser = mode === 'manual'
        ? await login(role, identifier, password, remember)
        : await loginDemo(role, remember);
      const home = homeForRole(authUser.role);
      const from: unknown = location.state?.from;
      const fromPath = typeof from === 'string' ? from.split(/[?#]/, 1)[0] : '';
      const destination = typeof from === 'string' && (fromPath === home || fromPath.startsWith(`${home}/`)) ? from : home;
      if (authUser.role !== 'admin' && authUser.passwordIsDefault) {
        navigate(`${home}/change-password`, { replace: true, state: { from: destination } });
      } else {
        toast(tr('Signed in'), { description: authUser.name, variant: 'success' });
        navigate(destination, { replace: true });
      }
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Unable to sign in right now. Please try again.' });
    } finally {
      setSubmitting(null);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void startSignIn('manual');
  };

  const restoreRecords = async () => {
    setRestoring(true);
    try {
      await resetDb();
      toast(tr('Sample records restored'), { description: tr('The demo accounts are back to how they started.'), variant: 'success' });
      setRestoreOpen(false);
    } catch (error) {
      toast(tr('Couldn’t restore the records'), { description: error instanceof Error ? tr(error.message) : undefined, variant: 'error' });
    } finally {
      setRestoring(false);
    }
  };

  const identifierIcon = role === 'student' ? UserRound : Mail;

  return (
    <div ref={page} className="relative min-h-screen text-slate-800 dark:text-slate-100 lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* ----------------------------- Left / Hero ----------------------------- */}
      <aside className="relative isolate flex flex-col overflow-hidden px-6 py-8 text-slate-800 dark:text-white sm:px-10 lg:min-h-screen lg:px-12 lg:py-10 xl:px-16">
        <div className="hero-grid hero-grid-center" aria-hidden="true" />
        {/* Brand row */}
        <div className="relative flex items-center justify-between">
          <Link to="/" className="focus-ring rounded-xl">
            <Logo tagline /><span className="sr-only">{' '}{tr('home')}</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button" onClick={toggleLanguage} aria-label={language === 'en' ? tr('EN, switch language to Hindi') : tr('हिं, switch language to English')}
              className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/75 dark:bg-white/10 px-3 text-xs font-semibold text-slate-800 dark:text-white transition hover:bg-white dark:hover:bg-white/20"
            >
              <Languages className="h-4 w-4" aria-hidden="true" /> {language === 'en' ? tr('EN') : 'हिं'}
            </button>
            <button
              type="button" onClick={toggleTheme} aria-label={tr('Toggle theme')}
              className="focus-ring flex h-10 w-10 items-center justify-center rounded-xl bg-white/75 dark:bg-white/10 text-slate-800 dark:text-white transition hover:bg-white dark:hover:bg-white/20"
            >
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
            </button>
            <BackgroundMotionButton className="bg-white/75 text-slate-800 hover:bg-white dark:bg-white/10 dark:text-white dark:hover:bg-white/20 xl:px-3" />
          </div>
        </div>

        {/* Copy */}
        <div className="relative mt-10 max-w-xl lg:mt-12">
          <h1 className={cn('font-display text-4xl font-bold text-ink sm:text-5xl', language === 'hi' ? 'leading-[1.25] sm:leading-[1.25] xl:text-[52px] xl:leading-[1.22]' : 'leading-[1.05] tracking-[-0.03em] xl:text-[64px]')}>
            <span data-open="0" className="block">{t('landingTitle1')}{' '}</span><span data-open="2" className="block">{t('landingTitle2')}</span>
          </h1>
          <p data-open="3" className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            {t('loginHeroSubtitle')}
          </p>
        </div>

        {/* The logo builds itself: base layer, middle layer, cap, then the tassel. */}
        <div className="relative mx-auto mt-8 w-full max-w-[150px] sm:max-w-[210px] lg:flex-1 lg:mt-10 lg:max-w-[min(340px,38vh)]" aria-hidden="true">
          <svg viewBox="13 12 178 178" className="h-auto w-full overflow-visible" role="presentation">
            <g data-open="3" data-from="above"><LogoPart part="base" /></g>
            <g data-open="5" data-from="above"><LogoPart part="middle" /></g>
            <g data-open="7" data-from="above"><LogoPart part="cap" /></g>
            <g data-open="9" data-from="above"><LogoPart part="tassel" /></g>
          </svg>
        </div>

        {/* Hero footer */}
        <div className="relative mt-8 hidden flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-300 sm:flex lg:mt-6">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('A separate portal for each role')}</span>
          <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('April–March academic year')}</span>
          <span className="inline-flex items-center gap-1.5"><Languages className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('English & हिंदी')}</span>
        </div>
      </aside>

      {/* ----------------------------- Right / Form ---------------------------- */}
      <main className="relative flex flex-col px-5 py-8 sm:px-10 lg:min-h-screen lg:px-12 xl:px-20">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-slate-500 transition hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-300">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('backToHome')}
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center py-6">
          <div className="card p-5 sm:p-8" data-open="1">
            <div>
              {user && cameSignedIn && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3 dark:border-brand-500/25 dark:bg-brand-500/10">
                  <p className="text-xs font-medium text-brand-800 dark:text-brand-200">{tr('You’re signed in as')}{' '}<span className="font-semibold">{user.name}</span> ({tr(user.role)}).
                  </p>
                  <Button size="xs" variant="secondary" iconRight={ArrowRight} onClick={() => navigate(homeForRole(user.role))}>{tr('Go to dashboard')}</Button>
                </div>
              )}

              <h2 data-open="2" className="font-display text-3xl font-bold tracking-[-0.022em] text-ink sm:text-[34px]">{t('loginWelcome')}</h2>
              <p data-open="3" className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-300">
                {t('loginSubtitle')}
              </p>
              <div data-open="5" data-from="line" className="mt-4 w-20"><TricolourBar /></div>

              {/* Role selector */}
              <div data-open="4" className="mt-6" role="group" aria-label={tr('Select your role')}>
                <p className="label-base">{tr('Sign in as')}</p>
                <div className="isolate grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700/80 dark:bg-slate-900/70">
                  {ROLES.map((r) => {
                    const Icon = r.icon;
                    const active = role === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => selectRole(r.id)}
                        disabled={submitting !== null}
                        aria-pressed={active}
                        className={cn(
                          'focus-ring relative flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-xs font-semibold transition-colors sm:flex-row sm:gap-2 sm:text-sm',
                          active
                            ? 'text-brand-800 dark:text-brand-50'
                            : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                        )}
                      >
                        {active && <motion.span layoutId="login-role" layoutDependency={role} aria-hidden="true" transition={soft} className="absolute inset-0 -z-10 rounded-xl bg-brand-100 dark:bg-brand-500/30" />}
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {t(r.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate data-open="6" className="mt-5 space-y-4">
                {errors.form && (
                  <div role="alert" className="unfold flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tr(errors.form)}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="login-identifier" className="label-base">{t('identifierLabel')}</label>
                  <Input
                    id="login-identifier"
                    name="identifier"
                    type={role === 'student' ? 'text' : 'email'}
                    autoComplete="username"
                    placeholder={role === 'student' ? tr('e.g. SAH-2026-1042 or your email') : tr('e.g. name@sahilms.edu.in')}
                    leadingIcon={identifierIcon}
                    value={identifier}
                    error={Boolean(errors.identifier)}
                    aria-describedby={errors.identifier ? 'login-identifier-error' : undefined}
                    onChange={(e) => { setIdentifier(e.target.value); if (errors.identifier || errors.form) setErrors((p) => ({ ...p, identifier: undefined, form: undefined })); }}
                    className="h-12 rounded-2xl"
                  />
                  {errors.identifier && (
                    <p id="login-identifier-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{tr(errors.identifier)}</p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="login-password" className="mb-0 block text-sm font-medium text-slate-700 dark:text-slate-200">{t('passwordLabel')}</label>
                    <button type="button" onClick={() => setResetOpen(true)} className="focus-ring rounded text-xs font-medium text-brand-600 transition hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200">
                      {t('forgotPassword')}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <input
                      id="login-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder={t('passwordPlaceholder')}
                      value={password}
                      aria-invalid={Boolean(errors.password) || undefined}
                      aria-describedby={errors.password ? 'login-password-error' : undefined}
                      onChange={(e) => { setPassword(e.target.value); if (errors.password || errors.form) setErrors((p) => ({ ...p, password: undefined, form: undefined })); }}
                      className={cn('input-base h-12 rounded-2xl pl-10', errors.password && 'input-error')}
                    />
                  </div>
                  {errors.password && (
                    <p id="login-password-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{tr(errors.password)}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <label htmlFor="login-remember" className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                    <input
                      id="login-remember" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800"
                    />{tr('Remember me on this device')}</label>
                </div>

                <Button type="submit" size="lg" fullWidth loading={submitting === 'manual'} disabled={submitting === 'demo'} iconRight={submitting ? undefined : ArrowRight} className="mt-1 h-12 text-[15px]">
                  {submitting === 'manual' ? t('loggingIn') : t('loginButton')}
                </Button>
              </form>

              {/* Demo accounts */}
              <div data-open="8" className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <UserRound className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> {t('demoTitle')} · {tr(demo.label)}
                  </p>
                  <button
                    type="button" onClick={() => void startSignIn('demo')} disabled={submitting !== null}
                    className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-brand-600 ring-1 ring-slate-200 transition hover:bg-brand-50 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700 dark:hover:bg-slate-700"
                  >
                    {submitting === 'demo' ? t('loggingIn') : tr('Open the demo account')}
                  </button>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{t('demoHint')}</p>
                <button type="button" onClick={() => setRestoreOpen(true)} disabled={submitting !== null} className="focus-ring mt-2 rounded text-xs font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-300">{tr('Restore the sample records')}</button>
              </div>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-4 text-center text-xs text-slate-600 dark:text-slate-300">{tr('© {0} SAHI LMS · {1}', new Date().getFullYear(), TAGLINE)}</p>
      </main>

      {/* --------------------------- Forgot password --------------------------- */}
      <Modal
        open={resetOpen} onClose={() => setResetOpen(false)} title={t('resetTitle')} size="sm"
        footer={<Button onClick={() => setResetOpen(false)}>{t('backToLogin')}</Button>}
      >
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{tr(FORGOT[role])}</p>
        {role !== 'admin' && <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{tr('You will get the starter password again and choose a new one when you sign in.')}</p>}
      </Modal>

      <ConfirmDialog
        open={restoreOpen} onClose={() => { if (!restoring) setRestoreOpen(false); }} onConfirm={() => void restoreRecords()}
        title={tr('Restore the sample records?')}
        message={tr('Every change made in the demo accounts in this browser will be undone, including payments, submissions, marks and passwords.')}
        confirmLabel={tr('Restore records')} cancelLabel={tr('Keep my changes')} variant="danger" icon={RefreshCcw} loading={restoring}
      />
    </div>
  );
}
