import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, GraduationCap, Home, KeyRound,
  Languages, Loader2, Lock, Mail, Moon, RefreshCw, ShieldCheck, Sparkles, Sun, UserRound, Users,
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

/** Split-screen login: gradient hero on the left, role-based sign in on the right. */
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
      if (!/^[A-Za-z0-9._@-]{4,}$/.test(id)) next.identifier = 'Enter a valid roll number (e.g. SAH-2026-1042) or email address.';
    } else if (!isValidEmail(id)) {
      next.identifier = 'Enter a valid email address, e.g. name@sahilms.edu.in.';
    }
    if (!password) next.password = 'Password is required.';
    else if (password.length < 6) next.password = 'Password must be at least 6 characters long.';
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
      if (authUser.role === 'student' && authUser.passwordIsDefault) {
        navigate('/student/change-password', { replace: true, state: { from: destination } });
      } else {
        toast(`Welcome back, ${authUser.name.split(' ')[0]}!`, { variant: 'success' });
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
      setResetError('Enter a valid registered email address.');
      return;
    }
    setResetError('');
    setResetLoading(true);
    try {
      const res = await requestPasswordReset(resetEmail.trim());
      setResetMessage(res.message);
      setResetSent(true);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Could not send the reset link. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const identifierIcon = role === 'student' ? UserRound : Mail;

  return (
    <div className="relative min-h-screen bg-white text-slate-800 dark:bg-[#070b18] dark:text-slate-100 lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* ----------------------------- Left / Hero ----------------------------- */}
      <aside className="relative isolate flex flex-col overflow-hidden bg-gradient-to-br from-[#1c1a6e] via-[#4338ca] to-[#f97c16] px-6 py-8 text-white sm:px-10 lg:min-h-screen lg:px-12 lg:py-10 xl:px-16">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-50" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-20 top-24 h-72 w-72 rounded-full bg-sky-400/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 bottom-10 h-96 w-96 rounded-full bg-saffron-300/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute left-1/3 top-1/2 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl" aria-hidden="true" />

        {/* Brand row */}
        <div className="relative flex items-center justify-between">
          <Link to="/" className="focus-ring rounded-xl" aria-label="SAHI LMS home">
            <Logo variant="light" showTagline />
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button" onClick={toggleLanguage} aria-label="Toggle language"
              className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white backdrop-blur transition hover:bg-white/20"
            >
              <Languages className="h-4 w-4" aria-hidden="true" /> {language === 'en' ? 'EN' : 'हिं'}
            </button>
            <button
              type="button" onClick={toggleTheme} aria-label="Toggle theme"
              className="focus-ring flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
            >
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Copy */}
        <div className="relative mt-10 max-w-xl lg:mt-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-50 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
            {t('landingTag')}
          </span>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl xl:text-[56px]">
            Learn Today.<br />
            <span className="text-gradient-warm">Build Tomorrow.</span>
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-indigo-100/90">
            SAHI LMS — Empowering Schools and Colleges across India with a smarter, simpler learning management system.
          </p>
        </div>

        {/* Illustration: books + graduation cap + knowledge orbit */}
        <div className="relative mx-auto mt-8 w-full max-w-[420px] flex-1 lg:mt-6" aria-hidden="true">
          <svg viewBox="0 0 420 300" className="h-auto w-full drop-shadow-2xl" role="presentation">
            <defs>
              <linearGradient id="loginCap" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#dbeafe" />
              </linearGradient>
              <linearGradient id="loginBookA" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
              <linearGradient id="loginBookB" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#4f46e5" />
              </linearGradient>
              <linearGradient id="loginBookC" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
            </defs>

            {/* halo rings */}
            <circle cx="210" cy="150" r="128" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" strokeDasharray="6 10" />
            <circle cx="210" cy="150" r="98" fill="rgba(255,255,255,0.08)" />
            <circle cx="210" cy="150" r="70" fill="rgba(255,255,255,0.10)" />

            {/* floating subject chips */}
            <g className="animate-float" style={{ animationDuration: '6s' }}>
              <rect x="20" y="58" width="56" height="56" rx="18" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.35)" />
              <text x="48" y="93" textAnchor="middle" fontSize="24" fontWeight="800" fill="#fff">π</text>
            </g>
            <g className="animate-float" style={{ animationDuration: '7s', animationDelay: '0.6s' }}>
              <rect x="332" y="44" width="60" height="60" rx="18" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.35)" />
              <text x="362" y="84" textAnchor="middle" fontSize="26" fontWeight="800" fill="#fde68a">Σ</text>
            </g>
            <g className="animate-float" style={{ animationDuration: '5.4s', animationDelay: '0.3s' }}>
              <rect x="330" y="196" width="58" height="58" rx="18" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.35)" />
              <text x="359" y="232" textAnchor="middle" fontSize="22" fontWeight="800" fill="#fff">&lt;/&gt;</text>
            </g>
            <g className="animate-float" style={{ animationDuration: '6.4s', animationDelay: '0.9s' }}>
              <rect x="22" y="204" width="58" height="58" rx="18" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.35)" />
              <text x="51" y="241" textAnchor="middle" fontSize="24" fontWeight="800" fill="#fff">A+</text>
            </g>

            {/* Book stack */}
            <g>
              <rect x="96" y="214" width="228" height="36" rx="10" fill="url(#loginBookB)" />
              <rect x="96" y="214" width="26" height="36" rx="10" fill="rgba(255,255,255,0.22)" />
              <rect x="134" y="228" width="96" height="7" rx="3.5" fill="rgba(255,255,255,0.55)" />
              <rect x="112" y="180" width="204" height="36" rx="10" fill="url(#loginBookA)" />
              <rect x="112" y="180" width="26" height="36" rx="10" fill="rgba(255,255,255,0.25)" />
              <rect x="150" y="194" width="80" height="7" rx="3.5" fill="rgba(255,255,255,0.6)" />
              <rect x="126" y="146" width="180" height="36" rx="10" fill="url(#loginBookC)" />
              <rect x="126" y="146" width="26" height="36" rx="10" fill="rgba(255,255,255,0.25)" />
              <rect x="164" y="160" width="68" height="7" rx="3.5" fill="rgba(255,255,255,0.6)" />
              {/* bookmark */}
              <path d="M272 146h14v30l-7-6-7 6v-30Z" fill="#fef3c7" />
            </g>

            {/* Graduation cap resting on the books */}
            <g transform="translate(120 46)">
              <path d="M96 42 18 12 96-18l78 30-78 30Z" fill="url(#loginCap)" />
              <path d="M48 34v30c0 14 22 25 48 25s48-11 48-25V34L96 58 48 34Z" fill="rgba(255,255,255,0.92)" />
              <path d="M174 12v40" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
              <circle cx="174" cy="58" r="8" fill="#fbbf24" />
              <path d="M64 40v22c0 10 15 18 32 18" fill="none" stroke="rgba(79,70,229,0.35)" strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>

          {/* Small floating result cards */}
          <div className="absolute -left-2 bottom-2 hidden items-center gap-2.5 rounded-2xl border border-white/25 bg-white/95 px-3.5 py-2.5 text-slate-800 shadow-xl backdrop-blur sm:flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-[18px] w-[18px]" /></span>
            <div>
              <p className="text-[11px] font-extrabold leading-tight text-navy-900">Attendance 92%</p>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">Above 90% — great going!</p>
            </div>
          </div>
          <div className="absolute -right-1 top-6 hidden items-center gap-2.5 rounded-2xl border border-white/25 bg-white/95 px-3.5 py-2.5 text-slate-800 shadow-xl backdrop-blur sm:flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-brand-600"><GraduationCap className="h-[18px] w-[18px]" /></span>
            <div>
              <p className="text-[11px] font-extrabold leading-tight text-navy-900">GPA 8.6 / 10</p>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">Grade A2 · Excellent</p>
            </div>
          </div>
        </div>

        {/* Hero footer */}
        <div className="relative mt-8 hidden flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-medium text-indigo-100/85 sm:flex lg:mt-6">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" /> Role-based secure access</span>
          <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" /> April–March academic year</span>
          <span className="inline-flex items-center gap-1.5"><Languages className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" /> English &amp; हिंदी</span>
        </div>
      </aside>

      {/* ----------------------------- Right / Form ---------------------------- */}
      <main className="relative flex min-h-[calc(100vh-0px)] flex-col px-5 py-8 sm:px-10 lg:min-h-screen lg:px-12 xl:px-20">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-500 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('backToHome')}
          </Link>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" /> Demo mode · no real data
          </span>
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
                  <p className="text-xs font-medium text-brand-800 dark:text-brand-200">
                    You’re signed in as <span className="font-bold">{user.name}</span> ({user.role}).
                  </p>
                  <Button size="xs" variant="secondary" iconRight={ArrowRight} onClick={() => navigate(homeForRole(user.role))}>Go to dashboard</Button>
                </div>
              )}

              <h2 className="font-display text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-[34px]">{t('loginWelcome')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                Sign in to your SAHI LMS account to continue learning, teaching and growing together.
              </p>
              <TricolourBar className="mt-4" />

              {/* Role selector */}
              <div className="mt-6" role="group" aria-label="Select your role">
                <p className="label-base">Sign in as</p>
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
                          'focus-ring flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-xs font-bold transition-all duration-200 sm:flex-row sm:gap-2 sm:text-[13px]',
                          active
                            ? 'bg-gradient-to-br from-brand-600 to-indigo-500 text-white shadow-indigo'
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
                  <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errors.form}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="login-identifier" className="label-base">{t('identifierLabel')}</label>
                  <Input
                    id="login-identifier"
                    name="identifier"
                    type={role === 'student' ? 'text' : 'email'}
                    autoComplete="username"
                    placeholder={role === 'student' ? 'e.g. SAH-2026-1042 or your email' : 'e.g. name@sahilms.edu.in'}
                    leadingIcon={identifierIcon}
                    value={identifier}
                    error={Boolean(errors.identifier)}
                    aria-describedby={errors.identifier ? 'login-identifier-error' : undefined}
                    onChange={(e) => { setIdentifier(e.target.value); if (errors.identifier || errors.form) setErrors((p) => ({ ...p, identifier: undefined, form: undefined })); }}
                    className="h-12 rounded-2xl"
                  />
                  {errors.identifier && (
                    <p id="login-identifier-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.identifier}</p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="login-password" className="mb-0 block text-sm font-semibold text-slate-700 dark:text-slate-200">{t('passwordLabel')}</label>
                    <button type="button" onClick={openReset} className="focus-ring rounded text-xs font-semibold text-brand-600 transition hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200">
                      {t('forgotPassword')}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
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
                    <p id="login-password-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{errors.password}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <label htmlFor="login-remember" className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                    <input
                      id="login-remember" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-600 dark:bg-slate-800"
                    />
                    Remember me on this device
                  </label>
                </div>

                <Button type="submit" size="lg" fullWidth loading={submitting === 'manual'} disabled={submitting === 'demo'} iconRight={submitting ? undefined : ArrowRight} className="mt-1 h-12 text-[15px]">
                  {submitting === 'manual' ? t('loggingIn') : t('loginButton')}
                </Button>
              </form>

              {/* Demo accounts */}
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    <Sparkles className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> {t('demoTitle')} · {demo.label}
                  </p>
                  <button
                    type="button" onClick={() => void startSignIn('demo')} disabled={submitting !== null}
                    className="focus-ring inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-brand-600 shadow-sm ring-1 ring-slate-200 transition hover:bg-brand-50 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" /> {submitting === 'demo' ? t('loggingIn') : 'Use demo account'}
                  </button>
                </div>
                <dl className="mt-3 grid gap-1.5 text-xs sm:grid-cols-[auto_1fr] sm:gap-x-3 sm:gap-y-1.5">
                  <dt className="text-slate-500 dark:text-slate-400">Identifier</dt>
                  <dd className="break-all font-mono font-semibold text-slate-800 dark:text-slate-100">{demo.identifier}</dd>
                </dl>
                <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('demoHint')} New students admitted from the Admin portal sign in with their roll number and the default password shared at admission.
                </p>
                {isSupabaseConfigured && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Changes are saved to this browser’s demo workspace. Use fictional records and demo-only passwords.
                  </p>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Trust footer */}
        <div className="mx-auto mt-4 flex w-full max-w-[460px] flex-col items-center gap-1.5 text-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" /> {t('loginFooter')}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            <span>April–March academic year</span>
            <span aria-hidden="true">·</span>
            <span>₹ INR</span>
            <span aria-hidden="true">·</span>
            <span>DD/MM/YYYY</span>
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
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-300">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{resetMessage}</p>
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
              Demo note: email delivery is simulated. Use the demo account to explore SAHI LMS.
            </p>
          </div>
        ) : (
          <form id="reset-form" onSubmit={handleReset} noValidate className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="label-base">Registered email address</label>
              <Input
                id="reset-email" type="email" autoComplete="email" placeholder="e.g. aarav.sharma@sahilms.edu.in"
                leadingIcon={Mail} value={resetEmail} error={Boolean(resetError)} aria-describedby={resetError ? 'reset-email-error' : undefined}
                onChange={(e) => { setResetEmail(e.target.value); if (resetError) setResetError(''); }}
              />
              {resetError && <p id="reset-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{resetError}</p>}
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Forgot your password? Enter your registered email and we’ll simulate sending a reset link. Students can ask their class teacher or admin to reset it.
            </p>
            {resetLoading && (
              <p className="inline-flex items-center gap-2 text-xs font-medium text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Sending mock reset link…</p>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}
