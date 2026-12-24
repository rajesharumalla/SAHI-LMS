import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertCircle, Award, BarChart3, CalendarClock, CheckCircle2, ClipboardCheck, Clock, DoorOpen, Eye, EyeOff,
  Filter, GraduationCap, Plus, RefreshCw, Search, Send, TrendingUp, Trophy, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  createExam, getExamPerformance, listExams, toggleExamResults,
  type ExamInput, type ExamWithMeta,
} from '../../services/examService';
import { CLASS_OPTIONS } from '../../services/studentService';
import { listCourses, type CourseWithMeta } from '../../services/courseService';
import type { Exam } from '../../types';
import { COURSE_GRADIENTS, cn, formatClock, formatDate, timeToMinutes, toISODate } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Table, type Column } from '../../components/ui/Table';
import { Tabs } from '../../components/ui/Tabs';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { ChartTooltip } from '../../components/ui/ChartTooltip';
import { tr } from '../../lib/tr';

const EXAM_TYPES: Array<Exam['type']> = ['Unit Test', 'Mid Term', 'Final'];

const TYPE_META: Record<Exam['type'], { variant: BadgeVariant; tile: string }> = {
  'Unit Test': { variant: 'sky', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  'Mid Term': { variant: 'amber', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  Final: { variant: 'rose', tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
};

const BAR_COLORS = ['var(--chart-accent)', 'var(--chart-sky)', 'var(--chart-violet)', 'var(--chart-emerald)', 'var(--chart-amber)', 'var(--chart-teal)', 'var(--chart-rose)', 'var(--chart-amber)'];

interface ExamForm {
  title: string; courseId: string; className: string; type: Exam['type']; date: string; startTime: string;
  durationMinutes: string; maxMarks: string; room: string;
}

function todayIso(): string {
  return toISODate(new Date());
}

function defaultForm(courses: CourseWithMeta[]): ExamForm {
  const first = courses[0];
  return {
    title: '', courseId: first?.id ?? '', className: first?.className ?? CLASS_OPTIONS[0], type: 'Unit Test',
    date: todayIso(), startTime: '10:00', durationMinutes: '90', maxMarks: '50', room: '',
  };
}

function validateExam(f: ExamForm): Partial<Record<keyof ExamForm, string>> {
  const e: Partial<Record<keyof ExamForm, string>> = {};
  if (f.title.trim().length < 5) e.title = tr('Exam title must be at least 5 characters.');
  if (!f.courseId) e.courseId = tr('Please select a course.');
  if (!f.className) e.className = tr('Please select the class / programme.');
  if (!f.date) e.date = tr('Exam date is required.');
  if (!/^\d{2}:\d{2}$/.test(f.startTime)) e.startTime = tr('Start time is required.');
  const dur = Number(f.durationMinutes);
  if (!Number.isFinite(dur) || dur < 15 || dur > 300) e.durationMinutes = tr('Duration must be between 15 and 300 minutes.');
  const max = Number(f.maxMarks);
  if (!Number.isFinite(max) || max < 1 || max > 200) e.maxMarks = tr('Max marks must be between 1 and 200.');
  if (f.room.trim().length < 2) e.room = tr('Room / venue is required.');
  return e;
}

function endTimeLabel(start: string, minutes: number): string {
  const total = timeToMinutes(start) + minutes;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return formatClock(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
}

function scoreTone(pct: number): string {
  if (pct >= 80) return 'text-emerald-700 dark:text-emerald-400';
  if (pct >= 65) return 'text-brand-600 dark:text-brand-300';
  if (pct >= 50) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

/** Admin → Exams: schedule exams, publish results and review subject-wise performance. */
export default function AdminExams() {
  useDocumentTitle('Examinations');
  const { toast, t } = useApp();
  const [tab, setTab] = useState<'schedule' | 'analytics'>('schedule');

  const examsApi = useApi(() => listExams(), []);
  const coursesApi = useApi(() => listCourses(), []);
  const performanceApi = useApi(() => getExamPerformance(), []);

  const exams = useMemo(() => examsApi.data ?? [], [examsApi.data]);
  const courses = useMemo(() => coursesApi.data ?? [], [coursesApi.data]);
  const performance = useMemo(() => performanceApi.data ?? [], [performanceApi.data]);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<Exam['type'] | ''>('');
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'completed' | 'published' | 'draft'>('all');

  const today = todayIso();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter((ex) => {
      const matchQ = !q || ex.title.toLowerCase().includes(q) || ex.courseTitle.toLowerCase().includes(q)
        || ex.courseCode.toLowerCase().includes(q) || ex.room.toLowerCase().includes(q) || ex.className.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (typeFilter && ex.type !== typeFilter) return false;
      if (courseFilter && ex.courseId !== courseFilter) return false;
      if (statusFilter === 'upcoming') return ex.date >= today;
      if (statusFilter === 'completed') return ex.date < today;
      if (statusFilter === 'published') return ex.resultsPublished;
      if (statusFilter === 'draft') return !ex.resultsPublished;
      return true;
    });
  }, [exams, search, typeFilter, courseFilter, statusFilter, today]);

  const hasFilters = Boolean(search || typeFilter || courseFilter || statusFilter !== 'all');
  const clearFilters = () => { setSearch(''); setTypeFilter(''); setCourseFilter(''); setStatusFilter('all'); };

  const upcomingCount = exams.filter((e) => e.date >= today).length;
  const publishedCount = exams.filter((e) => e.resultsPublished).length;
  const avgScore = performance.length ? Math.round(performance.reduce((s, p) => s + p.average, 0) / performance.length) : 0;

  // Add exam modal
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ExamForm>(() => defaultForm([]));
  const [errors, setErrors] = useState<Partial<Record<keyof ExamForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setForm(defaultForm(courses));
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof ExamForm>(key: K, value: ExamForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleCourseChange = (courseId: string) => {
    const c = courses.find((x) => x.id === courseId);
    setForm((prev) => ({
      ...prev, courseId,
      className: c?.className ?? prev.className,
      title: prev.title.trim() ? prev.title : c ? `${c.title} · ${prev.type}` : prev.title,
    }));
    if (errors.courseId) setErrors((prev) => ({ ...prev, courseId: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const errs = validateExam(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError(tr('Please fix the highlighted fields before scheduling the exam.'));
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: ExamInput = {
      title: form.title.trim(), courseId: form.courseId, className: form.className, date: form.date,
      startTime: form.startTime, durationMinutes: Number(form.durationMinutes), maxMarks: Number(form.maxMarks),
      room: form.room.trim(), type: form.type,
    };
    try {
      const created = await createExam(payload);
      await examsApi.refetch();
      toast(tr('Exam scheduled'), {
        description: tr('{0} for {1} on {2} at {3} in {4}.', created.title, created.className, formatDate(created.date), formatClock(created.startTime), created.room),
        variant: 'success',
      });
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The exam could not be scheduled. Please try again.';
      setFormError(message);
      toast(tr('Could not schedule exam'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Publish / unpublish results
  const [busyId, setBusyId] = useState<string | null>(null);
  const handleToggleResults = async (exam: ExamWithMeta) => {
    setBusyId(exam.id);
    try {
      const updated = await toggleExamResults(exam.id);
      await examsApi.refetch();
      toast(updated.resultsPublished ? tr('Results published') : tr('Results unpublished'), {
        description: updated.resultsPublished
          ? tr('Students can now view their results for “{0}”.', updated.title)
          : tr('Results for “{0}” are hidden from students again.', updated.title),
        variant: 'success',
      });
    } catch (err) {
      toast(tr('Could not update results'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const columns: Array<Column<ExamWithMeta>> = [
    {
      key: 'exam', header: tr('Exam'),
      render: (ex) => {
        const meta = TYPE_META[ex.type];
        const CourseIcon = courseIconFor(ex.courseIcon);
        return (
          <div className="flex items-start gap-3">
            <span className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[ex.courseColor] ?? COURSE_GRADIENTS.indigo)}>
              <CourseIcon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">{ex.title}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{ex.courseTitle} · {ex.courseCode}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant={meta.variant}>{tr(ex.type)}</Badge>
                {ex.date < today && <Badge variant="slate">{tr('Completed')}</Badge>}
                {ex.date === today && <Badge variant="indigo" dot>{tr('Today')}</Badge>}
                {ex.date > today && <Badge variant="sky" dot>{tr('Upcoming')}</Badge>}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'schedule', header: tr('Date & time'),
      render: (ex) => (
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <CalendarClock className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> {formatDate(ex.date)}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-300">
            <Clock className="h-3 w-3" aria-hidden="true" />{' '}{tr('{0} – {1} ({2} min)', formatClock(ex.startTime), endTimeLabel(ex.startTime, ex.durationMinutes), ex.durationMinutes)}</p>
        </div>
      ),
    },
    {
      key: 'class', header: tr('Class'),
      render: (ex) => (
        <div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{ex.className}</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-300">
            <DoorOpen className="h-3 w-3" aria-hidden="true" /> {ex.room}
          </p>
        </div>
      ),
    },
    {
      key: 'marks', header: tr('Max marks'), align: 'right',
      render: (ex) => (
        <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">{ex.maxMarks}</span>
      ),
    },
    {
      key: 'results', header: tr('Results'), align: 'center',
      render: (ex) => (
        ex.resultsPublished
          ? <Badge variant="emerald" icon={CheckCircle2}>{tr('Published')}</Badge>
          : <Badge variant="slate" icon={EyeOff}>{tr('Not published')}</Badge>
      ),
    },
    {
      key: 'actions', header: '', align: 'right',
      render: (ex) => {
        const busy = busyId === ex.id;
        return (
          <Button
            size="xs" variant={ex.resultsPublished ? 'outline' : 'primary'} icon={ex.resultsPublished ? EyeOff : Send}
            loading={busy} disabled={busyId !== null && !busy} onClick={() => void handleToggleResults(ex)}
          >
            {ex.resultsPublished ? tr('Unpublish') : tr('Publish results')}
          </Button>
        );
      },
    },
  ];

  const bestSubject = performance[0] ?? null;
  const focusSubject = performance.length > 1 ? performance[performance.length - 1] : null;

  if (examsApi.error && !examsApi.data) {
    return (
      <div>
        <PageHeader title={tr('Examinations')} description={tr('Schedule exams, publish results and review subject-wise performance.')} />
        <Card className="p-6"><ErrorState title={tr('Couldn’t load examinations')} message={examsApi.error} onRetry={examsApi.refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={tr('Examinations')}
        description={tr('Schedule unit tests, mid-terms and finals, control when results go live to students and analyse subject-wise performance.')}
        actions={<Button size="sm" icon={Plus} onClick={openAdd} disabled={courses.length === 0}>{tr('Schedule exam')}</Button>}
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: tr('Total exams'), value: exams.length, sub: tr('across the academic year'), icon: ClipboardCheck, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Upcoming exams'), value: upcomingCount, sub: tr('{0} completed', exams.length - upcomingCount), icon: CalendarClock, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Results published'), value: publishedCount, sub: tr('{0} awaiting release', exams.length - publishedCount), icon: Eye, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Average score'), value: `${avgScore}%`, sub: performance.length ? tr('across {0} subjects', performance.length) : tr('No results recorded yet'), icon: TrendingUp, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{s.value}</p>
              <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-300">{tr(s.sub)}</p>
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        className="mt-5" ariaLabel={tr('Examination sections')} active={tab} onChange={(v) => setTab(v as 'schedule' | 'analytics')} variant="pill"
        tabs={[
          { id: 'schedule', label: tr('Exam schedule'), icon: CalendarClock, count: exams.length },
          { id: 'analytics', label: tr('Performance analytics'), icon: BarChart3, count: performance.length },
        ]}
      />

      {/* -------------------------------- Schedule ------------------------------- */}
      {tab === 'schedule' && (
        <div role="tabpanel" id="panel-schedule" aria-labelledby="tab-schedule" className="mt-4">
          {examsApi.error ? (
            <Card className="p-6"><ErrorState title={tr('Couldn’t load exams')} message={examsApi.error} onRetry={examsApi.refetch} /></Card>
          ) : (
            <>
              <Card className="p-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('Search by exam, course, class or room…')} aria-label={tr('Search exams')} className="input-base pl-10" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:items-center">
                    <Select aria-label={tr('Filter by exam type')} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as Exam['type'] | '')} className="sm:w-[132px]">
                      <option value="">{tr('All types')}</option>
                      {EXAM_TYPES.map((tp) => <option key={tp} value={tp}>{tr(tp)}</option>)}
                    </Select>
                    <Select aria-label={tr('Filter by course')} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="sm:w-[170px]">
                      <option value="">{tr('All courses')}</option>
                      {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
                    </Select>
                    <Select aria-label={tr('Filter by status')} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="sm:w-[140px]">
                      <option value="all">{tr('Any status')}</option>
                      <option value="upcoming">{tr('Upcoming')}</option>
                      <option value="completed">{tr('Completed')}</option>
                      <option value="published">{tr('Results published')}</option>
                      <option value="draft">{tr('Not published')}</option>
                    </Select>
                    {hasFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>{tr('Clear')}</Button>}
                  </div>
                </div>
                {examsApi.data && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
                    <Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}{tr('of {0} exam{1}{2}', exams.length, exams.length === 1 ? '' : 's', hasFilters ? tr(' matching your filters') : '')}{examsApi.loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
                  </p>
                )}
              </Card>

              <Card className="mt-5 overflow-hidden">
                {examsApi.loading && !examsApi.data ? (
                  <div className="p-5"><PageSkeleton cards={0} /></div>
                ) : (
                  <Table
                    columns={columns} data={filtered} rowKey={(ex) => ex.id} skeletonRows={5} caption={tr('Scheduled examinations')}
                    empty={
                      <EmptyState
                        icon={ClipboardCheck}
                        title={exams.length === 0 ? tr('No exams scheduled yet') : tr('No exams match your filters')}
                        description={exams.length === 0 ? tr('Schedule your first unit test, mid-term or final exam to share the dates with students.') : tr('Try a different keyword, type, course or status, or clear the filters.')}
                        action={exams.length === 0 ? <Button size="sm" icon={Plus} onClick={openAdd} disabled={courses.length === 0}>{tr('Schedule exam')}</Button> : <Button size="sm" variant="outline" onClick={clearFilters}>{tr('Clear filters')}</Button>}
                      />
                    }
                  />
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* ------------------------------- Analytics ------------------------------- */}
      {tab === 'analytics' && (
        <div role="tabpanel" id="panel-analytics" aria-labelledby="tab-analytics" className="mt-4 space-y-5">
          {performanceApi.error ? (
            <Card className="p-6"><ErrorState title={tr('Couldn’t load performance data')} message={performanceApi.error} onRetry={performanceApi.refetch} /></Card>
          ) : performanceApi.loading && !performanceApi.data ? (
            <PageSkeleton cards={2} />
          ) : performance.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={BarChart3} title={tr('No performance data yet')} description={tr('Once exam results are recorded for students, subject-wise averages and top scores will appear here.')} />
            </Card>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
              <div className="grid gap-5 xl:grid-cols-12">
                <Card className="p-5 sm:p-6 xl:col-span-8">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Average vs highest score by subject')}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Marks percentage across all recorded exam results')}</p>
                    </div>
                  </div>
                  <div className="mt-5 h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={performance} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={4} barCategoryGap="24%">
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                        <XAxis dataKey="subject" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} angle={-16} textAnchor="end" height={58} />
                        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} />
                        <Tooltip cursor={{ fill: 'var(--chart-hover)' }} content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                        <Legend wrapperStyle={{ fontSize: 12, fontWeight: 500 }} iconType="circle" iconSize={8} />
                        <Bar dataKey="average" name={tr('Average')} fill="var(--chart-accent)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                        <Bar dataKey="highest" name={tr('Highest')} fill="var(--chart-emerald)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <div className="space-y-5 xl:col-span-4">
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Strongest subject')}</p>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{bestSubject?.subject ?? '—'}</h3>
                      </div>
                    </div>
                    {bestSubject && (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{tr('Average')}{' '}<strong className={cn('font-semibold', scoreTone(bestSubject.average))}>{bestSubject.average}%</strong>{' '}{tr('with a top score of')}{' '}<strong className="font-semibold text-slate-800 dark:text-slate-100">{bestSubject.highest}%</strong>{' '}{tr('across {0} student{1}.', bestSubject.students, bestSubject.students === 1 ? '' : 's')}</p>
                    )}
                  </Card>
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Needs attention')}</p>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{focusSubject?.subject ?? (bestSubject?.subject ?? '—')}</h3>
                      </div>
                    </div>
                    {focusSubject ? (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{tr('Lowest average at')}{' '}<strong className={cn('font-semibold', scoreTone(focusSubject.average))}>{focusSubject.average}%</strong>{tr('. Consider extra practice sessions or a revision worksheet.')}</p>
                    ) : (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{tr('Only one subject has recorded results so far, no comparison available yet.')}</p>
                    )}
                  </Card>
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Overall average')}</p>
                        <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">{avgScore}%</h3>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${avgScore}%` }} transition={{ duration: 0.7 }} className={cn('h-full rounded-full', avgScore >= 75 ? 'bg-emerald-500' : avgScore >= 60 ? 'bg-brand-500' : 'bg-amber-500')} />
                    </div>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">{tr('Mean of subject averages across {0} subject{1}.', performance.length, performance.length === 1 ? '' : 's')}</p>
                  </Card>
                </div>
              </div>

              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Subject-wise breakdown')}</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Ranked by average marks percentage')}</p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                  {performance.map((p, i) => (
                    <div key={p.subject} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{p.subject}</p>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">#{i + 1}</span>
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Average')}</p>
                          <p className={cn('font-display text-xl font-semibold leading-none', scoreTone(p.average))}>{p.average}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Highest')}</p>
                          <p className="font-display text-xl font-semibold leading-none text-slate-800 dark:text-slate-100">{p.highest}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Students')}</p>
                          <p className="font-display text-xl font-semibold leading-none text-slate-800 dark:text-slate-100">{p.students}</p>
                        </div>
                      </div>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white dark:bg-slate-900">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${p.average}%` }} transition={{ duration: 0.6 }} className="h-full rounded-full" style={{ backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      )}

      {/* ------------------------------ Schedule modal ---------------------------- */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={tr('Schedule an exam')} description={tr('Set the course, class, date, timing and venue. Results stay hidden until you publish them.')}
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{tr('Cancel')}</Button>
            <Button type="submit" form="exam-form" icon={Plus} loading={saving}>{saving ? tr('Scheduling…') : tr('Schedule exam')}</Button>
          </>
        }
      >
        <form id="exam-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}
          {courses.length === 0 && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{tr('No courses exist yet. Create a course first, then schedule its exams here.')}</p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tr('Course')} htmlFor="ex-course" error={errors.courseId} required>
              <Select id="ex-course" value={form.courseId} error={Boolean(errors.courseId)} disabled={saving} onChange={(e) => handleCourseChange(e.target.value)}>
                <option value="">{tr('Select a course…')}</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title} ({c.className})</option>)}
              </Select>
            </Field>
            <Field label={tr('Exam type')} htmlFor="ex-type" required>
              <Select id="ex-type" value={form.type} disabled={saving} onChange={(e) => setField('type', e.target.value as Exam['type'])}>
                {EXAM_TYPES.map((tp) => <option key={tp} value={tp}>{tr(tp)}</option>)}
              </Select>
            </Field>
            <Field label={tr('Exam title')} htmlFor="ex-title" error={errors.title} required className="sm:col-span-2">
              <Input id="ex-title" value={form.title} error={Boolean(errors.title)} disabled={saving} onChange={(e) => setField('title', e.target.value)} placeholder={tr('e.g. Unit Test 1, Data Structures')} autoComplete="off" maxLength={100} />
            </Field>
            <Field label={tr('Class / programme')} htmlFor="ex-class" error={errors.className} required>
              <Select id="ex-class" value={form.className} error={Boolean(errors.className)} disabled={saving} onChange={(e) => setField('className', e.target.value)}>
                {Array.from(new Set([form.className, ...CLASS_OPTIONS].filter(Boolean))).map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label={tr('Room / venue')} htmlFor="ex-room" error={errors.room} required>
              <Input id="ex-room" value={form.room} error={Boolean(errors.room)} disabled={saving} onChange={(e) => setField('room', e.target.value)} placeholder={tr('e.g. Exam Hall A / Lab 2')} autoComplete="off" maxLength={60} />
            </Field>
            <Field label={tr('Exam date')} htmlFor="ex-date" error={errors.date} required>
              <Input id="ex-date" type="date" value={form.date} error={Boolean(errors.date)} disabled={saving} onChange={(e) => setField('date', e.target.value)} />
            </Field>
            <Field label={tr('Start time')} htmlFor="ex-start" error={errors.startTime} required>
              <Input id="ex-start" type="time" value={form.startTime} error={Boolean(errors.startTime)} disabled={saving} onChange={(e) => setField('startTime', e.target.value)} />
            </Field>
            <Field label={tr('Duration (minutes)')} htmlFor="ex-duration" error={errors.durationMinutes} hint={tr('15 – 300 minutes')} required>
              <Input id="ex-duration" type="number" min={15} max={300} step={5} value={form.durationMinutes} error={Boolean(errors.durationMinutes)} disabled={saving} onChange={(e) => setField('durationMinutes', e.target.value)} />
            </Field>
            <Field label={tr('Maximum marks')} htmlFor="ex-max" error={errors.maxMarks} hint={tr('1 – 200 marks')} required>
              <Input id="ex-max" type="number" min={1} max={200} value={form.maxMarks} error={Boolean(errors.maxMarks)} disabled={saving} onChange={(e) => setField('maxMarks', e.target.value)} />
            </Field>
          </div>
          {form.startTime && Number(form.durationMinutes) >= 15 && Number(form.durationMinutes) <= 300 && (
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-2 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/50 dark:text-slate-300">
              <Clock className="mt-px h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />{tr('The exam will run from')}{' '}<strong className="font-semibold text-slate-700 dark:text-slate-200">{formatClock(form.startTime)}</strong>{' '}{tr('to')}{' '}<strong className="font-semibold text-slate-700 dark:text-slate-200">{endTimeLabel(form.startTime, Number(form.durationMinutes))}</strong>{' '}{tr('on {0}. Students enrolled in the selected course will see it in their Exams tab.', form.date ? formatDate(form.date) : '—')}</p>
          )}
        </form>
      </Modal>
    </div>
  );
}
