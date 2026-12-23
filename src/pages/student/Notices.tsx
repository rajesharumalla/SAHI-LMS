import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell, BellRing, CalendarDays, CheckCheck, ChevronRight, Filter, MapPin, Megaphone, Pin,
  Search, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  getReadNoticeIds, listEvents, listNotices, markAllNoticesRead, markNoticeRead,
} from '../../services/noticeService';
import type { Notice, NoticeCategory, SchoolEvent } from '../../types';
import { EVENT_TYPE_META, NOTICE_CATEGORY_META, AUDIENCE_LABEL } from '../../lib/noticeMeta';
import { cn, formatDate, parseISODate, timeAgo, toISODate } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';

type CategoryFilter = 'all' | NoticeCategory;

const CATEGORIES: CategoryFilter[] = ['all', 'exam', 'event', 'holiday', 'general', 'fee'];

/** Student → Notices: searchable, filterable announcements with read tracking and an events sidebar. */
export default function StudentNotices() {
  useDocumentTitle('Notices');
  const { user, toast, t } = useApp();
  const userId = user?.id ?? 's1';

  const { data, loading, error, refetch, setData } = useApi(async () => {
    const [notices, readIds, events] = await Promise.all([
      listNotices('students'),
      getReadNoticeIds(userId),
      listEvents(),
    ]);
    return { notices, readIds, events };
  }, [userId]);

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const notices = data?.notices ?? [];
  const readIds = data?.readIds ?? [];
  const events = data?.events ?? [];

  const unreadIds = useMemo(() => notices.filter((n) => !readIds.includes(n.id)).map((n) => n.id), [notices, readIds]);
  const activeNotice = useMemo(() => notices.find((n) => n.id === activeId) ?? null, [notices, activeId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      const matchesCategory = category === 'all' || n.category === category;
      const matchesUnread = !unreadOnly || !readIds.includes(n.id);
      const matchesSearch = !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      return matchesCategory && matchesUnread && matchesSearch;
    });
  }, [notices, category, unreadOnly, search, readIds]);

  const upcomingEvents = useMemo(() => {
    const todayISO = toISODate(new Date());
    return [...events]
      .filter((e) => (e.endDate ?? e.date) >= todayISO)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5);
  }, [events]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: notices.length };
    notices.forEach((n) => { counts[n.category] = (counts[n.category] ?? 0) + 1; });
    return counts;
  }, [notices]);

  const openNotice = async (notice: Notice) => {
    setActiveId(notice.id);
    if (readIds.includes(notice.id)) return;
    try {
      const next = await markNoticeRead(userId, notice.id);
      setData((prev) => (prev ? { ...prev, readIds: next } : prev));
    } catch {
      /* non-blocking */
    }
  };

  const handleMarkAll = async () => {
    if (unreadIds.length === 0) return;
    setMarkingAll(true);
    try {
      const next = await markAllNoticesRead(userId, unreadIds);
      setData((prev) => (prev ? { ...prev, readIds: next } : prev));
      toast('All caught up!', { description: `${unreadIds.length} notice${unreadIds.length === 1 ? '' : 's'} marked as read.`, variant: 'success' });
    } catch (err) {
      toast('Could not update notices', { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setMarkingAll(false);
    }
  };

  const hasFilters = category !== 'all' || unreadOnly || search.trim().length > 0;
  const clearFilters = () => { setCategory('all'); setUnreadOnly(false); setSearch(''); };

  // Mark as read once the modal closes if it's still open on unmount — not needed, read is marked on open.
  useEffect(() => {
    if (!activeId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setActiveId(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [activeId]);

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data) {
    return (
      <Card className="p-6">
        <ErrorState title="Couldn’t load notices" message={error ?? 'Please try again in a moment.'} onRetry={refetch} />
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Notices & Announcements"
        description="Stay updated with exam schedules, events, holidays and important circulars from your school."
        actions={
          <Button variant="outline" icon={CheckCheck} loading={markingAll} disabled={unreadIds.length === 0} onClick={handleMarkAll}>
            {unreadIds.length === 0 ? 'All caught up' : `Mark all read (${unreadIds.length})`}
          </Button>
        }
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-4">
          <span className="icon-tile bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Megaphone className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Total notices</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{notices.length}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <span className="relative icon-tile bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <BellRing className="h-5 w-5" aria-hidden="true" />
            {unreadIds.length > 0 && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" aria-hidden="true" />}
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Unread</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{unreadIds.length}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <span className="icon-tile bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><CalendarDays className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Upcoming events</p>
            <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{upcomingEvents.length}</p>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Notices list */}
        <div className="min-w-0">
          {/* Toolbar */}
          <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notices…" aria-label="Search notices"
                className="input-base pl-10"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 self-start text-xs font-bold text-slate-600 dark:text-slate-300 lg:self-auto">
              <button
                type="button" role="switch" aria-checked={unreadOnly} onClick={() => setUnreadOnly((v) => !v)}
                className={cn('focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors', unreadOnly ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700')}
              >
                <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', unreadOnly ? 'translate-x-[22px]' : 'translate-x-0.5')} aria-hidden="true" />
              </button>
              Unread only
            </label>
            {hasFilters && (
              <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>Clear</Button>
            )}
          </Card>

          {/* Category chips */}
          <div className="no-scrollbar mt-3.5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter notices by category">
            {CATEGORIES.map((c) => {
              const active = category === c;
              const meta = c === 'all' ? null : NOTICE_CATEGORY_META[c];
              const ChipIcon = meta?.icon;
              return (
                <button
                  key={c} type="button" onClick={() => setCategory(c)} aria-pressed={active}
                  className={cn(
                    'focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition',
                    active
                      ? 'bg-gradient-to-r from-brand-600 to-indigo-500 text-white shadow-indigo'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500/50 dark:hover:text-brand-300',
                  )}
                >
                  {ChipIcon && <ChipIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                  {c === 'all' ? 'All' : meta!.label}
                  <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] leading-none', active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400')}>{categoryCounts[c] ?? 0}</span>
                </button>
              );
            })}
          </div>

          {/* List */}
          <div className="mt-4 space-y-3">
            {filtered.length === 0 ? (
              <Card className="p-6">
                <EmptyState
                  icon={hasFilters ? Filter : Bell}
                  title={hasFilters ? 'No notices match your filters' : 'No notices yet'}
                  description={hasFilters ? 'Try a different category, search term or turn off “Unread only”.' : 'Announcements from your school will appear here as soon as they are published.'}
                  action={hasFilters ? <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button> : undefined}
                />
              </Card>
            ) : (
              <AnimatePresence initial={false}>
                {filtered.map((notice, index) => {
                  const meta = NOTICE_CATEGORY_META[notice.category];
                  const Icon = meta.icon;
                  const unread = !readIds.includes(notice.id);
                  return (
                    <motion.article
                      key={notice.id} layout
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}
                      transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.25) }}
                    >
                      <button
                        type="button" onClick={() => openNotice(notice)}
                        className={cn(
                          'card card-hover focus-ring group flex w-full items-start gap-4 p-4 text-left sm:p-5',
                          unread && 'border-l-4 border-l-brand-500',
                        )}
                      >
                        <span className={cn('mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', meta.tile)}>
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            {notice.pinned && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
                                <Pin className="h-3 w-3" aria-hidden="true" /> Pinned
                              </span>
                            )}
                            <span className={cn('text-[15px] leading-snug text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300', unread ? 'font-extrabold' : 'font-bold')}>
                              {notice.title}
                            </span>
                            {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
                          </span>
                          <span className="mt-1.5 line-clamp-2 block text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">{notice.content}</span>
                          <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Badge variant={meta.tone}>{meta.label}</Badge>
                            <span>{AUDIENCE_LABEL[notice.audience]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{notice.author}</span>
                            <span aria-hidden="true">·</span>
                            <span title={formatDate(notice.date)}>{timeAgo(notice.date)}</span>
                          </span>
                        </span>
                        <ChevronRight className="mt-1 hidden h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500 sm:block" aria-hidden="true" />
                      </button>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </div>

        {/* Events sidebar */}
        <aside aria-label="Upcoming events" className="space-y-5 xl:sticky xl:top-[88px] xl:self-start">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><CalendarDays className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Upcoming events</h2>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">Mark your calendar</p>
                </div>
              </div>
              <Badge variant="violet">{upcomingEvents.length}</Badge>
            </div>
            {upcomingEvents.length === 0 ? (
              <p className="px-5 py-7 text-center text-xs text-slate-500 dark:text-slate-400">No upcoming events right now.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingEvents.map((event: SchoolEvent) => {
                  const meta = EVENT_TYPE_META[event.type];
                  const d = parseISODate(event.date);
                  return (
                    <li key={event.id} className="flex items-start gap-3 px-5 py-3.5">
                      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-200 dark:ring-slate-700">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-brand-300">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
                        <span className="font-display text-lg font-extrabold leading-none">{d.getDate()}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold leading-snug text-slate-800 dark:text-slate-100">{event.title}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className={cn('inline-flex items-center gap-1 font-bold', meta.label === 'Sports' ? 'text-amber-800 dark:text-amber-400' : meta.label === 'Exam' ? 'text-brand-600 dark:text-brand-300' : 'text-violet-600 dark:text-violet-300')}>
                            <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" /> {meta.label}
                          </span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {event.venue}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-xs leading-relaxed text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
            <p className="font-bold text-slate-700 dark:text-slate-200">Stay in the loop</p>
            <p className="mt-1">You receive notices meant for <strong>students</strong> and <strong>everyone</strong>. Exam dates, fee reminders and event updates are posted here first.</p>
          </div>
        </aside>
      </div>

      {/* Notice detail modal */}
      <Modal
        open={Boolean(activeNotice)}
        onClose={() => setActiveId(null)}
        title={activeNotice ? activeNotice.title : ''}
        size="lg"
        footer={<Button onClick={() => setActiveId(null)}>Close</Button>}
      >
        {activeNotice && (() => {
          const meta = NOTICE_CATEGORY_META[activeNotice.category];
          const Icon = meta.icon;
          const d = parseISODate(activeNotice.date);
          return (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', meta.tile)}><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <Badge variant={meta.tone}>{meta.label}</Badge>
                {activeNotice.pinned && <Badge variant="orange" icon={Pin}>Pinned</Badge>}
                <Badge variant="slate">{AUDIENCE_LABEL[activeNotice.audience]}</Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{activeNotice.author}</span>
                <span>Published {d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <span>· {timeAgo(activeNotice.date)}</span>
              </div>
              <div className="mt-4 whitespace-pre-line rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-200 sm:p-5">
                {activeNotice.content}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Bell className="h-3.5 w-3.5" aria-hidden="true" /> This notice is marked as read. You can revisit it anytime.
              </p>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
