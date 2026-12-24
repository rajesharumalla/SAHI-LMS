import { BackgroundMotionButton } from '../components/ui/BackgroundMotionButton';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, GraduationCap, Home, KeyRound, Languages, Loader2, Lock, Mail, Moon, RefreshCw, ShieldCheck, UserRound, Sun, Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getDemoAccount, requestPasswordReset } from '../services/authService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import { homeForRole } from '../lib/navigation';
import type { AuthUser, Role } from '../types';
import { cn, isValidEmail } from '../lib/utils';
import { Logo, TricolourBar } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { tr } from '../lib/tr';

const ROLES: Array<{ id: Role; labelKey: string; icon: typeof Users }> = [
  { id: 'admin', labelKey: 'roleAdmin', icon: ShieldCheck },
  { id: 'teacher', labelKey: 'roleTeacher', icon: BookOpen },
  { id: 'student', labelKey: 'roleStudent', icon: GraduationCap },
];

const ROLE_IDS: Role[] = ['admin', 'teacher', 'student'];

interface Errors {
  identifier?: string;
  password?: string;
  form?: string;
}

/** Split-screen login: illustration on the left, role-based sign in on the right. */
export default function Login() {
  useDocumentTitle('Login');
  const navigate = useNavigate();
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
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState<'manual' | 'demo' | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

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
    if (!id) next.identifier = t('identifierLabel') + ' is required.';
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

  const openReset = () => {
    setResetEmail(role === 'student' ? '' : identifier.trim());
    setResetError('');
    setResetMessage('');
    setResetSent(false);
    setResetOpen(true);
  };

  const handleReset = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidEmail(resetEmail.trim())) {
      setResetError(tr('Enter a valid registered email address.'));
      return;
    }
    setResetError('');
    setResetLoading(true);
    try {
      const res = await requestPasswordReset(resetEmail.trim());
      setResetMessage(res.message);
      setResetSent(true);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : tr('Could not send the reset link. Please try again.'));
    } finally {
      setResetLoading(false);
    }
  };

  const identifierIcon = role === 'student' ? UserRound : Mail;

  return (
    <div className="relative min-h-screen text-slate-800 dark:text-slate-100 lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* ----------------------------- Left / Hero ----------------------------- */}
      <aside className="relative isolate flex flex-col overflow-hidden px-6 py-8 text-slate-800 dark:text-white sm:px-10 lg:min-h-screen lg:px-12 lg:py-10 xl:px-16">

        {/* Brand row */}
        <div className="relative flex items-center justify-between">
          <Link to="/" className="focus-ring rounded-xl">
            <Logo showTagline /><span className="sr-only">{' '}{tr('home')}</span>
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
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-slate-900 dark:text-white sm:text-5xl xl:text-6xl">
            {t('landingTitle1')}<br />{t('landingTitle2')}
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            {t('loginHeroSubtitle')}
          </p>
        </div>

        {/* Illustration: books + graduation cap + knowledge orbit */}
        <div className="relative mx-auto mt-8 w-full max-w-[300px] flex-1 lg:mt-6" aria-hidden="true">
          <svg viewBox="80 20 260 236" className="h-auto w-full " role="presentation">
            {/* Book stack */}
            <g>
              <rect x="96" y="214" width="228" height="36" rx="10" fill="var(--chart-accent)" />
              <rect x="96" y="214" width="26" height="36" rx="10" fill="rgba(255,255,255,0.22)" />
              <rect x="134" y="228" width="96" height="7" rx="3.5" fill="rgba(255,255,255,0.55)" />
              <rect x="112" y="180" width="204" height="36" rx="10" fill="var(--chart-amber)" />
              <rect x="112" y="180" width="26" height="36" rx="10" fill="rgba(255,255,255,0.25)" />
              <rect x="150" y="194" width="80" height="7" rx="3.5" fill="rgba(255,255,255,0.6)" />
              <rect x="126" y="146" width="180" height="36" rx="10" fill="var(--chart-emerald)" />
              <rect x="126" y="146" width="26" height="36" rx="10" fill="rgba(255,255,255,0.25)" />
              <rect x="164" y="160" width="68" height="7" rx="3.5" fill="rgba(255,255,255,0.6)" />
              {/* bookmark */}
              <path d="M272 146h14v30l-7-6-7 6v-30Z" fill="#fef3c7" />
            </g>

            {/* Graduation cap resting on the books */}
            <g transform="translate(120 46)">
              <path d="M96 42 18 12 96-18l78 30-78 30Z" fill="#24486d" />
              <path d="M48 34v30c0 14 22 25 48 25s48-11 48-25V34L96 58 48 34Z" fill="#1c66b4" />
              <path d="M174 12v40" stroke="var(--chart-amber)" strokeWidth="4" strokeLinecap="round" />
              <circle cx="174" cy="58" r="8" fill="var(--chart-amber)" />
              <path d="M64 40v22c0 10 15 18 32 18" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>

        </div>

        {/* Hero footer */}
        <div className="relative mt-8 hidden flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-300 sm:flex lg:mt-6">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('Role-based secure access')}</span>
          <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('April–March academic year')}</span>
          <span className="inline-flex items-center gap-1.5"><Languages className="h-3.5 w-3.5 text-saffron-700 dark:text-saffron-200" aria-hidden="true" />{' '}{tr('English & हिंदी')}</span>
        </div>
      </aside>

      {/* ----------------------------- Right / Form ---------------------------- */}
      <main className="relative flex min-h-[calc(100vh-0px)] flex-col px-5 py-8 sm:px-10 lg:min-h-screen lg:px-12 xl:px-20">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-slate-500 transition hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-300">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('backToHome')}
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />{' '}{tr('Demo mode · no real data')}</span>
        </div>

        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key="login-form"
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            >
              {user && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 px-4 py-3 dark:border-brand-500/25 dark:bg-brand-500/10">
                  <p className="text-xs font-medium text-brand-800 dark:text-brand-200">{tr('You’re signed in as')}{' '}<span className="font-semibold">{user.name}</span> ({tr(user.role)}).
                  </p>
                  <Button size="xs" variant="secondary" iconRight={ArrowRight} onClick={() => navigate(homeForRole(user.role))}>{tr('Go to dashboard')}</Button>
                </div>
              )}

              <h2 className="font-display text-3xl font-semibold tracking-tight text-navy-900 dark:text-white sm:text-[34px]">{t('loginWelcome')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-300">
                {t('loginSubtitle')}
              </p>
              <TricolourBar className="mt-4" />

              {/* Role selector */}
              <div className="mt-6" role="group" aria-label={tr('Select your role')}>
                <p className="label-base">{tr('Sign in as')}</p>
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700/80 dark:bg-slate-900/70">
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
                          'focus-ring flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-xs font-semibold transition-colors sm:flex-row sm:gap-2 sm:text-sm',
                          active
                            ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50'
                            : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {t(r.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                {errors.form && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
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
                    <button type="button" onClick={openReset} className="focus-ring rounded text-xs font-medium text-brand-600 transition hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200">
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
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <UserRound className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> {t('demoTitle')} · {tr(demo.label)}
                  </p>
                  <button
                    type="button" onClick={() => void startSignIn('demo')} disabled={submitting !== null}
                    className="focus-ring inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-brand-600 ring-1 ring-slate-200 transition hover:bg-brand-50 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" /> {submitting === 'demo' ? t('loggingIn') : tr('Use demo account')}
                  </button>
                </div>
                <dl className="mt-3 grid gap-1.5 text-xs sm:grid-cols-[auto_1fr] sm:gap-x-3 sm:gap-y-1.5">
                  <dt className="text-slate-500 dark:text-slate-300">{tr('Identifier')}</dt>
                  <dd className="break-all font-mono font-medium text-slate-800 dark:text-slate-100">{demo.identifier}</dd>
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr('{0} New students admitted from the Admin portal sign in with their roll number and the default password shared at admission.', t('demoHint'))}</p>
                {isSupabaseConfigured && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{tr('Changes are saved to this browser’s demo workspace. Use fictional records and demo-only passwords.')}</p>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Trust footer */}
        <div className="mx-auto mt-4 flex w-full max-w-[460px] flex-col items-center gap-1.5 text-center">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300" aria-hidden="true" /> {t('loginFooter')}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span>{tr('April–March academic year')}</span>
            <span aria-hidden="true">·</span>
            <span>{tr('₹ INR')}</span>
            <span aria-hidden="true">·</span>
            <span>{tr('DD/MM/YYYY')}</span>
          </div>
        </div>
      </main>

      {/* --------------------------- Forgot password --------------------------- */}
      <Modal
        open={resetOpen}
        onClose={() => { if (!resetLoading) setResetOpen(false); }}
        title={resetSent ? t('resetSent') : t('resetTitle')}
        description={resetSent ? undefined : t('resetSubtitle')}
        size="sm"
        footer={resetSent ? (
          <Button onClick={() => setResetOpen(false)}>{t('backToLogin')}</Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => setResetOpen(false)} disabled={resetLoading}>{t('cancel')}</Button>
            <Button type="submit" form="reset-form" loading={resetLoading}>{resetLoading ? t('sendingReset') : t('sendReset')}</Button>
          </>
        )}
      >
        {resetSent ? (
          <div className="flex flex-col items-center text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{resetMessage}</p>
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/70 dark:text-slate-300">{tr('Demo note: email delivery is simulated. Use the demo account to explore SAHI LMS.')}</p>
          </div>
        ) : (
          <form id="reset-form" onSubmit={handleReset} noValidate className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="label-base">{tr('Registered email address')}</label>
              <Input
                id="reset-email" type="email" autoComplete="email" placeholder={tr('e.g. aarav.sharma@sahilms.edu.in')}
                leadingIcon={Mail} value={resetEmail} error={Boolean(resetError)} aria-describedby={resetError ? 'reset-email-error' : undefined}
                onChange={(e) => { setResetEmail(e.target.value); if (resetError) setResetError(''); }}
              />
              {resetError && <p id="reset-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{tr(resetError)}</p>}
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr('Forgot your password? Enter your registered email and we’ll simulate sending a reset link. Students can ask their class teacher or admin to reset it.')}</p>
            {resetLoading && (
              <p className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-300"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />{' '}{tr('Sending mock reset link…')}</p>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}
