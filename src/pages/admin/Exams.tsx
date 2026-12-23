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

const EXAM_TYPES: Array<Exam['type']> = ['Unit Test', 'Mid Term', 'Final'];

const TYPE_META: Record<Exam['type'], { variant: BadgeVariant; tile: string }> = {
  'Unit Test': { variant: 'sky', tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  'Mid Term': { variant: 'amber', tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
  Final: { variant: 'rose', tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' },
};

const BAR_COLORS = ['#4f46e5', '#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#14b8a6', '#f43f5e', '#fb923c'];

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
  if (f.title.trim().length < 5) e.title = 'Exam title must be at least 5 characters.';
  if (!f.courseId) e.courseId = 'Please select a course.';
  if (!f.className) e.className = 'Please select the class / programme.';
  if (!f.date) e.date = 'Exam date is required.';
  if (!/^\d{2}:\d{2}$/.test(f.startTime)) e.startTime = 'Start time is required.';
  const dur = Number(f.durationMinutes);
  if (!Number.isFinite(dur) || dur < 15 || dur > 300) e.durationMinutes = 'Duration must be between 15 and 300 minutes.';
  const max = Number(f.maxMarks);
  if (!Number.isFinite(max) || max < 1 || max > 200) e.maxMarks = 'Max marks must be between 1 and 200.';
  if (f.room.trim().length < 2) e.room = 'Room / venue is required.';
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
      title: prev.title.trim() ? prev.title : c ? `${c.title} — ${prev.type}` : prev.title,
    }));
    if (errors.courseId) setErrors((prev) => ({ ...prev, courseId: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const errs = validateExam(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields before scheduling the exam.');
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
      toast('Exam scheduled 📝', {
        description: `${created.title} for ${created.className} on ${formatDate(created.date)} at ${formatClock(created.startTime)} in ${created.room}.`,
        variant: 'success',
      });
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The exam could not be scheduled. Please try again.';
      setFormError(message);
      toast('Could not schedule exam', { description: message, variant: 'error' });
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
      toast(updated.resultsPublished ? 'Results published 🎉' : 'Results unpublished', {
        description: updated.resultsPublished
          ? `Students can now view their results for “${updated.title}”.`
          : `Results for “${updated.title}” are hidden from students again.`,
        variant: 'success',
      });
    } catch (err) {
      toast('Could not update results', { description: err instanceof Error ? err.message : 'Please try again.', variant: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const columns: Array<Column<ExamWithMeta>> = [
    {
      key: 'exam', header: 'Exam',
      render: (ex) => {
        const meta = TYPE_META[ex.type];
        const CourseIcon = courseIconFor(ex.courseIcon);
        return (
          <div className="flex items-start gap-3">
            <span className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm', COURSE_GRADIENTS[ex.courseColor] ?? COURSE_GRADIENTS.indigo)}>
              <CourseIcon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold leading-snug text-slate-900 dark:text-white">{ex.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{ex.courseTitle} · {ex.courseCode}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant={meta.variant}>{ex.type}</Badge>
                {ex.date < today && <Badge variant="slate">Completed</Badge>}
                {ex.date === today && <Badge variant="indigo" dot>Today</Badge>}
                {ex.date > today && <Badge variant="sky" dot>Upcoming</Badge>}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'schedule', header: 'Date & time',
      render: (ex) => (
        <div>
          <p className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-800 dark:text-slate-100">
            <CalendarClock className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> {formatDate(ex.date)}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <Clock className="h-3 w-3" aria-hidden="true" /> {formatClock(ex.startTime)} – {endTimeLabel(ex.startTime, ex.durationMinutes)} ({ex.durationMinutes} min)
          </p>
        </div>
      ),
    },
    {
      key: 'class', header: 'Class',
      render: (ex) => (
        <div>
          <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{ex.className}</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <DoorOpen className="h-3 w-3" aria-hidden="true" /> {ex.room}
          </p>
        </div>
      ),
    },
    {
      key: 'marks', header: 'Max marks', align: 'center',
      render: (ex) => (
        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">{ex.maxMarks}</span>
      ),
    },
    {
      key: 'results', header: 'Results', align: 'center',
      render: (ex) => (
        ex.resultsPublished
          ? <Badge variant="emerald" icon={CheckCircle2}>Published</Badge>
          : <Badge variant="slate" icon={EyeOff}>Not published</Badge>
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
            {ex.resultsPublished ? 'Unpublish' : 'Publish results'}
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
        <PageHeader title="Examinations" description="Schedule exams, publish results and review subject-wise performance." />
        <Card className="p-6"><ErrorState title="Couldn’t load examinations" message={examsApi.error} onRetry={examsApi.refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Examinations"
        description="Schedule unit tests, mid-terms and finals, control when results go live to students and analyse subject-wise performance."
        actions={<Button size="sm" icon={Plus} onClick={openAdd} disabled={courses.length === 0}>Schedule exam</Button>}
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total exams', value: exams.length, sub: 'across the academic year', icon: ClipboardCheck, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
          { label: 'Upcoming exams', value: upcomingCount, sub: `${exams.length - upcomingCount} completed`, icon: CalendarClock, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
          { label: 'Results published', value: publishedCount, sub: `${exams.length - publishedCount} awaiting release`, icon: Eye, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
          { label: 'Average score', value: `${avgScore}%`, sub: performance.length ? `across ${performance.length} subjects` : 'No results recorded yet', icon: TrendingUp, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <span className={cn('icon-tile', s.tile)}><s.icon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{s.label}</p>
              <p className="mt-0.5 font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{s.value}</p>
              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">{s.sub}</p>
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        className="mt-5" ariaLabel="Examination sections" active={tab} onChange={(v) => setTab(v as 'schedule' | 'analytics')} variant="pill"
        tabs={[
          { id: 'schedule', label: 'Exam schedule', icon: CalendarClock, count: exams.length },
          { id: 'analytics', label: 'Performance analytics', icon: BarChart3, count: performance.length },
        ]}
      />

      {/* -------------------------------- Schedule ------------------------------- */}
      {tab === 'schedule' && (
        <div role="tabpanel" id="panel-schedule" aria-labelledby="tab-schedule" className="mt-4">
          {examsApi.error ? (
            <Card className="p-6"><ErrorState title="Couldn’t load exams" message={examsApi.error} onRetry={examsApi.refetch} /></Card>
          ) : (
            <>
              <Card className="p-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by exam, course, class or room…" aria-label="Search exams" className="input-base pl-10" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:items-center">
                    <Select aria-label="Filter by exam type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as Exam['type'] | '')} className="sm:w-[132px]">
                      <option value="">All types</option>
                      {EXAM_TYPES.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
                    </Select>
                    <Select aria-label="Filter by course" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="sm:w-[170px]">
                      <option value="">All courses</option>
                      {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
                    </Select>
                    <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="sm:w-[140px]">
                      <option value="all">Any status</option>
                      <option value="upcoming">Upcoming</option>
                      <option value="completed">Completed</option>
                      <option value="published">Results published</option>
                      <option value="draft">Not published</option>
                    </Select>
                    {hasFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>Clear</Button>}
                  </div>
                </div>
                {examsApi.data && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Showing <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> of {exams.length} exam{exams.length === 1 ? '' : 's'}
                    {hasFilters ? ' matching your filters' : ''}
                    {examsApi.loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
                  </p>
                )}
              </Card>

              <Card className="mt-5 overflow-hidden">
                {examsApi.loading && !examsApi.data ? (
                  <div className="p-5"><PageSkeleton cards={0} /></div>
                ) : (
                  <Table
                    columns={columns} data={filtered} rowKey={(ex) => ex.id} skeletonRows={5} caption="Scheduled examinations"
                    empty={
                      <EmptyState
                        icon={ClipboardCheck}
                        title={exams.length === 0 ? 'No exams scheduled yet' : 'No exams match your filters'}
                        description={exams.length === 0 ? 'Schedule your first unit test, mid-term or final exam to share the dates with students.' : 'Try a different keyword, type, course or status — or clear the filters.'}
                        action={exams.length === 0 ? <Button size="sm" icon={Plus} onClick={openAdd} disabled={courses.length === 0}>Schedule exam</Button> : <Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button>}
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
            <Card className="p-6"><ErrorState title="Couldn’t load performance data" message={performanceApi.error} onRetry={performanceApi.refetch} /></Card>
          ) : performanceApi.loading && !performanceApi.data ? (
            <PageSkeleton cards={2} />
          ) : performance.length === 0 ? (
            <Card className="p-6">
              <EmptyState icon={BarChart3} title="No performance data yet" description="Once exam results are recorded for students, subject-wise averages and top scores will appear here." />
            </Card>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
              <div className="grid gap-5 xl:grid-cols-12">
                <Card className="p-5 sm:p-6 xl:col-span-8">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                    <div>
                      <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Average vs highest score by subject</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400">Marks percentage across all recorded exam results</p>
                    </div>
                  </div>
                  <div className="mt-5 h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={performance} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={4} barCategoryGap="24%">
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                        <XAxis dataKey="subject" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} angle={-16} textAnchor="end" height={58} />
                        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} tickFormatter={(v: number) => `${v}%`} />
                        <Tooltip cursor={{ fill: 'rgba(99,102,241,0.06)' }} content={<ChartTooltip formatter={(v) => `${v}%`} />} />
                        <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} iconType="circle" iconSize={8} />
                        <Bar dataKey="average" name="Average" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={28} />
                        <Bar dataKey="highest" name="Highest" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <div className="space-y-5 xl:col-span-4">
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Trophy className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Strongest subject</p>
                        <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">{bestSubject?.subject ?? '—'}</h3>
                      </div>
                    </div>
                    {bestSubject && (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                        Average <strong className={cn('font-extrabold', scoreTone(bestSubject.average))}>{bestSubject.average}%</strong> with a top score of <strong className="font-extrabold text-slate-800 dark:text-slate-100">{bestSubject.highest}%</strong> across {bestSubject.students} student{bestSubject.students === 1 ? '' : 's'}.
                      </p>
                    )}
                  </Card>
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><Award className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Needs attention</p>
                        <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">{focusSubject?.subject ?? (bestSubject?.subject ?? '—')}</h3>
                      </div>
                    </div>
                    {focusSubject ? (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                        Lowest average at <strong className={cn('font-extrabold', scoreTone(focusSubject.average))}>{focusSubject.average}%</strong>. Consider extra practice sessions or a revision worksheet.
                      </p>
                    ) : (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">Only one subject has recorded results so far — no comparison available yet.</p>
                    )}
                  </Card>
                  <Card className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><GraduationCap className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Overall average</p>
                        <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">{avgScore}%</h3>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${avgScore}%` }} transition={{ duration: 0.7 }} className={cn('h-full rounded-full', avgScore >= 75 ? 'bg-emerald-500' : avgScore >= 60 ? 'bg-brand-500' : 'bg-amber-500')} />
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">Mean of subject averages across {performance.length} subject{performance.length === 1 ? '' : 's'}.</p>
                  </Card>
                </div>
              </div>

              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><ClipboardCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                    <div>
                      <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Subject-wise breakdown</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400">Ranked by average marks percentage</p>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                  {performance.map((p, i) => (
                    <div key={p.subject} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-extrabold text-slate-900 dark:text-white">{p.subject}</p>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold text-white" style={{ backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }}>#{i + 1}</span>
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Average</p>
                          <p className={cn('font-display text-xl font-extrabold leading-none', scoreTone(p.average))}>{p.average}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Highest</p>
                          <p className="font-display text-xl font-extrabold leading-none text-slate-800 dark:text-slate-100">{p.highest}%</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Students</p>
                          <p className="font-display text-xl font-extrabold leading-none text-slate-800 dark:text-slate-100">{p.students}</p>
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
        title="Schedule an exam" description="Set the course, class, date, timing and venue. Results stay hidden until you publish them."
        size="lg" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" form="exam-form" icon={Plus} loading={saving}>{saving ? 'Scheduling…' : 'Schedule exam'}</Button>
          </>
        }
      >
        <form id="exam-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {formError}
            </div>
          )}
          {courses.length === 0 && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              No courses exist yet. Create a course first, then schedule its exams here.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Course" htmlFor="ex-course" error={errors.courseId} required>
              <Select id="ex-course" value={form.courseId} error={Boolean(errors.courseId)} disabled={saving} onChange={(e) => handleCourseChange(e.target.value)}>
                <option value="">Select a course…</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title} ({c.className})</option>)}
              </Select>
            </Field>
            <Field label="Exam type" htmlFor="ex-type" required>
              <Select id="ex-type" value={form.type} disabled={saving} onChange={(e) => setField('type', e.target.value as Exam['type'])}>
                {EXAM_TYPES.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
              </Select>
            </Field>
            <Field label="Exam title" htmlFor="ex-title" error={errors.title} required className="sm:col-span-2">
              <Input id="ex-title" value={form.title} error={Boolean(errors.title)} disabled={saving} onChange={(e) => setField('title', e.target.value)} placeholder="e.g. Unit Test 1 — Data Structures" autoComplete="off" maxLength={100} />
            </Field>
            <Field label="Class / programme" htmlFor="ex-class" error={errors.className} required>
              <Select id="ex-class" value={form.className} error={Boolean(errors.className)} disabled={saving} onChange={(e) => setField('className', e.target.value)}>
                {Array.from(new Set([form.className, ...CLASS_OPTIONS].filter(Boolean))).map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Room / venue" htmlFor="ex-room" error={errors.room} required>
              <Input id="ex-room" value={form.room} error={Boolean(errors.room)} disabled={saving} onChange={(e) => setField('room', e.target.value)} placeholder="e.g. Exam Hall A / Lab 2" autoComplete="off" maxLength={60} />
            </Field>
            <Field label="Exam date" htmlFor="ex-date" error={errors.date} required>
              <Input id="ex-date" type="date" value={form.date} error={Boolean(errors.date)} disabled={saving} onChange={(e) => setField('date', e.target.value)} />
            </Field>
            <Field label="Start time" htmlFor="ex-start" error={errors.startTime} required>
              <Input id="ex-start" type="time" value={form.startTime} error={Boolean(errors.startTime)} disabled={saving} onChange={(e) => setField('startTime', e.target.value)} />
            </Field>
            <Field label="Duration (minutes)" htmlFor="ex-duration" error={errors.durationMinutes} hint="15 – 300 minutes" required>
              <Input id="ex-duration" type="number" min={15} max={300} step={5} value={form.durationMinutes} error={Boolean(errors.durationMinutes)} disabled={saving} onChange={(e) => setField('durationMinutes', e.target.value)} />
            </Field>
            <Field label="Maximum marks" htmlFor="ex-max" error={errors.maxMarks} hint="1 – 200 marks" required>
              <Input id="ex-max" type="number" min={1} max={200} value={form.maxMarks} error={Boolean(errors.maxMarks)} disabled={saving} onChange={(e) => setField('maxMarks', e.target.value)} />
            </Field>
          </div>
          {form.startTime && Number(form.durationMinutes) >= 15 && Number(form.durationMinutes) <= 300 && (
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
              <Clock className="mt-px h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
              The exam will run from <strong className="font-bold text-slate-700 dark:text-slate-200">{formatClock(form.startTime)}</strong> to <strong className="font-bold text-slate-700 dark:text-slate-200">{endTimeLabel(form.startTime, Number(form.durationMinutes))}</strong> on {form.date ? formatDate(form.date) : '—'}. Students enrolled in the selected course will see it in their Exams tab.
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
