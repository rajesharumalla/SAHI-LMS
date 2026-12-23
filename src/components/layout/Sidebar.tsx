import { NavLink, Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft, ChevronRight, GraduationCap, Rocket, ShieldCheck, Sparkles, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavItem } from '../../lib/navigation';
import { cn } from '../../lib/utils';
import { Logo, TricolourBar } from '../ui/Logo';
import { useDialogFocus } from '../../hooks/useDialogFocus';

interface SidebarProps {
  items: NavItem[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  badgeCount?: number;
}

const PROMO: Record<string, { title: string; subtitle: string; cta: string; to: string; icon: typeof Rocket }> = {
  student: { title: 'Keep Learning', subtitle: 'Keep Growing', cta: 'Better skills. Brighter future.', to: '/student/courses', icon: Rocket },
  teacher: { title: 'Inspire. Teach.', subtitle: 'Transform.', cta: 'Shape the leaders of tomorrow.', to: '/teacher/classes', icon: Sparkles },
  admin: { title: 'Lead. Empower.', subtitle: 'Elevate.', cta: 'Building a smarter institution.', to: '/admin/reports', icon: ShieldCheck },
};

function SidebarContent({
  items, collapsed, onToggleCollapse, onCloseMobile, badgeCount, isMobile = false,
}: SidebarProps & { isMobile?: boolean }) {
  const { user, t } = useApp();
  const role = user?.role ?? 'student';
  const promo = PROMO[role];
  const PromoIcon = promo.icon;

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-900 via-navy-950 to-[#060b1c] text-slate-300">
      {/* Brand */}
      <div className={cn('relative flex h-[76px] shrink-0 items-center border-b border-white/[0.06] px-5', collapsed && 'justify-center px-2')}>
        <Link to={role === 'admin' ? '/admin' : role === 'teacher' ? '/teacher' : '/student'} className="focus-ring rounded-xl" aria-label="SAHI LMS home" onClick={onCloseMobile}>
          {collapsed && !isMobile ? (
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-indigo-500 to-saffron-500 text-white shadow-indigo">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </span>
          ) : (
            <Logo variant="light" showTagline />
          )}
        </Link>
        {isMobile && (
          <button
            type="button" onClick={onCloseMobile} aria-label="Close navigation menu" data-autofocus
            className="focus-ring absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        {!isMobile && (
          <button
            type="button" onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="focus-ring absolute -right-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-navy-800 shadow-md transition hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="no-scrollbar flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        {!collapsed && (
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
            {role === 'admin' ? 'Administration' : role === 'teacher' ? 'Faculty Workspace' : 'Learning Space'}
          </p>
        )}
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const showBadge = item.to.endsWith('/assignments') && Boolean(badgeCount && badgeCount > 0);
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to} end={item.end} onClick={onCloseMobile}
                  title={collapsed ? t(item.labelKey) : undefined}
                  className={({ isActive }) => cn(
                    'focus-ring group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200',
                    collapsed && 'justify-center px-0',
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-500 text-white shadow-lg shadow-indigo-950/50'
                      : 'text-slate-300/80 hover:bg-white/[0.07] hover:text-white',
                  )}
                >
                  {({ isActive }) => (
                    <>
                      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                        <Icon className={cn('h-[19px] w-[19px] transition-transform duration-200 ', isActive ? 'text-white' : 'text-slate-400 group-hover:text-white')} aria-hidden="true" />
                        {showBadge && collapsed && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                            {badgeCount}
                          </span>
                        )}
                      </span>
                      {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                      {!collapsed && showBadge && (
                        <span className="ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                          {badgeCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Promo card + footer */}
      <div className="shrink-0 px-3 pb-3">
        {collapsed && !isMobile ? (
          <Link
            to={promo.to} title={t('explore')}
            className="focus-ring mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-indigo-500 to-saffron-500 text-white shadow-indigo transition "
          >
            <PromoIcon className="h-5 w-5" aria-hidden="true" />
          </Link>
        ) : (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-indigo-600 to-saffron-500 p-4 text-white shadow-lg shadow-indigo-950/40">
            <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10 blur-xl" aria-hidden="true" />
            <span className="pointer-events-none absolute -bottom-10 -left-6 h-24 w-24 rounded-full bg-saffron-300/20 blur-xl" aria-hidden="true" />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <PromoIcon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <p className="relative mt-3 text-[15px] font-bold leading-tight">{promo.title}<br />{promo.subtitle}</p>
            <p className="relative mt-1 text-[11px] leading-relaxed text-white/80">{promo.cta}</p>
            <Link
              to={promo.to} onClick={onCloseMobile}
              className="focus-ring relative mt-3 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-bold backdrop-blur transition hover:bg-white/25"
            >
              {t('explore')} <ChevronRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        )}
        {(!collapsed || isMobile) && (
          <div className="mt-3 flex flex-col items-center gap-1.5 border-t border-white/[0.06] pt-3 text-center">
            <p className="text-xs font-bold tracking-wide text-white">SAHI LMS</p>
            <p className="text-[10px] leading-tight text-slate-400">Smart Learning for Indian Schools &amp; Colleges</p>
            <TricolourBar className="h-0.5 w-14" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Collapsible desktop sidebar + slide-over mobile drawer. */
export function Sidebar(props: SidebarProps) {
  const { collapsed, mobileOpen, onCloseMobile } = props;
  const panel = useRef<HTMLElement>(null);
  useDialogFocus(mobileOpen, panel, onCloseMobile);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) onCloseMobile(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      <aside
        aria-label="Portal sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-white/[0.06] shadow-2xl shadow-navy-950/20 transition-[width] duration-300 ease-out lg:block',
          collapsed ? 'w-[84px]' : 'w-[264px]',
        )}
      >
        <SidebarContent {...props} />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-[60] bg-navy-950/60 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={onCloseMobile} aria-hidden="true"
            />
            <motion.aside
              ref={panel}
              id="mobile-navigation"
              tabIndex={-1}
              className="fixed inset-y-0 left-0 z-[70] w-[280px] shadow-2xl lg:hidden"
              initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              role="dialog" aria-modal="true" aria-label="Navigation menu"
            >
              <SidebarContent {...props} collapsed={false} isMobile />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
