import { BackgroundMotionButton } from '../ui/BackgroundMotionButton';
import { NavLink, Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft, ChevronRight, GraduationCap, Languages, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavItem } from '../../lib/navigation';
import { cn } from '../../lib/utils';
import { Logo, TricolourBar } from '../ui/Logo';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { tr, useLanguage } from '../../lib/tr';

interface SidebarProps {
  items: NavItem[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  badgeCount?: number;
}

function SidebarContent({
  items, collapsed, onToggleCollapse, onCloseMobile, badgeCount, isMobile = false,
}: SidebarProps & { isMobile?: boolean }) {
  const { user, t, language, toggleLanguage } = useApp();
  const role = user?.role ?? 'student';

  return (
    <div className={cn('flex h-full flex-col text-slate-600 dark:text-slate-300', isMobile ? 'sheet' : 'frost-side')}>
      {/* Brand */}
      <div className={cn('relative flex h-[76px] shrink-0 items-center border-b border-slate-100 dark:border-slate-800 px-5', collapsed && 'justify-center px-2')}>
        <Link to={role === 'admin' ? '/admin' : role === 'teacher' ? '/teacher' : '/student'} className="focus-ring rounded-xl" onClick={onCloseMobile}>
          {collapsed && !isMobile ? (
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500 text-white">
              <GraduationCap className="h-6 w-6" aria-hidden="true" /><span className="sr-only">{tr('SAHI LMS home')}</span>
            </span>
          ) : (
            <><Logo showTagline /><span className="sr-only">{' '}{tr('home')}</span></>
          )}
        </Link>
        {isMobile && (
          <button
            type="button" onClick={onCloseMobile} aria-label={tr('Close navigation menu')} data-autofocus
            className="focus-ring absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 transition hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        {!isMobile && (
          <button
            type="button" onClick={onToggleCollapse}
            aria-label={collapsed ? tr('Expand sidebar') : tr('Collapse sidebar')}
            title={collapsed ? tr('Expand sidebar') : tr('Collapse sidebar')}
            className="focus-ring absolute -right-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-navy-800 transition hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label={tr('Primary navigation')} className="no-scrollbar flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        {!collapsed && (
          <p className="mb-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-300">
            {role === 'admin' ? tr('Administration') : role === 'teacher' ? tr('Teaching') : tr('Learning')}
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
                    'focus-ring group relative flex items-center gap-3 rounded-xl h-10 px-3 text-sm font-medium transition-colors',
                    collapsed && 'justify-center px-0',
                    isActive
                      ? 'text-brand-800 dark:text-brand-50'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                  )}
                >
                  {({ isActive }) => (
                    <>
                      {/* One shared pill slides between items so the move is easy to follow. */}
                      {isActive && (
                        <motion.span
                          layoutId={isMobile ? 'nav-pill-mobile' : 'nav-pill'} aria-hidden="true"
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-0 rounded-xl bg-brand-100 dark:bg-brand-500/30"
                        />
                      )}
                      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                        <Icon className={cn('h-[18px] w-[18px] transition-transform duration-200 ', isActive ? 'text-brand-600 dark:text-brand-100' : 'text-slate-500 dark:text-slate-400 group-hover:text-brand-600 dark:group-hover:text-brand-200')} aria-hidden="true" />
                        {showBadge && collapsed && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-xs font-semibold text-white">
                            {badgeCount}
                          </span>
                        )}
                      </span>
                      {!collapsed && <span className="relative truncate">{t(item.labelKey)}</span>}
                      {!collapsed && showBadge && (
                        <span className="relative ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-100 px-1.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/30 dark:text-rose-100">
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

      <div className="shrink-0 px-3 pb-3">
        {isMobile && (
          <button type="button" onClick={toggleLanguage} className="focus-ring mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/70 px-3 text-xs font-medium text-slate-700 transition hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 min-[380px]:hidden">
            <Languages className="h-[18px] w-[18px]" aria-hidden="true" /> {language === 'en' ? 'हिंदी में बदलें' : 'Switch to English'}
          </button>
        )}
        {isMobile && <BackgroundMotionButton row className="mt-3 w-full border border-slate-200 bg-white/70 px-3 text-slate-700 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:hidden" />}
        {(!collapsed || isMobile) && (
          <div className="mt-3 flex flex-col items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-white">SAHI LMS</p>
            <p className="text-xs leading-tight text-slate-500 dark:text-slate-300">{tr('For Indian schools and colleges')}</p>
            <TricolourBar className="h-0.5 w-14" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Collapsible desktop sidebar + slide-over mobile drawer. */
export function Sidebar(props: SidebarProps) {
  useLanguage();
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
        aria-label={tr('Portal sidebar')}
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-[color:var(--hairline)] transition-[width] duration-300 ease-out lg:block',
          collapsed ? 'w-[84px]' : 'w-[264px]',
        )}
      >
        <SidebarContent {...props} />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-[60] bg-slate-950/40 lg:hidden"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={onCloseMobile} aria-hidden="true"
            />
            <motion.aside
              ref={panel}
              id="mobile-navigation"
              tabIndex={-1}
              className="fixed inset-y-0 left-0 z-[70] w-[280px] shadow-card-hover lg:hidden"
              initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              role="dialog" aria-modal="true" aria-label={tr('Navigation menu')}
            >
              <SidebarContent {...props} collapsed={false} isMobile />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
