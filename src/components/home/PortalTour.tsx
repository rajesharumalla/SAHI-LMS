import { useState } from 'react';
import { ArrowRight, BookOpen, Check, GraduationCap, LayoutDashboard } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { homeForRole } from '../../lib/navigation';
import { tr } from '../../lib/tr';
import type { Role } from '../../types';
import { Button } from '../ui/Button';
import { Tabs } from '../ui/Tabs';

/** Who the product is for: one tab per role, each with a picture of that portal taken from the demo. */
export function PortalTour() {
  const { user, theme, language } = useApp();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>('admin');

  const portals: Array<{ role: Role; title: string; tab: string; icon: typeof BookOpen; tile: string; points: string[]; alt: string }> = [
    {
      role: 'admin', title: tr('Admin portal'), tab: 'Admin', icon: LayoutDashboard, tile: 'var(--tile-cap)', alt: tr('Admin dashboard with student, attendance and fee figures'),
      points: [tr('Manage students, teachers, courses and exams'), tr('Track fee collection, dues and expenses'), tr('Run notices, library, transport and hostel')],
    },
    {
      role: 'teacher', title: tr('Teacher portal'), tab: 'Teacher', icon: BookOpen, tile: 'var(--tile-middle)', alt: tr('Teacher dashboard with the day’s classes and work to grade'),
      points: [tr('Check the day’s schedule and class lists'), tr('Grade submissions and leave feedback'), tr('View your timetable and request leave')],
    },
    {
      role: 'student', title: tr('Student portal'), tab: 'Student', icon: GraduationCap, tile: 'var(--tile-base)', alt: tr('Student dashboard with the next lesson, attendance and due work'),
      points: [tr('See today’s classes and assignment deadlines'), tr('Work through lessons and check what you remember'), tr('Follow attendance, fees, exams and library loans')],
    },
  ];
  const current = portals.find((p) => p.role === role) ?? portals[0];
  const picture = `/home/${role}-${theme === 'dark' ? 'dark' : 'light'}-${language}`;
  const Icon = current.icon;

  return (
    <div>
      <Tabs variant="pill" ariaLabel={tr('Portals')} active={role} onChange={(id) => setRole(id as Role)} className="w-fit" tabs={portals.map((p) => ({ id: p.role, label: p.tab, icon: p.icon }))} />
      <div className="card mt-5 overflow-hidden">
        <div id={`panel-${role}`} role="tabpanel" aria-labelledby={`tab-${role}`} className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
          <div className="flex flex-col items-start justify-center p-6 sm:p-10">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: current.tile }}><Icon className="h-6 w-6" aria-hidden="true" /></span>
            <h3 className="mt-5 text-2xl font-bold tracking-tight text-ink">{current.title}</h3>
            <ul className="mt-5 space-y-3.5">
              {current.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />{point}
                </li>
              ))}
            </ul>
            <Button size="lg" variant="outline" className="mt-8" iconRight={ArrowRight} onClick={() => navigate(user?.role === role ? homeForRole(user.role) : `/login?role=${role}`)}>
              {user?.role === role ? tr('Open my portal') : tr('Explore the {0} portal', tr(role))}
            </Button>
          </div>
          <div className="tour-frame overflow-hidden px-5 pt-6 sm:px-0 sm:pl-10 sm:pt-10">
            <picture>
              <source media="(max-width: 639px)" srcSet={`${picture}-phone.webp`} width={780} height={960} />
              <img
                key={picture} src={`${picture}.webp`} alt={current.alt} width={1536} height={1056} loading="lazy" decoding="async"
                className="block h-auto w-full rounded-t-xl border border-b-0 border-[color:var(--hairline)] bg-white dark:bg-slate-950 sm:h-full sm:rounded-tr-none sm:border-r-0 sm:object-cover sm:object-left-top"
              />
            </picture>
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{tr('Pictures from the demo. Every name and figure in them is fictional.')}</p>
    </div>
  );
}
