import { Suspense, lazy, useEffect } from 'react';
import { BackgroundMotionButton } from '../components/ui/BackgroundMotionButton';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Languages, Moon, ShieldCheck, Sun, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { homeForRole } from '../lib/navigation';
import { Logo, LogoMark, TricolourBar } from '../components/ui/Logo';
import { TAGLINE } from '../lib/logoArt';
import { Button } from '../components/ui/Button';
import { cn } from '../lib/utils';
import { ModuleLayers } from '../components/home/ModuleLayers';
import { HeroVisual } from '../components/home/HeroVisual';
import { tr } from '../lib/tr';
import { useOpening } from '../hooks/useOpening';
import { VisitProvider } from '../hooks/useVisit';

const PortalTour = lazy(() => import('../components/home/PortalTour').then((m) => ({ default: m.PortalTour })));
const CampusFlow = lazy(() => import('../components/learning/CampusFlow').then((m) => ({ default: m.CampusFlow })));

export default function Landing() {
  const navigate = useNavigate();
  const page = useOpening<HTMLDivElement>();
  // The sign-in page is fetched once this one is showing, so it opens at once.
  useEffect(() => {
    const timer = window.setTimeout(() => { void import('./Login').catch(() => undefined); }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  const { user, theme, toggleTheme, language, toggleLanguage, t } = useApp();
  const sections = [
    { id: 'portals', label: tr('Portals') }, { id: 'features', label: tr('Features') },
    { id: 'how', label: tr('How it works') }, { id: 'why', label: tr('Why SAHI LMS') },
  ];
  const heading = cn('text-balance font-display text-[32px] font-bold leading-[1.12] text-ink sm:text-[42px]', language === 'hi' ? '!leading-[1.3] sm:text-[38px]' : 'tracking-[-0.022em]');

  return (
    <VisitProvider>
    <div ref={page} className="min-h-screen text-slate-800 dark:text-slate-100">
      <main>
      {/* ------------------------------- HERO ------------------------------- */}
      <section className="relative isolate overflow-x-clip">
        <div className="hero-grid" aria-hidden="true" />
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <header className="flex items-center justify-between gap-2 py-5 sm:gap-4">
            <Link to="/" className="focus-ring rounded-xl"><Logo tagline /><span className="sr-only">{' '}{tr('home')}</span></Link>
            <nav className="hidden items-center gap-7 whitespace-nowrap text-sm font-medium text-slate-600 dark:text-slate-200 lg:flex" aria-label={tr('Landing navigation')}>
              {sections.map((s) => <a key={s.id} href={`#${s.id}`} className="focus-ring rounded-lg px-1 transition hover:text-brand-700 dark:hover:text-white">{s.label}</a>)}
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

          <div className="grid items-center gap-10 pb-14 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-12 lg:pb-20 lg:pt-6 xl:gap-20">
            <div className="text-center lg:text-left">
              <h1 className={cn('font-display font-bold text-ink', language === 'hi' ? 'text-[38px] leading-[1.25] sm:text-5xl sm:leading-[1.25] lg:text-[42px] lg:leading-[1.25] xl:text-[54px] xl:leading-[1.22]' : 'text-[44px] leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-[54px] xl:text-[72px]')}>
                <span data-open="0" className="block">{t('landingTitle1')}{' '}</span><span data-open="1" className="block">{t('landingTitle2')}</span>
              </h1>
              <p data-open="2" className="mx-auto mt-6 max-w-lg text-pretty text-[17px] leading-relaxed text-slate-600 dark:text-slate-200 sm:text-lg lg:mx-0">{t('landingSubtitle')}</p>
              <div data-open="3" className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                <Button size="lg" iconRight={ArrowRight} onClick={() => navigate(user ? homeForRole(user.role) : '/login')}>{t('landingLogin')}</Button>
                <a href="#portals" className="focus-ring inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-6 text-[15px] font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-white/10 dark:text-white dark:hover:bg-white/20">{t('landingExplore')}</a>
              </div>
              <p data-open="4" className="mx-auto mt-8 max-w-md text-pretty text-sm leading-relaxed text-slate-600 dark:text-slate-300 lg:mx-0">{tr('In English and हिंदी, on a computer or a phone.')}</p>
            </div>
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* ---------------------------- WHO IT IS FOR -------------------------- */}
      <section id="portals" className="mx-auto max-w-7xl scroll-mt-10 px-5 py-14 sm:px-8 lg:py-20">
        <h2 data-reveal className={heading}>{tr('One school, three portals')}</h2>
        <p data-reveal className="mb-8 mt-3 max-w-xl text-[17px] leading-relaxed text-slate-600 dark:text-slate-300">{tr('Choose a role to see what its portal covers.')}</p>
        <div data-reveal className="min-h-[480px]"><Suspense fallback={null}><PortalTour /></Suspense></div>
      </section>

      {/* ----------------------------- WHAT IT DOES -------------------------- */}
      <section id="features" className="scroll-mt-0 border-y border-[color:var(--hairline)] bg-white/50 py-16 dark:bg-slate-900/40 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 data-reveal className={cn(heading, 'mx-auto max-w-2xl text-center')}>{tr('From the first bell to the last fee receipt')}</h2>
          <p data-reveal className="mx-auto mb-12 mt-3 max-w-xl text-balance text-center text-[17px] leading-relaxed text-slate-600 dark:text-slate-300">{tr('Three layers of school work, built on the same records.')}</p>
          <ModuleLayers />
        </div>
      </section>

      {/* ------------------------------ HOW IT WORKS ------------------------- */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-10 px-5 py-16 sm:px-8 lg:py-24">
        <h2 data-reveal className={cn(heading, 'max-w-2xl')}>{tr('Follow one assignment through the school')}</h2>
        <div className="min-h-[480px]"><Suspense fallback={null}><CampusFlow className="mt-8" /></Suspense></div>
      </section>

      {/* -------------------------------- WHY ------------------------------- */}
      <section id="why" className="scroll-mt-0 border-y border-[color:var(--hairline)] bg-white/50 py-16 dark:bg-slate-900/40 lg:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
          <div data-reveal>
            <h2 className={cn(heading, 'max-w-md')}>{tr('Set up the way Indian campuses already work')}</h2>
            <TricolourBar className="mt-6 w-24" />
          </div>
          <ul data-reveal="items" className="divide-y divide-slate-200 dark:divide-slate-800">
            {[
              { icon: Wallet, title: tr('Fees in rupees'), desc: tr('Invoices, part payments, receipts and dues reports in ₹.') },
              { icon: CalendarCheck, title: tr('April to March academic year'), desc: tr('Terms, exams and reports follow the Indian school calendar.') },
              { icon: Languages, title: tr('English and हिंदी'), desc: tr('Change the language from any screen.') },
              { icon: ShieldCheck, title: t('landingFeature4Title'), desc: t('landingFeature4Desc') },
            ].map(({ icon: Icon, title, desc }) => (
              <li key={title} className="grid grid-cols-[auto_1fr] gap-x-5 py-6 first:pt-0 last:pb-0">
                <span className="row-span-2 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <h3 className="text-lg font-semibold leading-snug text-ink">{title}</h3>
                <p className="mt-0.5 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------- CLOSING ---------------------------- */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
        <div data-reveal className="paper relative isolate overflow-hidden rounded-3xl px-6 py-12 sm:px-14 sm:py-16">
          <LogoMark className="pointer-events-none absolute right-20 top-1/2 -z-10 hidden h-[260px] w-[260px] -translate-y-1/2 lg:block" />
          <div className="max-w-md lg:max-w-xl">
            <h2 className={heading}>{t('landingCtaTitle')}</h2>
            <p className="mt-3 max-w-md text-[17px] leading-relaxed text-slate-600 dark:text-slate-200">{t('landingCtaDesc')}</p>
            <Button size="lg" className="mt-8" iconRight={ArrowRight} onClick={() => navigate('/login')}>{t('landingLogin')}</Button>
          </div>
        </div>
      </section>
      </main>

      {/* ------------------------------- FOOTER ----------------------------- */}
      <footer className="border-t border-[color:var(--hairline)] bg-white/60 dark:bg-slate-900/50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Logo tagline="always" />
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">{tr('For Indian schools and colleges.')}</p>
          </div>
          <nav aria-label={tr('On this page')}>
            <p className="text-sm font-semibold text-ink">{tr('On this page')}</p>
            <ul className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="focus-ring inline-block rounded py-1.5 transition hover:text-brand-700 dark:hover:text-white">{s.label}</a></li>)}
            </ul>
          </nav>
          <nav aria-label={tr('Sign in')}>
            <p className="text-sm font-semibold text-ink">{tr('Sign in')}</p>
            <ul className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {(['admin', 'teacher', 'student'] as const).map((role) => <li key={role}><Link to={`/login?role=${role}`} className="focus-ring inline-block rounded py-1.5 transition hover:text-brand-700 dark:hover:text-white">{tr('{0} portal', tr({ admin: 'Admin', teacher: 'Teacher', student: 'Student' }[role]))}</Link></li>)}
            </ul>
          </nav>
        </div>
        <div className="mx-auto flex max-w-7xl flex-col gap-1 border-t border-[color:var(--hairline)] px-5 py-5 text-xs text-slate-600 dark:text-slate-300 sm:flex-row sm:justify-between sm:px-8">
          <p>{tr('© {0} SAHI LMS', new Date().getFullYear())}</p>
          <p>{TAGLINE}</p>
        </div>
      </footer>
    </div>
    </VisitProvider>
  );
}
