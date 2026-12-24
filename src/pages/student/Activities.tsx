import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight, Download, History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { listActivities } from '../../services/noticeService';
import { ACTIVITY_META } from '../../lib/activityMeta';
import type { ActivityLog, ActivityType } from '../../types';
import { cn, downloadTextFile, formatDate, formatDateTime, timeAgo } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { tr } from '../../lib/tr';

const FILTERS: Array<{ id: 'all' | ActivityType; label: string }> = [
  { id: 'all', label: 'All activity' },
  { id: 'lesson', label: 'Lessons' },
  { id: 'submission', label: 'Submissions' },
  { id: 'grade', label: 'Grades' },
  { id: 'discussion', label: 'Discussions' },
  { id: 'library', label: 'Library' },
  { id: 'payment', label: 'Payments' },
  { id: 'announcement', label: 'Announcements' },
];

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return tr('Today');
  if (date.toDateString() === yesterday.toDateString()) return tr('Yesterday');
  return formatDate(date);
}

/** My Activities — a chronological timeline of everything the student has done. */
export default function StudentActivities() {
  useDocumentTitle('My Activities');
  const { user } = useApp();
  const studentId = user?.linkedId ?? 's1';
  const [filter, setFilter] = useState<'all' | ActivityType>('all');

  const { data, loading, error, refetch } = useApi(() => listActivities({ userId: studentId, limit: 150 }), [studentId]);

  const grouped = useMemo(() => {
    const rows = (data ?? []).filter((a) => filter === 'all' || a.type === filter);
    const map = new Map<string, ActivityLog[]>();
    rows.forEach((item) => {
      const key = dayLabel(item.timestamp);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    });
    return Array.from(map.entries());
  }, [data, filter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    (data ?? []).forEach((a) => { c[a.type] = (c[a.type] ?? 0) + 1; });
    return c;
  }, [data]);

  const exportCsv = () => {
    const rows = data ?? [];
    const header = ['Date', 'Time', 'Type', 'Title', 'Description'];
    const body = rows.map((a) => [formatDate(a.timestamp), formatDateTime(a.timestamp).split(', ')[1] ?? '', a.type, a.title, a.description.replace(/"/g, '""')]);
    const csv = [header, ...body].map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    downloadTextFile('sahilms-my-activities.csv', csv);
  };

  return (
    <div>
      <PageHeader
        title={tr('My Activities')}
        description={tr('Your lessons, submissions, grades and library loans, newest first.')}
        actions={
          <Button variant="outline" size="sm" icon={Download} onClick={exportCsv} disabled={!data || data.length === 0}>{tr('Export CSV')}</Button>
        }
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: tr('Total activities'), value: data?.length ?? 0, icon: History, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Lessons completed'), value: counts.lesson ?? 0, icon: ACTIVITY_META.lesson.icon, tile: ACTIVITY_META.lesson.tile },
          { label: tr('Submissions'), value: counts.submission ?? 0, icon: ACTIVITY_META.submission.icon, tile: ACTIVITY_META.submission.tile },
          { label: tr('Grades received'), value: counts.grade ?? 0, icon: ACTIVITY_META.grade.icon, tile: ACTIVITY_META.grade.tile },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="flex items-center gap-4 p-5">
              <div>
                <p className="font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{item.value}</p>
                <p className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">{tr(item.label)}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={tr('Filter activities by type')}>
        {FILTERS.map((f) => {
          const active = filter === f.id;
          const count = f.id === 'all' ? data?.length ?? 0 : counts[f.id] ?? 0;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={active}
              className={cn(
                'focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition',
                active
                  ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-500/50 dark:hover:text-brand-300',
              )}
            >
              {tr(f.label)}
              <span className={cn('rounded-full px-1.5 py-0.5 text-xs leading-none', active ? 'bg-white text-brand-800 dark:bg-slate-900 dark:text-brand-100' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300')}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Timeline */}
      <div className="mt-5">
        {loading && !data ? (
          <PageSkeleton cards={4} />
        ) : error ? (
          <Card className="p-6"><ErrorState title={tr('Couldn’t load activities')} message={error} onRetry={refetch} /></Card>
        ) : grouped.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              icon={History}
              title={filter === 'all' ? tr('No activity yet') : tr('Nothing in this category yet')}
              description={filter === 'all' ? tr('Complete a lesson or submit an assignment and your activity will appear here.') : tr('Try another filter, or keep learning to add more activity to your timeline.')}
              action={<Button variant="outline" size="sm" onClick={() => setFilter('all')}>{tr('Show all activity')}</Button>}
            />
          </Card>
        ) : (
          <div className="space-y-7">
            {grouped.map(([day, items]) => (
              <section key={day} aria-label={tr('Activities on {0}', tr(day))}>
                <div className="mb-3 flex items-center gap-3">
                  <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-300">{tr(day)}</h2>
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <Badge variant="slate">{tr('{0} event{1}', items.length, items.length === 1 ? '' : 's')}</Badge>
                </div>
                <Card className="p-2 sm:p-3">
                  <ol className="relative">
                    {items.map((item, idx) => {
                      const meta = ACTIVITY_META[item.type] ?? ACTIVITY_META.announcement;
                      const Icon = meta.icon;
                      return (
                        <motion.li
                          key={item.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.3) }}
                          className="relative flex gap-4 rounded-2xl px-2 py-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/40 sm:gap-4 sm:px-3"
                        >
                          <div className="relative flex flex-col items-center">
                            <span className={cn('relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', meta.tile)}>
                              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                            </span>
                            {idx < items.length - 1 && <span className="absolute top-11 h-[calc(100%-2.25rem)] w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />}
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{tr(meta.label)}</span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.description}</p>
                            <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300" title={formatDateTime(item.timestamp)}>{timeAgo(item.timestamp)} · {formatDateTime(item.timestamp)}</p>
                          </div>
                        </motion.li>
                      );
                    })}
                  </ol>
                </Card>
              </section>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <span>{tr('Looking for something specific?')}</span>
        <Link to="/student/assignments" className="link-primary inline-flex items-center gap-1">{tr('Go to assignments')}{' '}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
        <span aria-hidden="true">·</span>
        <Link to="/student/courses" className="link-primary inline-flex items-center gap-1">{tr('Continue a course')}{' '}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
      </div>
    </div>
  );
}
