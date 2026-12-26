import { useLocation, useNavigationType, useOutlet } from 'react-router-dom';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useDataVersion } from '../../hooks/useDataVersion';
import { navForRole } from '../../lib/navigation';
import { getAssignmentStats, listAssignments } from '../../services/assignmentService';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { PageStage } from './PageStage';
import { PageSwitch } from './PageSwitch';
import { PageSkeleton } from '../ui/PageSkeleton';
import { tr } from '../../lib/tr';
import { TIME, animateEl } from '../../lib/motion';
import { TAGLINE } from '../../lib/logoArt';

const COLLAPSE_KEY = 'sahilms_sidebar_collapsed';

/** The history entry the browser tab was opened or reloaded on. */
const loadedEntry: string = (window.history.state as { key?: string } | null)?.key ?? 'default';

/** Responsive portal chrome: sidebar + topbar + animated page outlet. */
export function AppShell() {
  const { user, t } = useApp();
  const location = useLocation();
  const outlet = useOutlet();
  const back = useNavigationType() === 'POP';
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badgeCount, setBadgeCount] = useState(0);
  const items = useMemo(() => navForRole(user?.role ?? 'student'), [user?.role]);

  const firstEntry = useRef(location.key);

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  // PageStage restores scrolling itself, once the old page has gone. A reload still uses the browser's own.
  useEffect(() => {
    const own = () => { window.history.scrollRestoration = 'manual'; };
    const release = () => { window.history.scrollRestoration = 'auto'; };
    own();
    window.addEventListener('pagehide', release);
    window.addEventListener('pageshow', own);
    return () => { release(); window.removeEventListener('pagehide', release); window.removeEventListener('pageshow', own); };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);

  const dataVersion = useDataVersion();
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

  // Arriving from the sign-in page, the whole portal fades in. A reload does not.
  const shell = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (firstEntry.current !== loadedEntry && shell.current) animateEl(shell.current, [{ opacity: 0 }, { opacity: 1 }], TIME.panel);
  }, []);

  if (!user) return null;

  return (
    <div ref={shell} className="min-h-screen">
      <a href="#main-content" className="sr-only z-[200] rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{tr('Skip to main content')}</a>

      <Sidebar
        items={items} collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} badgeCount={badgeCount}
      />

      <div className={collapsed ? 'flex min-h-screen flex-col transition-[padding] duration-300 lg:pl-[84px]' : 'flex min-h-screen flex-col transition-[padding] duration-300 lg:pl-[264px]'}>
        <Topbar onMenuClick={() => setMobileOpen(true)} mobileOpen={mobileOpen} />

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-4 pb-12 pt-5 outline-none sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1480px]">
            <PageSwitch path={location.pathname} items={items}>
              <PageStage entry={location.key} back={back} loaded={location.key === loadedEntry}>
                <Suspense fallback={<PageSkeleton />}>{outlet}</Suspense>
              </PageStage>
            </PageSwitch>
          </div>
        </main>
        <footer className="border-t border-slate-200/60 px-4 py-4 text-center text-xs text-slate-600 dark:border-slate-800/60 sm:px-6 lg:px-8 dark:text-slate-300">{tr('© {0} SAHI LMS · {1} · Frontend demo with mock services', new Date().getFullYear(), TAGLINE)}</footer>
      </div>
    </div>
  );
}
