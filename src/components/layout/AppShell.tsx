import { AnimatePresence, motion } from 'framer-motion';
import { useOutlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { navForRole } from '../../lib/navigation';
import { getAssignmentStats, listAssignments } from '../../services/assignmentService';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { PageSkeleton } from '../ui/PageSkeleton';

const COLLAPSE_KEY = 'sahilms_sidebar_collapsed';

/** Responsive portal chrome: sidebar + topbar + animated page outlet. */
export function AppShell() {
  const { user, t } = useApp();
  const location = useLocation();
  const outlet = useOutlet();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badgeCount, setBadgeCount] = useState(0);
  const items = useMemo(() => navForRole(user?.role ?? 'student'), [user?.role]);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);

  // Sidebar badge: pending assignments for students, ungraded submissions for teachers.
  useEffect(() => {
    let active = true;
    if (!user) return;
    if (user.role === 'student') {
      getAssignmentStats(user.linkedId).then((s) => { if (active) setBadgeCount(s.pending); }).catch(() => undefined);
    } else if (user.role === 'teacher') {
      listAssignments({ teacherId: user.linkedId, status: 'submitted' }).then((rows) => { if (active) setBadgeCount(rows.length); }).catch(() => undefined);
    } else {
      setBadgeCount(0);
    }
    return () => { active = false; };
  }, [user, location.pathname]);

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <a href="#main-content" className="sr-only z-[200] rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>

      <Sidebar
        items={items} collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} badgeCount={badgeCount}
      />

      <div className={collapsed ? 'flex min-h-screen flex-col transition-[padding] duration-300 lg:pl-[84px]' : 'flex min-h-screen flex-col transition-[padding] duration-300 lg:pl-[264px]'}>
        <Topbar onMenuClick={() => setMobileOpen(true)} mobileOpen={mobileOpen} />

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 pb-12 pt-5 outline-none sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1480px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <Suspense fallback={<PageSkeleton />}>{outlet}</Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
        <footer className="border-t border-slate-200/60 px-4 py-4 text-center text-[11px] text-slate-600 dark:border-slate-800/60 sm:px-6 lg:px-8 dark:text-slate-400">
          © {new Date().getFullYear()} SAHI LMS · {t('learnBuildGrow')} · Frontend demo with mock services
        </footer>
      </div>
    </div>
  );
}
