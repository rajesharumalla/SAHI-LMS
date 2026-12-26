import { BackgroundMotionButton } from '../ui/BackgroundMotionButton';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell, BookOpen, CheckCheck, ChevronDown, ClipboardList, Languages, Loader2, LogOut, Menu, Moon, Search,
  Sun, UserCog, UserRoundCheck, Users, X, type LucideIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useDataVersion } from '../../hooks/useDataVersion';
import { listNotices, getReadNoticeIds, markAllNoticesRead, markNoticeRead } from '../../services/noticeService';
import { getStudentCourses, listCourses } from '../../services/courseService';
import { listAssignments } from '../../services/assignmentService';
import { listStudents } from '../../services/studentService';
import { listTeachers } from '../../services/teacherService';
import type { Notice } from '../../types';
import { cn, formatDate, timeAgo } from '../../lib/utils';
import { NOTICE_CATEGORY_META } from '../../lib/noticeMeta';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { tr } from '../../lib/tr';
import { popover } from '../../lib/motion';
import { LogoMark } from '../ui/Logo';
import { homeForRole } from '../../lib/navigation';

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  to: string;
  group: string;
  icon: LucideIcon;
  tone: string;
}

export function Topbar({ onMenuClick, mobileOpen }: { onMenuClick: () => void; mobileOpen: boolean }) {
  const { user, logout, theme, toggleTheme, language, toggleLanguage, t, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  /* ----------------------------- Global search ---------------------------- */
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // "/" or Ctrl/⌘+K jumps to search from anywhere outside a form field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName));
      const shortcut = (event.key === '/' && !typing) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k');
      if (!shortcut || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const dataVersion = useDataVersion();
  useEffect(() => {
    const q = query.trim();
    if (!user || q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const needle = q.toLowerCase();
        let items: SearchResult[] = [];
        if (user.role === 'student') {
          const [courses, assignments] = await Promise.all([
            getStudentCourses(user.linkedId),
            listAssignments({ studentId: user.linkedId }),
          ]);
          items = [
            ...courses.filter((c) => [c.title, c.code, c.teacherName].some((value) => value.toLowerCase().includes(needle))).slice(0, 4).map((c): SearchResult => ({
              id: c.id, title: c.title, subtitle: `${c.code} · ${c.teacherName}`, to: `/student/courses/${c.id}`,
              group: 'Courses', icon: BookOpen, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
            })),
            ...assignments.filter((a) => a.title.toLowerCase().includes(needle) || a.courseTitle.toLowerCase().includes(needle)).slice(0, 4).map((a): SearchResult => ({
              id: a.id, title: a.title, subtitle: `${a.courseTitle} · ${a.status}`, to: `/student/assignments/${a.id}`,
              group: 'Assignments', icon: ClipboardList, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
            })),
          ];
        } else if (user.role === 'admin') {
          const [students, teachers, courses] = await Promise.all([
            listStudents({ search: q, page: 1, pageSize: 4 }),
            listTeachers({ search: q, page: 1, pageSize: 4 }),
            listCourses({ search: q }),
          ]);
          items = [
            ...students.data.map((s): SearchResult => ({
              id: s.id, title: s.name, subtitle: `${s.rollNo} · ${s.classSection}`, to: `/admin/students/${s.id}`,
              group: 'Students', icon: Users, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
            })),
            ...teachers.data.map((tc): SearchResult => ({
              id: tc.id, title: tc.name, subtitle: `${tc.department} · ${tc.employeeId}`, to: `/admin/teachers/${tc.id}`,
              group: 'Teachers', icon: UserRoundCheck, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
            })),
            ...courses.slice(0, 4).map((c): SearchResult => ({
              id: c.id, title: c.title, subtitle: `${c.code} · ${c.className}`, to: `/admin/courses?search=${encodeURIComponent(c.code)}`,
              group: 'Courses', icon: BookOpen, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
            })),
          ];
        } else {
          const [courses, assignments] = await Promise.all([
            listCourses({ search: q, teacherId: user.linkedId }),
            listAssignments({ teacherId: user.linkedId }),
          ]);
          items = [
            ...courses.slice(0, 4).map((c): SearchResult => ({
              id: c.id, title: c.title, subtitle: `${c.code} · ${c.className}`, to: `/teacher/classes?search=${encodeURIComponent(c.code)}`,
              group: 'Courses', icon: BookOpen, tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
            })),
            ...assignments.filter((a) => a.title.toLowerCase().includes(needle) || (a.studentName ?? '').toLowerCase().includes(needle)).slice(0, 5).map((a): SearchResult => ({
              id: a.id, title: a.title, subtitle: `${a.studentName ?? 'Student'} · ${a.status}`, to: `/teacher/assignments?search=${encodeURIComponent(a.title)}`,
              group: 'Submissions', icon: ClipboardList, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
            })),
          ];
        }
        if (!cancelled) {
          setResults(items.slice(0, 8));
        }
      } catch {
        if (!cancelled) setSearchError(true);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query, user, dataVersion]);

  /* ------------------------------ Notifications --------------------------- */
  const [notices, setNotices] = useState<Notice[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [activeNotice, setActiveNotice] = useState<Notice | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const audience = user?.role === 'student' ? 'students' : user?.role === 'teacher' ? 'teachers' : undefined;

  const refreshNotices = useCallback(async () => {
    if (!user) return;
    try {
      const [all, ids] = await Promise.all([listNotices(audience), getReadNoticeIds(user.id)]);
      setNotices(all);
      setReadIds(ids);
    } catch {
      // Notification failures are non-blocking.
    }
  }, [user, audience]);

  useEffect(() => { refreshNotices(); }, [refreshNotices, location.pathname, dataVersion]);

  const unread = useMemo(() => notices.filter((n) => !readIds.includes(n.id)).length, [notices, readIds]);

  const handleNoticeClick = async (notice: Notice) => {
    if (!user) return;
    try {
      const ids = await markNoticeRead(user.id, notice.id);
      setReadIds(ids);
    } catch { /* non-blocking */ }
    setNotifOpen(false);
    notifRef.current?.querySelector('button')?.focus();
    setActiveNotice(notice);
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    try {
      const all = await listNotices(audience);
      const ids = await markAllNoticesRead(user.id, all.map((n) => n.id));
      setReadIds(ids);
      toast(tr('All caught up'), { description: tr('All notices are marked as read.'), variant: 'success' });
    } catch (err) {
      toast(tr('Could not mark notices as read'), { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  };

  /* -------------------------------- User menu ----------------------------- */
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(target)) setUserOpen(false);
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      for (const ref of [searchRef, notifRef, userRef]) {
        if (ref.current?.contains(document.activeElement)) {
          ref.current.querySelector<HTMLElement>('input, button')?.focus();
        }
      }
      setSearchOpen(false);
      setNotifOpen(false);
      setUserOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  if (!user) return null;

  const selectResult = (result: SearchResult) => {
    navigate(result.to);
    setQuery('');
    setResults([]);
    setSearchOpen(false);
  };

  const handleLogout = () => {
    setUserOpen(false);
    logout();
    navigate(`/login?role=${user.role}`, { replace: true });
    toast(tr('Signed out'), { description: tr('You have been logged out securely.'), variant: 'info' });
  };

  const profilePath = `/${user.role}/profile`;
  const searchExpanded = searchOpen && query.trim().length >= 2;

  return (
    <header className="frost-bar top-0 z-30 border-b">
      <div className="flex h-[68px] items-center gap-1 px-2 sm:gap-3 sm:px-5 lg:px-7">
        <button
          type="button" onClick={onMenuClick} aria-label={tr('Open navigation menu')} aria-expanded={mobileOpen} aria-controls={mobileOpen ? 'mobile-navigation' : undefined}
          className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <Link to={homeForRole(user?.role ?? 'student')} className="focus-ring mr-1 shrink-0 rounded-lg max-[359px]:hidden lg:hidden">
          <LogoMark className="h-8 w-8" /><span className="sr-only">{tr('SAHI LMS home')}</span>
        </Link>

        {/* Search */}
        <div ref={searchRef} role="search" aria-label={tr('Portal search')} className="relative min-w-0 flex-1 sm:max-w-xl">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-300 max-[359px]:hidden sm:left-3.5" aria-hidden="true" />
          <input
            ref={inputRef} type="search" value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setResults([]);
              setActiveIndex(0);
              setSearchError(false);
              setSearching(e.target.value.trim().length >= 2);
              setSearchOpen(true);
            }}
            onFocus={() => { if (query.trim().length >= 2) setSearchOpen(true); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchExpanded && !searching && results.length > 0) { e.preventDefault(); selectResult(results[activeIndex] ?? results[0]); }
              if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && searchExpanded && results.length > 0) {
                e.preventDefault();
                setActiveIndex((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
              }
            }}
            placeholder={t('search')} aria-label={t('searchPlaceholder')} aria-keyshortcuts="/ Control+K Meta+K"
            aria-describedby={searchExpanded && results[activeIndex] ? 'global-search-active' : undefined}
            aria-controls={searchExpanded ? 'global-search-results' : undefined}
            className={cn('h-11 w-full rounded-2xl border border-transparent bg-slate-100/80 pl-8 max-[359px]:pl-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-600 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-brand-500/60 dark:focus:bg-slate-900 sm:pl-10 sm:pr-9 [&::-webkit-search-cancel-button]:appearance-none', query ? 'pr-9' : 'pr-2')}
          />
          {searching ? (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-500" aria-hidden="true" />
          ) : query ? (
            <button
              type="button" onClick={() => { setQuery(''); setResults([]); setSearchOpen(false); }} aria-label={tr('Clear search')}
              className="focus-ring absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-xs font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 md:block" aria-hidden="true">/</kbd>
          )}
          {searchExpanded && results[activeIndex] && <span id="global-search-active" className="sr-only">{tr('Press Enter to open {0}', results[activeIndex].title)}</span>}

          <AnimatePresence>
            {searchExpanded && (
              <motion.div
                id="global-search-results" role="region" aria-label={tr('Search results')}
                {...popover}
                className="sheet origin-top-left rounded-2xl border absolute left-0 top-[calc(100%+8px)] z-50 max-h-[min(420px,70dvh)] w-[min(22rem,calc(100vw-4.5rem))] overflow-y-auto p-2 shadow-card-hover sm:w-full sm:min-w-[300px]"
              >
                {searching && results.length === 0 ? (
                  <div role="status" className="flex items-center gap-2 px-3 py-5 text-sm text-slate-600 dark:text-slate-300"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{' '}{tr('Searching…')}</div>
                ) : searchError ? (
                  <p role="status" className="px-3 py-5 text-sm text-slate-600 dark:text-slate-300">{tr('Search is temporarily unavailable. Try entering your search again.')}</p>
                ) : results.length === 0 ? (
                  <div role="status" className="px-3 py-5 text-center text-sm text-slate-600 dark:text-slate-300">{tr('No matches for “')}<span className="font-medium text-slate-700 dark:text-slate-200">{query.trim()}</span>{tr('”. Try a course, assignment, or name.')}</div>
                ) : (
                  results.map((result, index) => {
                    const Icon = result.icon;
                    return (
                      <button
                        key={`${result.group}-${result.id}`} type="button"
                        onClick={() => selectResult(result)} onMouseEnter={() => setActiveIndex(index)}
                        className={cn('focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition', index === activeIndex && 'bg-brand-50 dark:bg-slate-800')}
                      >
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', result.tone)}>
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">{result.title}</span>
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-300">{result.subtitle}</span>
                        </span>
                        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-300">{result.group}</span>
                      </button>
                    );
                  })
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          {/* Language */}
          <button
            type="button" onClick={toggleLanguage}
            aria-label={language === 'en' ? tr('EN, switch language to Hindi') : tr('हिं, switch language to English')}
            title={language === 'en' ? 'हिंदी में बदलें' : tr('Switch to English')}
            className="focus-ring hidden h-10 w-10 items-center justify-center gap-1.5 rounded-xl text-xs min-[380px]:inline-flex font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 sm:w-auto sm:px-3"
          >
            <Languages className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">{language === 'en' ? tr('EN') : 'हिं'}</span>
          </button>

          {/* Theme */}
          <button
            type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? tr('Switch to light mode') : tr('Switch to dark mode')}
            title={theme === 'dark' ? tr('Light mode') : tr('Dark mode')}
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
          <BackgroundMotionButton className="hidden sm:inline-flex text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 xl:px-3" />

          {/* Notifications */}
          <div ref={notifRef} className="sm:relative">
            <button
              type="button" onClick={() => { if (!notifOpen) void refreshNotices(); setNotifOpen((v) => !v); setUserOpen(false); }}
              aria-label={tr('Notifications{0}', unread > 0 ? tr(', {0} unread', unread) : '')} aria-expanded={notifOpen} aria-controls={notifOpen ? 'notification-panel' : undefined}
              className="focus-ring relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              {unread > 0 && (
                <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-xs font-semibold leading-none text-white ring-2 ring-white dark:ring-slate-900">
                  {unread}
                </span>
              )}
            </button>
            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  id="notification-panel" role="region" aria-label={tr('Notifications')}
                  {...popover}
                  className="sheet origin-top-right rounded-2xl border absolute left-3 right-3 top-full z-50 overflow-hidden shadow-card-hover sm:left-auto sm:right-0 sm:top-[calc(100%+10px)] sm:w-[340px]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink">{tr('Notifications')}</h3>
                      {unread > 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">{tr('{0} new', unread)}</span>}
                    </div>
                    {unread > 0 && (
                      <button type="button" onClick={handleMarkAllRead} className="focus-ring inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Mark all read')}</button>
                    )}
                  </div>
                  <div className="max-h-[min(340px,60dvh)] overflow-y-auto">
                    {notices.length === 0 ? (
                      <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-300">{tr('You’re all caught up. No notices yet.')}</p>
                    ) : notices.map((notice) => {
                      const meta = NOTICE_CATEGORY_META[notice.category];
                      const Icon = meta.icon;
                      const isUnread = !readIds.includes(notice.id);
                      return (
                        <button
                          key={notice.id} type="button" onClick={() => handleNoticeClick(notice)}
                          className={cn('focus-ring flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50 dark:border-slate-800/70 dark:hover:bg-slate-800/50', isUnread && 'bg-brand-50/40 dark:bg-brand-500/[0.06]')}
                        >
                          <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.tile)}>
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start gap-2">
                              <span className="line-clamp-2 flex-1 text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">{notice.title}</span>
                              {isUnread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-label={tr('Unread')} />}
                            </span>
                            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-300">{tr(meta.label)} · {timeAgo(notice.date)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {user.role !== 'teacher' && <button
                    type="button"
                    onClick={() => { setNotifOpen(false); navigate(`/${user.role}/notices`); }}
                    className="focus-ring block w-full border-t border-slate-100 px-4 py-2 text-center text-sm font-medium text-brand-600 transition hover:bg-brand-50 dark:border-slate-800 dark:text-brand-300 dark:hover:bg-brand-500/10"
                  >{tr('View all notices')}</button>}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User menu */}
          <div ref={userRef} className="relative ml-0.5 pl-1.5 sm:ml-1 sm:border-l sm:border-slate-200 sm:pl-3 dark:sm:border-slate-800">
            <button
              type="button" onClick={() => { setUserOpen((v) => !v); setNotifOpen(false); }}
              aria-expanded={userOpen} aria-controls={userOpen ? 'account-panel' : undefined}
              className="focus-ring flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="sr-only">{tr('Account menu,')}{' '}</span>
              <Avatar name={user.name} color={user.avatarColor} size="sm" />
              <span className="hidden min-w-0 text-left md:block">
                <span className="block max-w-[220px] truncate text-sm font-semibold leading-tight text-ink">{user.name}</span>
                <span className="block max-w-[220px] truncate text-xs leading-tight text-slate-500 dark:text-slate-300">{user.role === 'admin' ? tr('Administrator') : user.role === 'teacher' ? tr('Faculty') : user.subtitle.split(' · ').slice(0, 2).join(' · ')}</span>
              </span>
              <ChevronDown className={cn('hidden h-4 w-4 text-slate-500 dark:text-slate-400 transition-transform md:block', userOpen && 'rotate-180')} aria-hidden="true" />
            </button>
            <AnimatePresence>
              {userOpen && (
                <motion.div
                  id="account-panel" role="group" aria-label={tr('Account actions')}
                  {...popover}
                  className="sheet origin-top-right rounded-2xl border absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden p-2 shadow-card-hover"
                >
                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                    <Avatar name={user.name} color={user.avatarColor} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-300">{user.email}</p>
                    </div>
                  </div>
                  <div className="mt-1.5 space-y-0.5">
                    {user.role !== 'admin' && <button type="button" onClick={() => { setUserOpen(false); navigate(profilePath); }} className="focus-ring flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                      <UserCog className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" /> {t('profile')} &amp; {t('settings')}
                    </button>}
                    <button type="button" onClick={handleLogout} className="focus-ring flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
                      <LogOut className="h-4 w-4" aria-hidden="true" /> {t('logout')}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <Modal open={activeNotice !== null} onClose={() => setActiveNotice(null)} title={activeNotice?.title ?? tr('Notice')} description={activeNotice ? `${activeNotice.author} · ${formatDate(activeNotice.date)}` : undefined}>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 dark:text-slate-300">{activeNotice?.content}</p>
      </Modal>
    </header>
  );
}
