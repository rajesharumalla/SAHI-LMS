import { useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle, Award, CheckCircle2, ClipboardCheck, Clock, FileText, Filter, Paperclip, RefreshCw, Search,
  Send, Users, X, AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  gradeAssignment, listAssignments, type AssignmentWithCourse,
} from '../../services/assignmentService';
import type { AssignmentStatus } from '../../types';
import { ASSIGNMENT_STATUS_META, gradeLetter } from '../../lib/assignmentMeta';
import { courseIconFor } from '../../lib/courseVisuals';
import {
  COURSE_GRADIENTS, cn, formatDate, formatDateTime, timeAgo,
} from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { GradingFlow } from '../../components/learning/GradingFlow';
import { Modal } from '../../components/ui/Modal';
import { Table, type Column } from '../../components/ui/Table';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';

const PAGE_SIZE = 8;

type FilterId = 'all' | AssignmentStatus;

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'submitted', label: 'Needs grading' },
  { id: 'graded', label: 'Graded' },
  { id: 'pending', label: 'Awaiting submission' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'all', label: 'All' },
];

interface GradeForm {
  marks: string;
  feedback: string;
}

function validateGrade(form: GradeForm, maxMarks: number): Partial<Record<keyof GradeForm, string>> {
  const e: Partial<Record<keyof GradeForm, string>> = {};
  const marks = Number(form.marks);
  if (form.marks.trim() === '' || !Number.isFinite(marks)) e.marks = tr('Enter the marks obtained.');
  else if (marks < 0 || marks > maxMarks) e.marks = tr('Marks must be between 0 and {0}.', maxMarks);
  if (form.feedback.trim().length < 5) e.feedback = tr('Please add short feedback (at least 5 characters).');
  return e;
}

/** Teacher → Assignments: review student submissions and record marks with feedback. */
export default function TeacherAssignments() {
  useDocumentTitle('Assignments & Grading');
  const { user, toast } = useApp();
  const teacherId = user?.linkedId ?? 't1';

  const { data, loading, error, refetch } = useApi<AssignmentWithCourse[]>(() => listAssignments({ teacherId }), [teacherId]);
  const assignments = useMemo(() => data ?? [], [data]);

  const [searchParams] = useSearchParams();
  const searchFromLink = searchParams.get('search') ?? '';
  const [filter, setFilter] = useState<FilterId>(() => searchParams.has('search') ? 'all' : 'submitted');
  const [search, setSearch] = useState(searchFromLink);
  const [courseFilter, setCourseFilter] = useState('');
  const [page, setPage] = useState(1);

  const [gradeTarget, setGradeTarget] = useState<AssignmentWithCourse | null>(null);
  const [form, setForm] = useState<GradeForm>({ marks: '', feedback: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof GradeForm, string>>>({});
  const [gradeError, setGradeError] = useState('');
  const [grading, setGrading] = useState(false);

  useEffect(() => {
    setSearch(searchFromLink);
    if (searchFromLink) setFilter('all');
    setCourseFilter('');
  }, [searchFromLink]);

  // Reset to page 1 whenever the filter set changes.
  useEffect(() => { setPage(1); }, [filter, search, courseFilter]);

  // Keep the modal in sync if the underlying record refreshes while it is open.
  useEffect(() => {
    if (!gradeTarget || !data) return;
    const fresh = data.find((a) => a.id === gradeTarget.id);
    if (fresh) setGradeTarget(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const counts = useMemo(() => ({
    all: assignments.length,
    pending: assignments.filter((a) => a.status === 'pending').length,
    submitted: assignments.filter((a) => a.status === 'submitted').length,
    graded: assignments.filter((a) => a.status === 'graded').length,
    overdue: assignments.filter((a) => a.status === 'overdue').length,
  }), [assignments]);

  const courseOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string }>();
    assignments.forEach((a) => { if (!map.has(a.courseId)) map.set(a.courseId, { id: a.courseId, label: `${a.courseCode} · ${a.courseTitle}` }); });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [assignments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = assignments.filter((a) => {
      const matchStatus = filter === 'all' || a.status === filter;
      const matchCourse = !courseFilter || a.courseId === courseFilter;
      const matchQ = !q || a.title.toLowerCase().includes(q) || (a.studentName ?? '').toLowerCase().includes(q)
        || (a.studentRollNo ?? '').toLowerCase().includes(q) || a.courseTitle.toLowerCase().includes(q);
      return matchStatus && matchCourse && matchQ;
    });
    if (filter !== 'submitted') return rows;
    // Oldest submissions first so nothing waits too long.
    return [...rows].sort((a, b) => (a.submittedAt ?? a.dueDate).localeCompare(b.submittedAt ?? b.dueDate));
  }, [assignments, filter, courseFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const hasFilters = Boolean(search || courseFilter || filter !== 'submitted');

  const clearFilters = () => { setSearch(''); setCourseFilter(''); setFilter('all'); };

  const openGrade = (a: AssignmentWithCourse) => {
    setGradeTarget(a);
    setForm({ marks: a.grade ? String(a.grade.marksObtained) : '', feedback: a.grade?.feedback ?? '' });
    setErrors({});
    setGradeError('');
  };

  const setField = <K extends keyof GradeForm>(key: K, value: GradeForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (gradeError) setGradeError('');
  };

  const handleSaveGrade = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!gradeTarget) return;
    const errs = validateGrade(form, gradeTarget.maxMarks);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setGrading(true);
    setGradeError('');
    try {
      const graded = await gradeAssignment(gradeTarget.id, Number(form.marks), form.feedback, user?.name ?? 'Faculty');
      await refetch();
      toast(tr('Marks saved'), {
        description: tr('{0} scored {1}/{2} on “{3}”.', graded.studentName ?? tr('The student'), graded.grade?.marksObtained, graded.maxMarks, graded.title),
        variant: 'success',
      });
      setGradeTarget(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The grade could not be saved. Please try again.';
      setGradeError(message);
      toast(tr('Could not save grade'), { description: message, variant: 'error' });
    } finally {
      setGrading(false);
    }
  };

  const columns: Array<Column<AssignmentWithCourse>> = [
    {
      key: 'assignment', header: tr('Assignment'),
      render: (a) => {
        const Icon = courseIconFor(a.courseIcon);
        return (
          <div className="flex items-start gap-3">
            <span className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[a.courseColor] ?? COURSE_GRADIENTS.indigo)}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">{a.title}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{a.courseTitle} · {a.courseCode}</p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300"><Clock className="h-3 w-3" aria-hidden="true" />{' '}{tr('Due {0}', formatDate(a.dueDate))}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'student', header: tr('Student'),
      render: (a) => (
        <div className="flex items-center gap-2">
          <Avatar name={a.studentName ?? 'Student'} color={a.studentAvatarColor ?? 'indigo'} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{a.studentName ?? tr('Student')}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{a.studentRollNo ?? '—'} · {a.className}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'submission', header: tr('Submission'),
      render: (a) => {
        if (!a.submission) {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Not submitted yet')}</span>
          );
        }
        return (
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              <Paperclip className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" /> {a.submission.fileName}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('{0} · {1} MB', timeAgo(a.submission.submittedAt), (a.submission.sizeKb / 1024).toFixed(2))}{a.submission.late ? <Badge variant="rose" className="ml-1.5">{tr('Late')}</Badge> : null}
            </p>
          </div>
        );
      },
    },
    {
      key: 'status', header: tr('Status'), align: 'center',
      render: (a) => {
        const meta = ASSIGNMENT_STATUS_META[a.status];
        return <Badge variant={meta.variant} icon={meta.icon}>{tr(meta.label)}</Badge>;
      },
    },
    {
      key: 'score', header: tr('Score'), align: 'right',
      render: (a) => {
        if (a.status !== 'graded' || !a.grade) {
          return <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('out of {0}', a.maxMarks)}</span>;
        }
        const pct = Math.round((a.grade.marksObtained / a.maxMarks) * 100);
        return (
          <div>
            <p className={cn('text-sm font-semibold tabular-nums', pct >= 75 ? 'text-emerald-700 dark:text-emerald-400' : pct >= 50 ? 'text-brand-600 dark:text-brand-300' : 'text-amber-600 dark:text-amber-400')}>
              {a.grade.marksObtained}<span className="text-xs font-medium text-slate-600 dark:text-slate-300"> / {a.maxMarks}</span>
            </p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{pct}% · {gradeLetter(pct)}</p>
          </div>
        );
      },
    },
    {
      key: 'actions', header: '', align: 'right',
      render: (a) => {
        if (a.status === 'submitted') {
          return <Button size="xs" icon={ClipboardCheck} onClick={() => openGrade(a)}>{tr('Grade')}</Button>;
        }
        if (a.status === 'graded') {
          return <Button size="xs" variant="outline" icon={Award} onClick={() => openGrade(a)}>{tr('Review')}</Button>;
        }
        return <span className="text-xs font-medium text-slate-600 dark:text-slate-300">—</span>;
      },
    },
  ];

  if (error && !data) {
    return (
      <div>
        <PageHeader title={tr('Assignments & Grading')} description={tr('Review student submissions and record marks with feedback.')} />
        <Card className="p-6"><ErrorState title={tr('Couldn’t load assignments')} message={error} onRetry={refetch} /></Card>
      </div>
    );
  }

  const targetPct = gradeTarget && form.marks.trim() !== '' && Number.isFinite(Number(form.marks)) && gradeTarget.maxMarks > 0
    ? Math.max(0, Math.min(100, Math.round((Number(form.marks) / gradeTarget.maxMarks) * 100)))
    : null;

  return (
    <div>
      <PageHeader
        title={tr('Assignments & Grading')}
        description={tr('Review what your students have submitted, record marks and leave feedback. Oldest submissions come first.')}
      />

      {/* Status flow: doubles as the summary and the status filter */}
      <GradingFlow owner={teacherId} assignments={data} counts={counts} selected={filter} onSelect={(id) => setFilter(id as FilterId)} />

      {/* Toolbar */}
      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto" role="group" aria-label={tr('Filter assignments by status')}>
            {FILTERS.map((f) => (
              <button
                key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}
                className={cn(
                  'focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition',
                  filter === f.id
                    ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                )}
              >
                {tr(f.label)}
                <span className={cn('rounded-full px-1.5 py-0.5 text-xs font-semibold leading-none', filter === f.id ? 'bg-white text-brand-800 dark:bg-slate-900 dark:text-brand-100' : 'bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-300')}>
                  {counts[f.id]}
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:w-[240px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('Search student or assignment…')} aria-label={tr('Search assignments')} className="input-base pl-10" />
            </div>
            <Select aria-label={tr('Filter by course')} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="sm:w-[190px]">
              <option value="">{tr('All courses')}</option>
              {courseOptions.map((c) => <option key={c.id} value={c.id}>{tr(c.label)}</option>)}
            </Select>
            {hasFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>{tr('Clear')}</Button>}
          </div>
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}{tr('of {0} assignment{1}', assignments.length, assignments.length === 1 ? '' : 's')}{filter === 'submitted' && filtered.length > 0 ? tr(', oldest submissions first') : ''}
            {loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
          </p>
        )}
      </Card>

      {/* Table */}
      <Card className="mt-5 overflow-hidden">
        {loading && !data ? (
          <div className="p-5"><PageSkeleton cards={0} /></div>
        ) : (
          <Table
            columns={columns} data={paged} rowKey={(a) => a.id} skeletonRows={6} caption={tr('Assignments for grading')}
            empty={
              <EmptyState
                icon={filter === 'submitted' ? CheckCircle2 : ClipboardCheck}
                title={filter === 'submitted' && counts.submitted === 0 && !search && !courseFilter ? tr('Nothing to grade right now') : tr('No assignments found')}
                description={filter === 'submitted' && counts.submitted === 0 && !search && !courseFilter
                  ? tr('Every submission has been graded. New submissions will appear here automatically.')
                  : tr('No assignment matches the current status, course or search term. Try clearing the filters.')}
                action={<Button size="sm" variant="outline" onClick={clearFilters}>{tr('Show all assignments')}</Button>}
              />
            }
          />
        )}
        {filtered.length > PAGE_SIZE && (
          <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <Pagination page={safePage} totalPages={totalPages} total={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </div>
        )}
      </Card>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        <FileText className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr('Students see their marks and feedback the moment you save them. Re-opening a graded assignment lets you revise the marks or comment.')}</p>

      {/* ------------------------------- Grade modal ------------------------------ */}
      <Modal
        open={Boolean(gradeTarget)}
        onClose={() => { if (!grading) setGradeTarget(null); }}
        title={gradeTarget?.grade ? tr('Review grade') : tr('Grade submission')}
        description={gradeTarget ? `${gradeTarget.title} · ${gradeTarget.courseTitle}` : undefined}
        size="lg"
        closeOnBackdrop={!grading}
        footer={
          gradeTarget?.submission ? (
            <>
              <Button variant="outline" onClick={() => setGradeTarget(null)} disabled={grading}>{tr('Cancel')}</Button>
              <Button type="submit" form="grade-form" icon={Send} loading={grading}>{grading ? tr('Saving…') : gradeTarget.grade ? tr('Update grade') : tr('Save grade')}</Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setGradeTarget(null)}>{tr('Close')}</Button>
          )
        }
      >
        {gradeTarget && (
          <div className="space-y-4">
            {/* Student + assignment */}
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <Avatar name={gradeTarget.studentName ?? 'Student'} color={gradeTarget.studentAvatarColor ?? 'indigo'} size="md" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-slate-900 dark:text-white">{gradeTarget.studentName ?? tr('Student')}</p>
                <p className="break-words text-xs text-slate-500 dark:text-slate-300">
                  {gradeTarget.studentRollNo ?? '—'} · {gradeTarget.className} · {gradeTarget.courseCode}
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-center dark:bg-slate-900">
                <p className="font-display text-lg font-semibold leading-none text-brand-600 dark:text-brand-300">{gradeTarget.maxMarks}</p>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Max marks')}</p>
              </div>
            </div>

            {/* Brief */}
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Assignment brief')}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{gradeTarget.description}</p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{tr('Due {0}', formatDateTime(gradeTarget.dueDate))}</p>
            </div>

            {/* Submission */}
            {gradeTarget.submission ? (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 dark:bg-slate-900 dark:text-brand-300"><Paperclip className="h-4 w-4" aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{gradeTarget.submission.fileName}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} MB · submitted {1}{2}', (gradeTarget.submission.sizeKb / 1024).toFixed(2), timeAgo(gradeTarget.submission.submittedAt), gradeTarget.submission.late ? tr(' · late') : '')}</p>
                  </div>
                  {gradeTarget.submission.late && <Badge variant="rose">{tr('Late submission')}</Badge>}
                </div>
                <div className="px-4 py-3">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Student’s note')}</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {gradeTarget.submission.note || tr('No note was attached with this submission.')}
                  </p>
                </div>
              </div>
            ) : (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{tr('No submission has been uploaded yet, so this assignment cannot be graded until the student submits it.')}</p>
            )}

            {/* Grade form */}
            {gradeTarget.submission && (
              <form id="grade-form" onSubmit={handleSaveGrade} noValidate className="space-y-4">
                {gradeError && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                    <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(gradeError)}
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                  <Field label={tr('Marks obtained')} htmlFor="grade-marks" error={errors.marks} hint={`0 – ${gradeTarget.maxMarks}`} required>
                    <Input
                      id="grade-marks" type="number" inputMode="decimal" min={0} max={gradeTarget.maxMarks} step="0.5"
                      value={form.marks} error={Boolean(errors.marks)} disabled={grading}
                      onChange={(e) => setField('marks', e.target.value)} placeholder={tr('Out of {0}', gradeTarget.maxMarks)}
                    />
                  </Field>
                  <div>
                    <p className="label-base">{tr('Quick fill')}</p>
                    <div className="flex flex-wrap gap-2">
                      {[100, 90, 75, 60, 50, 0].map((pct) => {
                        const value = Math.round(((gradeTarget.maxMarks * pct) / 100) * 2) / 2;
                        const active = targetPct === pct;
                        return (
                          <button
                            key={pct} type="button" disabled={grading} onClick={() => setField('marks', String(value))}
                            className={cn(
                              'focus-ring rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
                              active ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/30 dark:text-brand-50' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                            )}
                          >
                            {pct}% · {value}
                          </button>
                        );
                      })}
                      {targetPct !== null && (
                        <span className="inline-flex items-center rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{tr('{0}% · Grade {1}', targetPct, gradeLetter(targetPct))}</span>
                      )}
                    </div>
                  </div>
                </div>
                <Field label={tr('Feedback for the student')} htmlFor="grade-feedback" error={errors.feedback} hint={tr('{0} characters · minimum 5', form.feedback.trim().length)} required>
                  <Textarea
                    id="grade-feedback" rows={3} value={form.feedback} error={Boolean(errors.feedback)} disabled={grading}
                    onChange={(e) => setField('feedback', e.target.value)}
                    placeholder={tr('What went well? What could be improved in the next submission?')}
                  />
                </Field>
                {gradeTarget.grade && (
                  <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
                    <Users className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />{tr('Last graded {0} by {1}.', timeAgo(gradeTarget.grade.gradedAt), gradeTarget.grade.gradedBy)}</p>
                )}
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
