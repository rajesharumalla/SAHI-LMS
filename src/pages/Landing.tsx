import { BackgroundMotionButton } from '../components/ui/BackgroundMotionButton';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CalendarCheck, CheckCircle2, GraduationCap, Languages, LayoutDashboard,
  MessagesSquare, Moon, ShieldCheck, Sun, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { homeForRole } from '../lib/navigation';
import { PortalPreview } from '../components/learning/PortalPreview';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { cn } from '../lib/utils';
import { CampusFlow } from '../components/learning/CampusFlow';
import { tr } from '../lib/tr';

export default function Landing() {
  const navigate = useNavigate();
  const { user, theme, toggleTheme, language, toggleLanguage, t } = useApp();
  const features = [
    { title: t('landingFeature1Title'), desc: t('landingFeature1Desc') },
    { title: t('landingFeature2Title'), desc: t('landingFeature2Desc') },
    { title: t('landingFeature3Title'), desc: t('landingFeature3Desc') },
    { title: t('landingFeature4Title'), desc: t('landingFeature4Desc') },
  ];

  const portals = [
    {
      role: 'student', title: tr('Student portal'), icon: GraduationCap,
      points: [tr('See today’s classes and assignment deadlines'), tr('Work through lessons and check what you remember'), tr('Follow attendance, fees, exams and library loans')],
    },
    {
      role: 'teacher', title: tr('Teacher portal'), icon: BookOpen,
      points: [tr('Check the day’s schedule and class lists'), tr('Grade submissions and leave feedback'), tr('View your timetable and request leave')],
    },
    {
      role: 'admin', title: tr('Admin portal'), icon: LayoutDashboard,
      points: [tr('Manage students, teachers, courses and exams'), tr('Track fee collection, dues and expenses'), tr('Run notices, library, transport and hostel')],
    },
  ];

  return (
    <div className="min-h-screen text-slate-800 dark:text-slate-100">
      <main>
      {/* ------------------------------- HERO ------------------------------- */}
      <section className="relative">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <header className="flex items-center justify-between gap-4 py-5">
            <Link to="/" className="focus-ring rounded-xl"><Logo showTagline /><span className="sr-only">{' '}{tr('home')}</span></Link>
            <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-200 md:flex" aria-label={tr('Landing navigation')}>
              <a href="#features" className="focus-ring rounded-lg px-1 transition hover:text-brand-700 dark:hover:text-white">{tr('Features')}</a>
              <a href="#portals" className="focus-ring rounded-lg px-1 transition hover:text-brand-700 dark:hover:text-white">{tr('Portals')}</a>
              <a href="#why" className="focus-ring rounded-lg px-1 transition hover:text-brand-700 dark:hover:text-white">{tr('Why SAHI LMS')}</a>
            </nav>
            <div className="flex items-center gap-1">
              <button type="button" onClick={toggleLanguage} aria-label={language === 'en' ? tr('EN, switch language to Hindi') : tr('हिं, switch language to English')} className="focus-ring inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-600 transition hover:bg-white dark:text-slate-200 dark:hover:bg-white/10">
                <Languages className="h-4 w-4" aria-hidden="true" /> {language === 'en' ? tr('EN') : 'हिं'}
              </button>
              <button type="button" onClick={toggleTheme} aria-label={tr('Toggle theme')} className="focus-ring inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-600 transition hover:bg-white dark:text-slate-200 dark:hover:bg-white/10">
                {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
              </button>
              <BackgroundMotionButton className="text-slate-600 hover:bg-white dark:text-slate-200 dark:hover:bg-white/10 xl:px-3" />
              <Button size="sm" className="ml-1 hidden sm:inline-flex" onClick={() => navigate(user ? homeForRole(user.role) : '/login')}>{user ? tr('Open dashboard') : tr('Login')}</Button>
            </div>
          </header>

          <div className="grid items-center gap-10 pb-16 pt-6 lg:grid-cols-[1fr_1.02fr] lg:gap-14 lg:pb-24 lg:pt-12">
            <div>
              <h1 className="font-display text-[40px] font-semibold leading-[1.08] tracking-tight text-slate-900 dark:text-white sm:text-5xl xl:text-6xl">
                {t('landingTitle1')}<br />{t('landingTitle2')}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-200 sm:text-lg">{t('landingSubtitle')}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" iconRight={ArrowRight} onClick={() => navigate(user ? homeForRole(user.role) : '/login')}>{t('landingLogin')}</Button>
                <a href="#portals" className="focus-ring inline-flex h-12 items-center justify-center rounded-xl bg-white px-6 text-[15px] font-medium text-slate-700 transition hover:bg-slate-50 border border-slate-300 dark:border-slate-700 dark:bg-white/10 dark:text-white dark:hover:bg-white/20">{t('landingExplore')}</a>
              </div>
              <p className="mt-8 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">{tr('The demo opens with 64 fictional students, 20 teachers and 25 courses, so you can try everything safely.')}</p>
            </div>
            <PortalPreview />
          </div>
        </div>
      </section>

      {/* ------------------------------ FEATURES ---------------------------- */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-10 px-5 py-16 lg:py-20 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl">{tr('From the first bell to the last fee receipt')}</h2>
          <dl className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {features.map(({ title, desc }) => (
              <div key={title} className="grid gap-1 py-5 sm:grid-cols-[220px_1fr] sm:gap-8">
                <dt className="font-medium text-slate-900 dark:text-white">{title}</dt>
                <dd className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------------- PORTALS ---------------------------- */}
      <section id="portals" className="scroll-mt-10 bg-white/40 py-16 lg:py-20 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">{tr('One school, three portals')}</h2>
          <p className="mt-2 text-[15px] text-slate-600 dark:text-slate-300">{tr('Choose a role. The next screen has a ready-made demo account for it.')}</p>
          <CampusFlow className="mt-10" />
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            {portals.map(({ role, title, icon: Icon, points }) => (
              <article key={role} className="card flex flex-col overflow-hidden">
                <div className="flex items-center gap-3 px-6 pt-6">
                  <Icon className="h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                  <h3 className="text-xl font-semibold leading-none">{title}</h3>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <ul className="flex-1 space-y-3">
                    {points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                        <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-emerald-500" aria-hidden="true" /> {point}
                      </li>
                    ))}
                  </ul>
                  <Button variant="outline" fullWidth className="mt-6" iconRight={ArrowRight} onClick={() => navigate(user?.role === role ? homeForRole(user.role) : `/login?role=${role}`)}>
                    {user?.role === role ? tr('Open my portal') : tr('Explore the {0} portal', tr(role))}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------- WHY ------------------------------- */}
      <section id="why" className="mx-auto max-w-7xl scroll-mt-10 px-5 py-16 lg:py-20 sm:px-8">
        <h2 className="max-w-xl font-display text-3xl font-semibold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-4xl">{tr('Set up the way Indian campuses already work')}</h2>
        <dl className="mt-10 grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {[
            { icon: Wallet, title: tr('Fees in rupees'), desc: tr('Invoices, part payments, receipts and dues reports in ₹.') },
            { icon: CalendarCheck, title: tr('April to March academic year'), desc: tr('Terms, exams and reports follow the Indian school calendar.') },
            { icon: Languages, title: tr('English and हिंदी'), desc: tr('Switch the navigation language from any screen.') },
            { icon: Users, title: tr('A workspace for each role'), desc: tr('Students, teachers and administrators see the tools they need.') },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="grid grid-cols-[auto_1fr] gap-x-4 border-t border-slate-200 pt-5 dark:border-slate-700">
              <Icon className="row-span-2 mt-0.5 h-5 w-5 text-brand-600 dark:text-brand-300" aria-hidden="true" />
              <dt className="font-semibold text-slate-900 dark:text-white">{title}</dt>
              <dd className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{desc}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
        <div className="paper flex flex-col items-start justify-between gap-6 rounded-2xl px-6 py-10 sm:px-12 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t('landingCtaTitle')}</h2>
            <p className="mt-2 max-w-xl text-[15px] text-slate-600 dark:text-slate-200">{t('landingCtaDesc')}</p>
          </div>
          <Button size="lg" iconRight={ArrowRight} onClick={() => navigate('/login')}>{t('landingLogin')}</Button>
        </div>
      </section>

      {/* ------------------------------- FOOTER ----------------------------- */}
      </main>

      <footer className="border-t border-slate-200 bg-white/40 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-5 py-8 sm:px-8 md:flex-row">
          <div className="flex flex-col items-center gap-2 md:items-start">
            <Logo showTagline />
            <p className="text-xs text-slate-600 dark:text-slate-300">{tr('For Indian schools and colleges.')}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-300">
            <a href="#features" className="transition hover:text-brand-600">{tr('Features')}</a>
            <a href="#portals" className="transition hover:text-brand-600">{tr('Portals')}</a>
            <a href="#why" className="transition hover:text-brand-600">{tr('Why SAHI LMS')}</a>
            <Link to="/login" className="transition hover:text-brand-600">{tr('Login')}</Link>
          </div>
          <div className="text-center text-xs text-slate-600 dark:text-slate-300 md:text-right">
            <p>{tr('© {0} SAHI LMS. Frontend demo.', new Date().getFullYear())}</p>
            <p className="mt-0.5">{tr('Mock services · Ready for Supabase.')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
