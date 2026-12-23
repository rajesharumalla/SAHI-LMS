import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, BarChart3, BookOpen, CalendarCheck, CheckCircle2, GraduationCap, Languages, LayoutDashboard,
  MessagesSquare, Moon, ShieldCheck, Sparkles, Sun, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { homeForRole } from '../lib/navigation';
import { Logo, TricolourBar } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { cn } from '../lib/utils';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } },
};

export default function Landing() {
  const navigate = useNavigate();
  const { user, theme, toggleTheme, language, toggleLanguage, t } = useApp();
  const features = [
    { icon: BookOpen, title: t('landingFeature1Title'), desc: t('landingFeature1Desc'), tone: 'from-indigo-500 to-blue-600', soft: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
    { icon: MessagesSquare, title: t('landingFeature2Title'), desc: t('landingFeature2Desc'), tone: 'from-saffron-500 to-orange-500', soft: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
    { icon: TrendingUp, title: t('landingFeature3Title'), desc: t('landingFeature3Desc'), tone: 'from-emerald-500 to-teal-600', soft: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
    { icon: ShieldCheck, title: t('landingFeature4Title'), desc: t('landingFeature4Desc'), tone: 'from-violet-500 to-fuchsia-600', soft: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  ];

  const portals = [
    {
      role: 'student', title: 'Student Portal', icon: GraduationCap, accent: 'from-indigo-600 via-blue-600 to-sky-500',
      tagline: 'Learning that feels alive.', points: ['Today’s classes & live assignment countdowns', 'Interactive course modules with progress tracking', 'Attendance calendar, fees, exams and library'],
    },
    {
      role: 'teacher', title: 'Teacher Portal', icon: BookOpen, accent: 'from-saffron-500 via-orange-500 to-rose-500',
      tagline: 'Teach more. Admin less.', points: ['Today’s schedule and class overview', 'Grade submissions with feedback in seconds', 'Timetable and leave requests in one place'],
    },
    {
      role: 'admin', title: 'Admin Console', icon: LayoutDashboard, accent: 'from-emerald-500 via-teal-500 to-cyan-600',
      tagline: 'One view of the whole campus.', points: ['Students, teachers, courses and exams', 'Fee collection, dues and expense tracking', 'Reports, notices, library, transport & hostel'],
    },
  ];

  const heroStats = [
    { value: '120+', label: 'Schools & colleges' },
    { value: '50,000+', label: 'Learners empowered' },
    { value: '98%', label: 'Attendance visibility' },
    { value: '24×7', label: 'Learning access' },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-800 dark:bg-[#070b18] dark:text-slate-100">
      <main>
      {/* ------------------------------- HERO ------------------------------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#161f7a] via-[#4338ca] to-[#f97c16] text-white">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-60" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-24 top-24 h-80 w-80 rounded-full bg-sky-400/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-16 bottom-0 h-[420px] w-[420px] rounded-full bg-saffron-300/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute left-1/3 top-1/2 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl" aria-hidden="true" />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          {/* Top bar */}
          <header className="flex items-center justify-between gap-4 py-5">
            <Link to="/" className="focus-ring rounded-xl" aria-label="SAHI LMS home">
              <Logo variant="light" showTagline />
            </Link>
            <nav className="hidden items-center gap-7 text-sm font-semibold text-indigo-100/90 md:flex" aria-label="Landing navigation">
              <a href="#features" className="rounded-lg px-1 transition hover:text-white">Features</a>
              <a href="#portals" className="rounded-lg px-1 transition hover:text-white">Portals</a>
              <a href="#why" className="rounded-lg px-1 transition hover:text-white">Why SAHI LMS</a>
            </nav>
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
              {user ? (
                <Button variant="saffron" size="sm" className="ml-1 hidden sm:inline-flex" onClick={() => navigate(homeForRole(user.role))}>
                  Open Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button variant="saffron" size="sm" className="ml-1 hidden sm:inline-flex" onClick={() => navigate('/login')}>
                  Login <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </header>

          <div className="grid items-center gap-10 pb-20 pt-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:pb-28 lg:pt-12">
            {/* Copy */}
            <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09 } } }}>
              <motion.div variants={fadeUp} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-50 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                {t('landingTag')}
              </motion.div>
              <motion.h1 variants={fadeUp} className="mt-5 font-display text-[42px] font-extrabold leading-[1.06] tracking-tight sm:text-6xl xl:text-[68px]">
                {t('landingTitle1')}<br />
                <span className="text-gradient-warm">{t('landingTitle2')}</span>
              </motion.h1>
              <motion.p variants={fadeUp} className="mt-5 max-w-xl text-base leading-relaxed text-indigo-100/90 sm:text-lg">
                {t('landingSubtitle')}
              </motion.p>
              <motion.div variants={fadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button size="lg" variant="saffron" className="w-full text-base sm:w-auto" iconRight={ArrowRight} onClick={() => navigate('/login')}>
                    {t('landingLogin')}
                  </Button>
                <a
                  href="#portals"
                  className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 text-[15px] font-semibold text-white backdrop-blur transition hover:bg-white/20 "
                >
                  {t('landingExplore')}
                </a>
              </motion.div>
              <motion.div variants={fadeUp} className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
                <div className="flex -space-x-2.5" aria-hidden="true">
                  {['AS', 'AK', 'RM', 'PS', 'VD'].map((initials, i) => (
                    <span key={initials} className={cn('flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/70 text-[10px] font-bold', ['bg-saffron-400 text-navy-900', 'bg-sky-400 text-navy-900', 'bg-emerald-400 text-navy-900', 'bg-rose-300 text-navy-900', 'bg-violet-300 text-navy-900'][i])}>
                      {initials}
                    </span>
                  ))}
                </div>
                <div>
                  <div className="flex items-center gap-1 text-saffron-300" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, i) => <span key={i}>★</span>)}
                  </div>
                  <p className="text-xs font-medium text-indigo-100/90">{t('landingTrusted')}</p>
                </div>
              </motion.div>
            </motion.div>

            {/* Hero visual */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2, ease: 'easeOut' }}
              className="relative mx-auto h-[430px] w-full max-w-[540px] sm:h-[490px]"
              aria-hidden="true"
            >
              <div className="absolute inset-x-6 top-8 h-[380px] rounded-[2.5rem] border border-white/20 bg-white/10 backdrop-blur-sm sm:inset-x-12" />
              <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-saffron-300/50 to-sky-300/40 blur-2xl" />

              {/* Main dashboard preview */}
              <div className="absolute left-1/2 top-1/2 w-[300px] max-w-full -translate-x-1/2 -translate-y-1/2 sm:w-[340px]">
                <div className="rounded-3xl border border-white/40 bg-white p-5 text-slate-800 shadow-2xl shadow-navy-950/40 backdrop-blur motion-safe:animate-float sm:p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-500 text-white"><GraduationCap className="h-5 w-5" /></span>
                      <div>
                        <p className="text-[13px] font-extrabold leading-tight text-navy-900">Welcome back, Aarav!</p>
                        <p className="text-[10px] text-slate-600">Class 11 · Science</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-800">LIVE</span>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-emerald-50 p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">Attendance</p>
                      <p className="mt-1 text-3xl font-extrabold text-emerald-800">92%</p>
                      <div className="mt-2 h-1.5 rounded-full bg-emerald-200"><div className="h-full w-[92%] rounded-full bg-emerald-500" /></div>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-500 p-3.5 text-white">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-100/80">Overall GPA</p>
                      <p className="mt-1 text-3xl font-extrabold">8.6<span className="text-sm font-semibold text-indigo-200">/10</span></p>
                      <p className="mt-1.5 text-[10px] text-indigo-100/80">Excellent performance</p>
                    </div>
                  </div>
                  <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-800">Singly Linked List in Python</span>
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold text-rose-700">2d 8h left</span>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-600">Data Structures · Dr. Rohan Mehta</p>
                  </div>
                </div>
              </div>

              {/* Floating assignment chip */}
              <motion.div
                animate={{ y: [0, 8, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
                className="absolute left-0 top-10 flex items-center gap-2.5 rounded-2xl border border-white/40 bg-white/95 px-3.5 py-3 text-slate-800 shadow-xl shadow-navy-950/30 sm:left-2"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600"><CalendarCheck className="h-[18px] w-[18px]" /></span>
                <div>
                  <p className="text-[11px] font-extrabold text-navy-900">Today’s Classes</p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400">5 periods · Next: Physics</p>
                </div>
              </motion.div>

              {/* Floating fee chip */}
              <motion.div
                animate={{ y: [0, -7, 0] }} transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
                className="absolute bottom-8 right-0 rounded-2xl border border-white/40 bg-white/95 px-4 py-3 text-slate-800 shadow-xl shadow-navy-950/30 sm:right-1"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-brand-600"><Wallet className="h-[18px] w-[18px]" /></span>
                  <div>
                    <p className="text-[10px] font-semibold text-slate-500">Term 2 Fee Paid</p>
                    <p className="text-sm font-extrabold text-navy-900">₹30,000 <span className="ml-1 text-[9px] font-bold text-emerald-800">SUCCESS</span></p>
                  </div>
                </div>
              </motion.div>

              {/* Result badge */}
              <motion.div
                animate={{ y: [0, 9, 0] }} transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
                className="absolute right-1 top-4 flex items-center gap-2 rounded-2xl border border-white/40 bg-white/95 px-3.5 py-2.5 text-slate-800 shadow-xl shadow-navy-950/30 sm:right-3"
              >
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                <div>
                  <p className="text-[10px] font-extrabold text-navy-900">Grade A2</p>
                  <p className="text-[9px] text-slate-500">Mid Term · 86%</p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Stats bar */}
        <div className="relative border-t border-white/15 bg-navy-950/25 backdrop-blur">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-6 sm:grid-cols-4 sm:px-8">
            {heroStats.map((stat) => (
              <div key={stat.label} className="text-center sm:text-left">
                <p className="font-display text-2xl font-extrabold text-white sm:text-3xl">{stat.value}</p>
                <p className="mt-0.5 text-xs font-medium text-indigo-100/75">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------ FEATURES ---------------------------- */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-10 px-5 py-20 sm:px-8">
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }} variants={fadeUp} className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Built for Indian schools &amp; colleges
          </span>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-4xl">
            Everything your institution needs, <span className="text-gradient">beautifully connected.</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-500 dark:text-slate-400">
            From the first period bell to the last fee receipt — SAHI LMS brings learning, teaching and administration into one joyful workspace.
          </p>
        </motion.div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <motion.article
                key={feature.title}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
                className="card group relative h-full overflow-hidden p-6 transition-shadow duration-300 hover:shadow-card-hover"
              >
                <div className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-0 transition-opacity duration-300 group-hover:opacity-100', feature.tone)} aria-hidden="true" />
                <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 ', feature.soft)}>
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-navy-900 dark:text-white">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{feature.desc}</p>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* ------------------------------- PORTALS ---------------------------- */}
      <section id="portals" className="scroll-mt-10 bg-slate-50/80 py-20 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }} variants={fadeUp} className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-saffron-800 dark:text-saffron-400">Three tailored experiences</span>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-4xl">One SAHI LMS. A portal for everyone.</h2>
            <p className="mt-3 text-[15px] text-slate-500 dark:text-slate-400">Pick a role on the login screen to explore a fully interactive demo tailored to how you work.</p>
          </motion.div>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {portals.map((portal, i) => {
              const Icon = portal.icon;
              return (
                <motion.article
                  key={portal.role}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: i * 0.1 }}
                  className="card group flex flex-col overflow-hidden transition-shadow duration-300 hover:shadow-card-hover"
                >
                  <div className={cn('relative overflow-hidden bg-gradient-to-br p-6 text-white', portal.accent)}>
                    <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/15 blur-xl transition-transform duration-500 " aria-hidden="true" />
                    <div className="pointer-events-none absolute inset-0 bg-dots opacity-50" aria-hidden="true" />
                    <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur transition-transform duration-300 "><Icon className="h-6 w-6" aria-hidden="true" /></span>
                    <h3 className="relative mt-4 text-xl font-extrabold">{portal.title}</h3>
                    <p className="relative mt-1 text-sm text-white/85">{portal.tagline}</p>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <ul className="space-y-3">
                      {portal.points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-emerald-500" aria-hidden="true" /> {point}
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant="outline" fullWidth className="mt-6" iconRight={ArrowRight}
                      onClick={() => navigate(`/login?role=${portal.role}`)}
                    >
                      {user?.role === portal.role ? 'Open my portal' : `Explore ${portal.role === 'admin' ? 'Admin' : portal.role === 'student' ? 'Student' : 'Teacher'} portal`}
                    </Button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* -------------------------------- WHY ------------------------------- */}
      <section id="why" className="mx-auto max-w-7xl scroll-mt-10 px-5 py-20 sm:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }} variants={fadeUp}>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-saffron-700 dark:bg-orange-500/15 dark:text-orange-300">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> Made for Bharat
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-4xl">
              Thoughtfully local. <span className="text-gradient">Remarkably simple.</span>
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-500 dark:text-slate-400">
              SAHI LMS speaks the language of Indian campuses — quite literally. Every detail, from the April–March academic year to rupee formatting and bilingual navigation, is designed for schools and colleges here.
            </p>
            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              {[
                { icon: Wallet, title: 'Rupee-native fee management', desc: 'Invoices, UPI/card mock payments, receipts and due reports in ₹.' },
                { icon: CalendarCheck, title: 'April → March academic year', desc: 'Terms, exams and reports aligned to the Indian academic calendar.' },
                { icon: Languages, title: 'English & हिंदी interface', desc: 'Switch language and light/dark mode from any screen.' },
                { icon: Users, title: 'Role-based experiences', desc: 'Students, teachers and administrators each get a focused workspace.' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <div>
                      <h3 className="text-sm font-bold text-navy-900 dark:text-white">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55 }} className="relative"
          >
            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-600 to-saffron-500 p-8 text-white shadow-card-hover sm:p-10">
              <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-saffron-300/40 blur-3xl" aria-hidden="true" />
              <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-indigo-100/80">The SAHI LMS promise</p>
              <p className="relative mt-4 font-display text-2xl font-extrabold leading-snug sm:text-3xl">
                “Better Learning · Brighter Futures · India”
              </p>
              <p className="relative mt-4 max-w-md text-sm leading-relaxed text-indigo-100/90">
                We believe technology should give teachers more time to teach and students more reasons to learn. SAHI LMS is our small, colourful contribution to that dream.
              </p>
              <div className="relative mt-8 grid grid-cols-3 gap-3">
                {[
                  { label: 'Attendance', value: '92%', tint: 'bg-emerald-400/20 text-emerald-50' },
                  { label: 'Fee collection', value: '₹38L+', tint: 'bg-saffron-300/25 text-orange-50' },
                  { label: 'Avg. GPA', value: '8.4', tint: 'bg-sky-300/20 text-sky-50' },
                ].map((s) => (
                  <div key={s.label} className={cn('rounded-xl p-2 backdrop-blur sm:rounded-2xl sm:p-4', s.tint)}>
                    <p className="font-display text-base font-extrabold sm:text-2xl">{s.value}</p>
                    <p className="mt-0.5 text-[10px] font-medium sm:text-[11px]">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="relative mt-8 flex items-center gap-3">
                <TricolourBar className="w-24" />
                <span className="text-xs font-medium text-indigo-100/80">Proudly made in India</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* -------------------------------- CTA ------------------------------- */}
      <section className="px-5 pb-20 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }}
          className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-r from-navy-900 via-brand-800 to-saffron-600 px-6 py-12 text-center text-white shadow-card-hover sm:px-12 sm:py-16"
        >
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-50" aria-hidden="true" />
          <div className="pointer-events-none absolute -left-10 -top-16 h-56 w-56 rounded-full bg-brand-400/30 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-20 -right-10 h-64 w-64 rounded-full bg-saffron-300/40 blur-3xl" aria-hidden="true" />
          <h2 className="relative font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{t('landingCtaTitle')}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-[15px] text-indigo-100/85">{t('landingCtaDesc')}</p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" variant="saffron" iconRight={ArrowRight} onClick={() => navigate('/login')}>{t('landingLogin')}</Button>
            <a href="#portals" className="focus-ring inline-flex h-12 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-6 text-[15px] font-semibold text-white backdrop-blur transition hover:bg-white/20">
              {t('landingExplore')}
            </a>
          </div>
        </motion.div>
      </section>

      {/* ------------------------------- FOOTER ----------------------------- */}
      </main>

      <footer className="border-t border-slate-200/70 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-5 py-8 sm:px-8 md:flex-row">
          <div className="flex flex-col items-center gap-2 md:items-start">
            <Logo showTagline />
            <p className="text-xs text-slate-600 dark:text-slate-400">Smart Learning for Indian Schools &amp; Colleges.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <a href="#features" className="transition hover:text-brand-600">Features</a>
            <a href="#portals" className="transition hover:text-brand-600">Portals</a>
            <a href="#why" className="transition hover:text-brand-600">Why SAHI LMS</a>
            <Link to="/login" className="transition hover:text-brand-600">Login</Link>
          </div>
          <div className="text-center text-xs text-slate-600 dark:text-slate-400 md:text-right">
            <p>© {new Date().getFullYear()} SAHI LMS. Frontend demo.</p>
            <p className="mt-0.5">Mock services · Ready for Supabase.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
