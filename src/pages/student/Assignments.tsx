import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle, ArrowRight, ArrowUpRight, CalendarClock, CheckCircle2, Clock, Columns3, FileCheck2,
  List, Search, SlidersHorizontal, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getAssignmentStats, listAssignments, type AssignmentWithCourse } from '../../services/assignmentService';
import type { AssignmentStatus } from '../../types';
import { ASSIGNMENT_COLUMNS, ASSIGNMENT_STATUS_META } from '../../lib/assignmentMeta';
import { COURSE_GRADIENTS, cn, formatDate, formatDateTime } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { Table, type Column } from '../../components/ui/Table';
import { Pagination } from '../../components/ui/Pagination';
import { Countdown } from '../../components/ui/Countdown';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr, useLanguage } from '../../lib/tr';
import { CountUp } from '../../components/ui/AnimatedCounter';

type ViewMode = 'kanban' | 'table';
type StatusFilter = 'all' | AssignmentStatus;

const PAGE_SIZE = 8;

/** Student assignments — Kanban + table views with search, filters and live countdowns. */
export default function StudentAssignments() {
  useDocumentTitle('Assignments');
  const { user, t } = useApp();
  const navigate = useNavigate();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch } = useApi(async () => {
    const [assignments, stats] = await Promise.all([
      listAssignments({ studentId }),
      getAssignmentStats(studentId),
    ]);
    return { assignments, stats };
  }, [studentId]);

  useEffect(() => {
    const nextDeadline = Math.min(...(data?.assignments ?? [])
      .filter((assignment) => assignment.status === 'pending')
      .map((assignment) => Date.parse(assignment.dueDate))
      .filter(Number.isFinite));
    if (!Number.isFinite(nextDeadline)) return;
    const refreshAtDeadline = () => {
      if (nextDeadline <= Date.now()) refetch();
      else timer = window.setTimeout(refreshAtDeadline, Math.min(nextDeadline - Date.now(), 2_147_483_647));
    };
    let timer: number;
    refreshAtDeadline();
    return () => window.clearTimeout(timer);
  }, [data, refetch]);

  const [view, setView] = useState<ViewMode>('kanban');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const assignments = data?.assignments ?? [];
  const stats = data?.stats;

  const courses = useMemo(() => {
    const map = new Map<string, string>();
    assignments.forEach((a) => map.set(a.courseId, a.courseTitle));
    return Array.from(map.entries());
  }, [assignments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
      const matchesCourse = courseFilter === 'all' || a.courseId === courseFilter;
      const matchesSearch = !q || a.title.toLowerCase().includes(q) || a.courseTitle.toLowerCase().includes(q);
      return matchesStatus && matchesCourse && matchesSearch;
    });
  }, [assignments, statusFilter, courseFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasActiveFilters = statusFilter !== 'all' || courseFilter !== 'all' || search.trim().length > 0;

  const resetFilters = () => { setStatusFilter('all'); setCourseFilter('all'); setSearch(''); setPage(1); };

  const columns: Array<Column<AssignmentWithCourse>> = [
    {
      key: 'title', header: tr('Assignment'),
      render: (a) => {
        const Icon = courseIconFor(a.courseIcon);
        return (
          <div className="flex items-center gap-3">
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[a.courseColor] ?? COURSE_GRADIENTS.indigo)}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{a.title}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-300">{a.courseTitle} · {a.teacherName}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'due', header: tr('Due date'),
      render: (a) => (
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{formatDate(a.dueDate)}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">{formatDateTime(a.dueDate).split(', ')[1]}</p>
        </div>
      ),
    },
    {
      key: 'status', header: t('status'),
      render: (a) => {
        const meta = ASSIGNMENT_STATUS_META[a.status];
        return <Badge variant={meta.variant} icon={meta.icon} dot>{tr(meta.label)}</Badge>;
      },
    },
    {
      key: 'score', header: tr('Score'),
      render: (a) => a.status === 'graded' && a.grade
        ? <span className="text-sm font-semibold text-ink">{a.grade.marksObtained}<span className="font-medium text-slate-600 dark:text-slate-300"> / {a.maxMarks}</span></span>
        : a.status === 'submitted'
          ? <span className="text-xs font-medium text-sky-600 dark:text-sky-300">{tr('Awaiting grade')}</span>
          : <span className="text-xs text-slate-500 dark:text-slate-300">—</span>,
    },
    {
      key: 'action', header: '', align: 'right',
      render: (a) => (
        <Button
          size="xs"
          variant={a.status === 'pending' || a.status === 'overdue' ? 'primary' : 'outline'}
          iconRight={ArrowRight}
          onClick={(e) => { e.stopPropagation(); navigate(`/student/assignments/${a.id}`); }}
        >
          {a.status === 'pending' || a.status === 'overdue' ? tr('Submit') : tr('View')}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('navAssignments')}
        description={tr('Track deadlines, submit your work and review marks and feedback.')}
        actions={
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-card dark:border-slate-700 dark:bg-slate-900" role="group" aria-label={tr('Switch assignment view')}>
            {([
              { id: 'kanban' as ViewMode, label: tr('Board'), icon: Columns3 },
              { id: 'table' as ViewMode, label: tr('Table'), icon: List },
            ]).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id} type="button" onClick={() => setView(item.id)} aria-pressed={active}
                  className={cn(
                    'focus-ring inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition',
                    active ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" /> {tr(item.label)}
                </button>
              );
            })}
          </div>
        }
      />

      {/* Stats — click to filter */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {ASSIGNMENT_COLUMNS.map((status) => {
          const meta = ASSIGNMENT_STATUS_META[status];
          const Icon = meta.icon;
          const active = statusFilter === status;
          return (
            <button
              key={status} type="button"
              onClick={() => { setStatusFilter(active ? 'all' : status); setPage(1); }}
              aria-pressed={active}
              className={cn(
                'focus-ring card card-hover relative overflow-hidden p-4 text-left sm:p-5',
                active && 'ring-2 ring-brand-500 ring-offset-2 ring-offset-[#f4f9fd] dark:ring-offset-[#1a2938]',
              )}
            >
              <span className={cn('absolute inset-x-0 top-0 h-1', meta.bar)} aria-hidden="true" />
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-300">{tr(meta.label)}</p>
                  <p className="mt-2 font-display text-[28px] font-semibold leading-none text-ink"><CountUp text={stats ? stats[status] : '—'} /></p>
                </div>
                <span className={cn('icon-tile h-8 w-8 sm:h-11 sm:w-11', meta.soft)}><Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" /></span>
              </div>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-300">
                {status === 'pending' ? tr('Open · not submitted yet') : status === 'submitted' ? tr('Turned in · awaiting grades') : status === 'graded' ? tr('Marks & feedback available') : tr('Deadline passed · submit ASAP')}
              </p>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <Card className="mt-5 flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <input
            type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={tr('Search assignments or courses…')} aria-label={tr('Search assignments')}
            className="input-base pl-10"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Select
            aria-label={tr('Filter by course')} value={courseFilter}
            onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }}
            className="sm:w-[200px]"
          >
            <option value="all">{tr('All courses')}</option>
            {courses.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </Select>
          <Select
            aria-label={tr('Filter by status')} value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as StatusFilter); setPage(1); }}
            className="sm:w-[160px]"
          >
            <option value="all">{tr('All statuses')}</option>
            {ASSIGNMENT_COLUMNS.map((status) => <option key={status} value={status}>{tr(ASSIGNMENT_STATUS_META[status].label)}</option>)}
          </Select>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" icon={X} onClick={resetFilters} className="col-span-2 sm:col-span-1">{tr('Clear')}</Button>
          )}
        </div>
      </Card>

      {/* Content */}
      <div className="mt-5">
        {loading && !data ? (
          <PageSkeleton cards={4} />
        ) : error ? (
          <Card className="p-6"><ErrorState title={tr('Couldn’t load assignments')} message={error} onRetry={refetch} /></Card>
        ) : assignments.length === 0 ? (
          <Card className="p-6"><EmptyState icon={CheckCircle2} title={tr('No assignments yet')} description={tr('When your teachers post assignments, they will appear here with deadlines and submission options.')} /></Card>
        ) : view === 'kanban' ? (
          <div role="region" aria-label={tr('Assignment board')} tabIndex={0} className="focus-ring -mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            <div className="grid min-w-[1080px] grid-cols-4 gap-4 xl:min-w-0">
              {ASSIGNMENT_COLUMNS.map((status) => {
                const meta = ASSIGNMENT_STATUS_META[status];
                const Icon = meta.icon;
                const items = filtered.filter((a) => a.status === status);
                return (
                  <section key={status} aria-label={tr('{0} assignments', tr(meta.label))} className="flex min-w-0 flex-col rounded-2xl border border-slate-200/70 bg-slate-100/60 p-3 dark:border-slate-800 dark:bg-slate-900/40">
                    <header className="flex items-center justify-between gap-2 px-1.5 pb-3 pt-1">
                      <div className="flex items-center gap-2">
                        <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', meta.soft)}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                        <h2 className={cn('text-sm font-semibold', meta.columnTone)}>{tr(meta.label)}</h2>
                      </div>
                      <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-white px-2 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{items.length}</span>
                    </header>
                    <div className={cn('mb-3 h-1 rounded-full', meta.bar)} aria-hidden="true" />
                    <div className="flex flex-1 flex-col gap-3">
                      <AnimatePresence initial={false}>
                        {items.map((a) => (
                          <motion.div key={a.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }}>
                            <AssignmentCard assignment={a} onOpen={() => navigate(`/student/assignments/${a.id}`)} />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {items.length === 0 && (
                        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 px-3 py-8 text-center text-xs font-medium text-slate-500 dark:text-slate-300 dark:border-slate-700">
                          {status === 'pending' ? tr('Nothing pending') : status === 'overdue' ? tr('No overdue work') : tr('No {0} assignments.', tr(meta.label).toLowerCase())}
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        ) : (
          <Card className="overflow-hidden">
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3 text-xs dark:border-slate-800">
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span className="font-medium text-slate-600 dark:text-slate-300">{tr('{0} of {1} assignments', filtered.length, assignments.length)}</span>
                {statusFilter !== 'all' && <Badge variant={ASSIGNMENT_STATUS_META[statusFilter].variant}>{tr(ASSIGNMENT_STATUS_META[statusFilter].label)}</Badge>}
                {courseFilter !== 'all' && <Badge variant="indigo">{courses.find(([id]) => id === courseFilter)?.[1] ?? tr('Course')}</Badge>}
              </div>
            )}
            <Table
              columns={columns} data={paged} rowKey={(a) => a.id}
              onRowClick={(a) => navigate(`/student/assignments/${a.id}`)}
              loading={false}
              empty={<EmptyState compact icon={Search} title={tr('No assignments match your filters')} description={tr('Try changing the status, course or search term.')} action={<Button variant="outline" size="sm" onClick={resetFilters}>{tr('Clear filters')}</Button>} />}
              caption={tr('Your assignments')}
            />
            {filtered.length > PAGE_SIZE && (
              <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                <Pagination page={safePage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Footer tip */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Countdowns update live every second. Late submissions are allowed but flagged.')}</span>
        <Link to="/student/courses" className="link-primary inline-flex items-center gap-1">{tr('Browse courses')}{' '}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
      </div>
    </div>
  );
}

function AssignmentCard({ assignment: a, onOpen }: { assignment: AssignmentWithCourse; onOpen: () => void }) {
  useLanguage();
  const Icon = courseIconFor(a.courseIcon);
  const past = a.status === 'pending' && +new Date(a.dueDate) < Date.now();
  return (
    <article className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card transition hover:border-brand-200 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-500/40">
      <div className="flex items-start justify-between gap-2">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[a.courseColor] ?? COURSE_GRADIENTS.indigo)}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{a.courseCode}</span>
      </div>
      <h3 className="mt-3">
        <button type="button" onClick={onOpen} className="focus-ring rounded text-left text-sm font-semibold leading-snug text-slate-900 transition group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
          {a.title}
        </button>
      </h3>
      <p className="mt-1 truncate text-xs font-medium text-slate-500 dark:text-slate-300">{a.courseTitle}</p>

      <dl className="mt-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-600 dark:text-slate-300">{tr('Due')}</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">{formatDate(a.dueDate)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-600 dark:text-slate-300">{a.status === 'graded' ? tr('Score') : tr('Max marks')}</dt>
          <dd className="font-medium text-slate-700 dark:text-slate-200">
            {a.status === 'graded' && a.grade ? (
              <span className="text-emerald-700 dark:text-emerald-400">{a.grade.marksObtained} / {a.maxMarks} ({Math.round((a.grade.marksObtained / a.maxMarks) * 100)}%)</span>
            ) : tr('{0} marks', a.maxMarks)}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {a.status === 'pending' || a.status === 'overdue' ? (
          <Countdown dueDate={a.dueDate} variant="compact" tone={a.status === 'overdue' || past ? 'rose' : 'amber'} />
        ) : a.status === 'submitted' ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Submitted {0}', a.submittedAt ? formatDate(a.submittedAt) : '')}</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Graded {0}', a.grade ? formatDate(a.grade.gradedAt) : '')}</span>
        )}
        <button
          type="button" onClick={onOpen}
          className="focus-ring ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-brand-600 transition hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10"
        >
          {a.status === 'pending' || a.status === 'overdue' ? tr('Submit') : tr('View details')} <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
      {a.status === 'overdue' && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium leading-snug text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{' '}{tr('Deadline passed. You can still submit, marked late.')}</p>
      )}
    </article>
  );
}
