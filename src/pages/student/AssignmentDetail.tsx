import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, Award, CalendarClock, CheckCircle2, Clock, CloudUpload, ExternalLink, FileCheck2, FileText, Hourglass, Info, ListChecks, Send, ShieldCheck, Trash2, Upload, UserRound, X, Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useCountdown } from '../../hooks/useCountdown';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getAssignmentById, submitAssignment, type AssignmentWithCourse } from '../../services/assignmentService';
import { ASSIGNMENT_STATUS_META, gradeLetter } from '../../lib/assignmentMeta';
import { COURSE_GRADIENTS, cn, formatDate, formatDateTime, timeAgo } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { AssignmentFlow } from '../../components/learning/AssignmentFlow';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Countdown } from '../../components/ui/Countdown';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { tr } from '../../lib/tr';

interface PickedFile {
  name: string;
  sizeKb: number;
  /** True when the demo sample generator created the file instead of a real upload. */
  sample?: boolean;
}

const SAMPLE_NAMES: Record<string, string> = {
  '.py': 'linked-list-solution.py',
  '.pdf': 'assignment-submission.pdf',
  '.docx': 'assignment-writeup.docx',
  '.zip': 'project-submission.zip',
  '.txt': 'notes.txt',
  '.jpg': 'scanned-pages.jpg',
  '.png': 'scanned-pages.png',
};

function formatSize(kb: number): string {
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${Math.round(kb)} KB`;
}

/** Assignment detail — submission workspace with mock dropzone, live deadline, late warnings and grading view. */
export default function StudentAssignmentDetail() {
  const { assignmentId = '' } = useParams();
  const navigate = useNavigate();
  const { user, t, toast } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data: assignment, loading, error, refetch, setData } = useApi(
    () => getAssignmentById(assignmentId, studentId),
    [assignmentId, studentId],
  );

  useDocumentTitle(assignment ? assignment.title : 'Assignment');

  const deadline = useCountdown(assignment?.dueDate ?? 0);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [note, setNote] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseFileRef = useRef<HTMLButtonElement>(null);

  // Reset the draft whenever we open a different assignment.
  useEffect(() => {
    setFile(null);
    setNote('');
    setFileError(null);
    setDragActive(false);
    setConfirmOpen(false);
  }, [assignmentId]);

  const isLate = deadline.isPast;
  const canSubmit = assignment ? assignment.status === 'pending' || assignment.status === 'overdue' : false;

  const acceptAttr = useMemo(() => (assignment ? assignment.fileTypes.join(',') : ''), [assignment]);

  const validateFile = (name: string, sizeKb: number): string | null => {
    if (!assignment) return null;
    const ext = `.${name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!name.includes('.') || !assignment.fileTypes.includes(ext)) {
      return `This assignment accepts only ${assignment.fileTypes.join(', ')} files. You selected “${name}”.`;
    }
    if (sizeKb <= 0) return 'That file looks empty. Please choose a file with content.';
    if (sizeKb > assignment.maxFileSizeMb * 1024) {
      return `“${name}” is ${formatSize(sizeKb)}. The maximum allowed size is ${assignment.maxFileSizeMb} MB.`;
    }
    return null;
  };

  const applyPicked = (picked: PickedFile) => {
    const problem = validateFile(picked.name, picked.sizeKb);
    if (problem) {
      setFileError(problem);
      setFile(null);
      return;
    }
    setFileError(null);
    setFile(picked);
  };

  const handleRealFile = (realFile: File | null | undefined) => {
    if (!realFile) return;
    applyPicked({ name: realFile.name, sizeKb: realFile.size / 1024 });
  };

  const fillSample = () => {
    if (!assignment) return;
    const ext = assignment.fileTypes[0] ?? '.pdf';
    const base = SAMPLE_NAMES[ext] ?? `assignment-${assignment.id}-submission${ext}`;
    // Deterministic-but-varied size so the demo feels real yet stays within limits.
    const sizeKb = Math.min(assignment.maxFileSizeMb * 1024, 180 + ((assignment.title.length * 37) % 620));
    applyPicked({ name: base, sizeKb, sample: true });
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) handleRealFile(dropped);
    else toast(tr('Nothing dropped'), { description: tr('Drop a single file that matches the accepted types.'), variant: 'warning' });
  };

  const openConfirm = () => {
    if (!file) {
      setFileError(tr('Please attach your work before submitting.'));
      chooseFileRef.current?.focus();
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (!file || !assignment || submitting) return;
    setSubmitting(true);
    try {
      const updated: AssignmentWithCourse = await submitAssignment(assignment.id, studentId, {
        fileName: file.name,
        sizeKb: file.sizeKb,
        note,
      });
      setData(updated);
      setConfirmOpen(false);
      setFile(null);
      setNote('');
      toast(updated.submission?.late ? tr('Submitted, marked late') : tr('Assignment submitted'), {
        description: updated.submission?.late
          ? tr('Your work was received after the deadline and flagged as late for your teacher.')
          : tr('“{0}” was sent to {1}. You’ll be notified once it’s graded.', file.name, updated.teacherName),
        variant: updated.submission?.late ? 'warning' : 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not submit your assignment. Please try again.';
      setConfirmOpen(false);
      setFileError(message);
      toast(tr('Submission failed'), { description: message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !assignment) return <PageSkeleton cards={3} />;

  if (error || !assignment) {
    return (
      <Card className="p-6">
        <ErrorState
          title={tr('Couldn’t open this assignment')}
          message={error ?? tr('This assignment may have been removed or isn’t assigned to you.')}
          onRetry={refetch}
        />
        <div className="flex justify-center gap-2 pb-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/student/assignments')}>{tr('Back to assignments')}</Button>
        </div>
      </Card>
    );
  }

  const a = assignment;
  const statusMeta = ASSIGNMENT_STATUS_META[a.status];
  const Icon = courseIconFor(a.courseIcon);
  const gradient = COURSE_GRADIENTS[a.courseColor] ?? COURSE_GRADIENTS.indigo;
  const gradePercent = a.grade ? Math.round((a.grade.marksObtained / a.maxMarks) * 100) : 0;
  const submittedDueLate = a.submission?.late;

  return (
    <div>
      {/* Breadcrumb */}
      <nav aria-label={tr('Breadcrumb')} className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <Link to="/student/assignments" className="focus-ring rounded transition hover:text-brand-600 dark:hover:text-brand-300">{t('navAssignments')}</Link>
        <span aria-hidden="true">/</span>
        <span>{a.courseCode}</span>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-slate-700 dark:text-slate-200" aria-current="page">{a.title}</span>
      </nav>

      <Link
        to="/student/assignments"
        className="focus-ring mb-4 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-slate-600 transition hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-300"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />{' '}{tr('Back to assignments')}</Link>

      {/* Header card */}
      <section className="relative mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900" aria-labelledby="assignment-title">
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <span className={cn('hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl sm:flex', gradient)}>
                <Icon className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusMeta.variant} icon={statusMeta.icon} size="md">{tr(statusMeta.label)}</Badge>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{a.courseCode} · {a.courseTitle}</span>
                </div>
                <h1 id="assignment-title" className="mt-3 font-display text-2xl font-semibold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-[28px]">{a.title}</h1>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {a.teacherName}</span>
                  <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Due {0} at {1}', formatDate(a.dueDate), formatDateTime(a.dueDate).split(', ')[1])}</span>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <div className="rounded-xl bg-slate-50 px-4 py-2 text-center dark:bg-slate-800/60">
                <p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{a.maxMarks}</p>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Max marks')}</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-2 text-center dark:bg-slate-800/60">
                <p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{a.timeLimitMinutes}<span className="text-xs font-medium text-slate-600 dark:text-slate-300">{' '}{tr('min')}</span></p>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Time limit')}</p>
              </div>
              <Link
                to={`/student/courses/${a.courseId}`}
                className="focus-ring inline-flex items-center gap-1.5 self-stretch rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-brand-600 transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:text-brand-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10"
              >{tr('View course')}{' '}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <AssignmentFlow assignment={a} className="mb-5" />

      <div id="assignment-work" className="grid scroll-mt-24 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ------------------------------ Main column ------------------------------ */}
        <div className="min-w-0 space-y-5">
          <AnimatePresence mode="wait">
            {/* Pending / overdue → submission workspace */}
            {canSubmit && (
              <motion.div key="submit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Submit your work')}</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Upload one file, add an optional note and confirm.')}</p>
                      </div>
                    </div>
                    {isLate && (
                      <Badge variant="rose" icon={AlertTriangle} size="md">{tr('Deadline passed')}</Badge>
                    )}
                  </div>

                  <div className="space-y-5 p-5 sm:p-6">
                    {/* Countdown */}
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">
                          <Hourglass className="h-3.5 w-3.5" aria-hidden="true" /> {isLate ? tr('Overdue by') : tr('Time remaining')}
                        </p>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Deadline:')}{' '}<span className="font-semibold text-slate-700 dark:text-slate-200">{formatDate(a.dueDate)}, {formatDateTime(a.dueDate).split(', ')[1]}</span>
                        </span>
                      </div>
                      <Countdown dueDate={a.dueDate} variant="boxes" tone={isLate ? 'rose' : deadline.totalMs < 24 * 3600 * 1000 ? 'amber' : 'indigo'} />
                    </div>

                    {/* Late warning */}
                    <AnimatePresence>
                      {isLate && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 dark:border-rose-500/25 dark:bg-rose-500/10">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300" aria-hidden="true" />
                            <div className="text-sm leading-relaxed text-rose-700 dark:text-rose-200">
                              <p className="font-semibold">{tr('This assignment is past its deadline.')}</p>
                              <p className="mt-0.5">{tr('You can still submit, but your submission will be flagged as')}{' '}<strong>{tr('late')}</strong>{' '}{tr('and your teacher may apply a late penalty. Submit as early as possible.')}</p>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Dropzone */}
                    <div>
                      <p className="label-base">{tr('Your submission')}</p>
                      <input
                        ref={inputRef}
                        id="assignment-file"
                        type="file"
                        accept={acceptAttr}
                        aria-label={tr('Assignment file')}
                        hidden
                        onChange={(e) => { handleRealFile(e.target.files?.[0]); e.target.value = ''; }}
                      />

                      {!file ? (
                        <div
                          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                          onDragLeave={() => setDragActive(false)}
                          onDrop={onDrop}
                          className={cn(
                            'mt-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition',
                            dragActive
                              ? 'border-brand-500 bg-brand-50/80 dark:border-brand-400 dark:bg-brand-500/10'
                              : fileError
                                ? 'border-rose-300 bg-rose-50/50 hover:border-rose-400 dark:border-rose-500/40 dark:bg-rose-500/5'
                                : 'border-slate-300 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-brand-500/50 dark:hover:bg-brand-500/5',
                          )}
                        >
                          <motion.span
                            animate={{ y: dragActive ? -6 : 0, scale: dragActive ? 1.08 : 1 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                            className={cn(
                              'flex h-14 w-14 items-center justify-center rounded-2xl',
                              dragActive ? 'bg-brand-600 text-white' : 'bg-white text-brand-600 dark:bg-slate-800 dark:text-brand-300',
                            )}
                          >
                            <CloudUpload className="h-7 w-7" aria-hidden="true" />
                          </motion.span>
                          <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">
                            {dragActive ? tr('Drop your file to attach it') : tr('Drag & drop your file here, or click to browse')}
                          </p>
                          <p id="upload-rules" className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('Accepted:')}{' '}<span className="font-medium text-slate-700 dark:text-slate-200">{a.fileTypes.join(', ')}</span>{' '}{tr('· Max size {0} MB', a.maxFileSizeMb)}</p>
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            <button ref={chooseFileRef} type="button" onClick={() => inputRef.current?.click()} aria-describedby="upload-rules" className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-brand-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700">
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Choose file')}</button>
                            <button
                              type="button"
                              onClick={fillSample}
                              className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-semibold text-saffron-700 ring-1 ring-orange-200 transition hover:bg-orange-100 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30 dark:hover:bg-orange-500/25"
                            >
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Use a sample file')}</button>
                          </div>
                        </div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                          className="mt-1 flex items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10"
                        >
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 dark:bg-slate-800 dark:text-emerald-300">
                            <FileText className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{file.name}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-300">
                              <span>{formatSize(file.sizeKb)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Ready to submit')}</span>
                              {file.sample && <Badge variant="orange">{tr('Demo sample')}</Badge>}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button" onClick={() => inputRef.current?.click()}
                              className="focus-ring rounded-lg px-3 py-1.5 text-sm font-medium text-brand-600 transition hover:bg-white dark:text-brand-300 dark:hover:bg-slate-800"
                            >{tr('Replace')}</button>
                            <button
                              type="button" onClick={() => { setFile(null); setFileError(null); }}
                              aria-label={tr('Remove {0}', file.name)}
                              className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </motion.div>
                      )}

                      {fileError && (
                        <p role="alert" className="mt-3 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(fileError)}
                        </p>
                      )}
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{tr('Mock upload: files are never sent anywhere. Only the file name and size are stored in your browser to simulate submission.')}</p>
                    </div>

                    {/* Note */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label htmlFor="submission-note" className="mb-0 block text-sm font-medium text-slate-700 dark:text-slate-200">{tr('Note for your teacher')}{' '}<span className="font-normal text-slate-600 dark:text-slate-300">{tr('(optional)')}</span>
                        </label>
                        <span className={cn('text-xs font-medium tabular-nums', note.length > 280 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-600 dark:text-slate-300')}>{note.length}/300</span>
                      </div>
                      <textarea
                        id="submission-note"
                        rows={3}
                        maxLength={300}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={tr('Anything your teacher should know about this submission? e.g. “Used recursion for the reverse function, explained in comments.”')}
                        className="input-base resize-y leading-relaxed"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center">
                      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />{tr('Double-check your file before submitting, graded work can’t be resubmitted.')}</p>
                      <Button
                        size="lg"
                        icon={Send}
                        onClick={openConfirm}
                        disabled={!file}
                        variant={isLate ? 'danger' : 'primary'}
                        className="shrink-0"
                      >
                        {isLate ? tr('Submit late work') : tr('Submit assignment')}
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            {/* Submitted → awaiting grade */}
            {a.status === 'submitted' && a.submission && (
              <motion.div key="submitted" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Submission received')}</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Turned in {0} · awaiting evaluation', timeAgo(a.submission.submittedAt))}</p>
                      </div>
                    </div>
                    {submittedDueLate ? <Badge variant="rose" icon={AlertTriangle} size="md">{tr('Submitted late')}</Badge> : <Badge variant="sky" icon={CheckCircle2} size="md">{tr('On time')}</Badge>}
                  </div>
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col items-center rounded-2xl bg-slate-50 px-5 py-7 text-center dark:bg-slate-800">
                      <motion.span
                        initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.05 }}
                        className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-emerald-700 dark:text-emerald-300 shadow-card dark:bg-slate-800"
                      >
                        <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
                      </motion.span>
                      <p className="mt-4 font-display text-xl font-semibold text-slate-900 dark:text-white">{tr('Your work has been submitted')}</p>
                      <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-300">{tr('{0} will review your submission and share marks with feedback. You’ll see them here and in your notifications.', a.teacherName)}</p>
                    </div>

                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                        <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('File submitted')}</dt>
                        <dd className="mt-2 flex items-center gap-2">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-rose-700 dark:text-rose-300 dark:bg-slate-800"><FileText className="h-4 w-4" aria-hidden="true" /></span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{a.submission.fileName}</span>
                            <span className="text-xs text-slate-600 dark:text-slate-300">{formatSize(a.submission.sizeKb)}</span>
                          </span>
                        </dd>
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                        <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Submitted on')}</dt>
                        <dd className="mt-2">
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{formatDate(a.submission.submittedAt)}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">{formatDateTime(a.submission.submittedAt)}</p>
                        </dd>
                      </div>
                      {a.submission.note && (
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:col-span-2">
                          <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Your note to the teacher')}</dt>
                          <dd className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">“{a.submission.note}”</dd>
                        </div>
                      )}
                    </dl>

                    <div className="mt-5 flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span><strong>{tr('Status:')}</strong>{' '}{tr('Under review. Grades usually appear within 3–5 working days of the deadline.')}</span>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            {/* Graded → result */}
            {a.status === 'graded' && a.grade && (
              <motion.div key="graded" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Result & feedback')}</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Graded {0} · {1}', timeAgo(a.grade.gradedAt), a.grade.gradedBy)}</p>
                      </div>
                    </div>
                    <Badge variant="emerald" icon={CheckCircle2} size="md">{tr('Graded')}</Badge>
                  </div>

                  <div className="p-5 sm:p-6">
                    <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
                      {/* Score ring */}
                      <div
                        className="relative mx-auto flex h-[148px] w-[148px] items-center justify-center rounded-full"
                        style={{ background: `conic-gradient(#2fa57d ${gradePercent * 3.6}deg, var(--chart-grid) 0deg)` }}
                        role="img"
                        aria-label={tr('Scored {0} out of {1}, {2} percent', a.grade.marksObtained, a.maxMarks, gradePercent)}
                      >
                        <div className="flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full bg-white dark:bg-slate-900">
                          <span className="font-display text-[34px] font-semibold leading-none text-slate-900 dark:text-white">{a.grade.marksObtained}<span className="text-base font-semibold text-slate-600 dark:text-slate-300">/{a.maxMarks}</span></span>
                          <span className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{gradePercent}%</span>
                        </div>
                      </div>

                      <div className="text-center sm:text-left">
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Your grade')}</p>
                        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                          <span className="rounded-xl bg-emerald-100 dark:bg-emerald-500/25 px-4 py-1.5 font-display text-xl font-semibold text-slate-800 dark:text-white">{gradeLetter(gradePercent)}</span>
                          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                            {gradePercent >= 75 ? tr('Distinction') : gradePercent >= 60 ? tr('First class') : gradePercent >= 33 ? tr('Pass') : tr('Below pass marks')}
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-300">{tr('You scored')}{' '}<strong className="text-slate-800 dark:text-slate-100">{tr('{0} out of {1}', a.grade.marksObtained, a.maxMarks)}</strong>{' '}{tr('marks.{0}', gradePercent >= 80 ? tr(' Keep up the consistent effort.') : tr(' Review the feedback below and revisit the related lessons before the next assessment.'))}</p>
                      </div>
                    </div>

                    {/* Feedback */}
                    <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50/60 p-4 dark:border-brand-500/25 dark:bg-brand-500/10 sm:p-5">
                      <div className="flex items-center gap-2">
                        <Avatar name={a.teacherName} color="indigo" size="xs" />
                        <p className="text-xs font-semibold text-brand-800 dark:text-brand-200">{tr('{0} · Teacher’s feedback', a.grade.gradedBy)}</p>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">“{a.grade.feedback}”</p>
                    </div>

                    {/* Submission meta */}
                    {a.submission && (
                      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                          <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Your submission')}</dt>
                          <dd className="mt-1.5 flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                            <FileText className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-300" aria-hidden="true" />
                            <span className="truncate">{a.submission.fileName}</span>
                            <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-300">{formatSize(a.submission.sizeKb)}</span>
                          </dd>
                          <dd className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('Submitted {0}', formatDateTime(a.submission.submittedAt))}{' '}{a.submission.late && <span className="font-medium text-rose-600 dark:text-rose-400">{tr('· late')}</span>}</dd>
                        </div>
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                          <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Graded on')}</dt>
                          <dd className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">{formatDate(a.grade.gradedAt)}</dd>
                          <dd className="mt-1 text-xs text-slate-500 dark:text-slate-300">{formatDateTime(a.grade.gradedAt)}</dd>
                        </div>
                      </dl>
                    )}
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Overview + instructions (main, visible on all screens) */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('About this assignment')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Posted {0} · {1}', timeAgo(a.createdAt), a.className)}</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{a.description}</p>

            <h3 className="mt-6 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <ListChecks className="h-4 w-4 text-saffron-500" aria-hidden="true" />{' '}{tr('Instructions')}</h3>
            <ol className="mt-3 space-y-2">
              {a.instructions.map((step, index) => (
                <li key={step} className="flex items-start gap-3 rounded-xl bg-slate-50/70 px-4 py-2 text-sm leading-relaxed text-slate-700 dark:bg-slate-900/40 dark:text-slate-200">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-medium text-brand-600 dark:bg-slate-800 dark:text-brand-300">{index + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* ------------------------------- Sidebar -------------------------------- */}
        <aside aria-label={tr('Assignment details')} className="space-y-5 xl:sticky xl:top-[88px] xl:self-start">
          {/* Deadline card */}
          <Card className="overflow-hidden">
            <div className={cn('flex items-center gap-3 px-5 py-4 text-slate-800 dark:text-white', canSubmit ? (isLate ? 'paper paper-rose' : 'paper') : a.status === 'graded' ? 'paper' : 'paper')}>
              <CalendarClock className="h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{canSubmit ? (isLate ? tr('Deadline passed') : tr('Submission open')) : a.status === 'graded' ? tr('Completed') : tr('Submitted')}</p>
                <p className="text-sm font-semibold">{formatDate(a.dueDate)} · {formatDateTime(a.dueDate).split(', ')[1]}</p>
              </div>
            </div>
            <dl className="divide-y divide-slate-100 px-5 text-sm dark:divide-slate-800">
              {[
                { label: tr('Status'), value: <Badge variant={statusMeta.variant} dot>{tr(statusMeta.label)}</Badge> },
                { label: tr('Maximum marks'), value: <span className="font-semibold text-slate-800 dark:text-slate-100">{a.maxMarks}</span> },
                { label: tr('Time limit'), value: <span className="font-medium text-slate-700 dark:text-slate-200">{tr('{0} minutes', a.timeLimitMinutes)}</span> },
                { label: tr('File types'), value: <span className="font-medium text-slate-700 dark:text-slate-200">{a.fileTypes.join(', ')}</span> },
                { label: tr('Max file size'), value: <span className="font-medium text-slate-700 dark:text-slate-200">{tr('{0} MB', a.maxFileSizeMb)}</span> },
                { label: tr('Assigned'), value: <span className="font-medium text-slate-700 dark:text-slate-200">{formatDate(a.createdAt)}</span> },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr(row.label)}</dt>
                  <dd className="text-right text-xs">{row.value}</dd>
                </div>
              ))}
            </dl>
            {a.status === 'submitted' && (
              <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Time until deadline')}</p>
                <Countdown dueDate={a.dueDate} variant="compact" tone="indigo" />
              </div>
            )}
          </Card>

          {/* Faculty */}
          <Card className="p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Subject faculty')}</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={a.teacherName} color={a.courseColor} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{a.teacherName}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-300">{a.courseTitle}</p>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
              <Zap className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" />{' '}{tr('Typical turnaround: 3–5 working days')}</p>
          </Card>

          {/* Quick links */}
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-xs dark:border-slate-700 dark:bg-slate-900/40">
            <p className="font-semibold text-slate-700 dark:text-slate-200">{tr('Before you submit')}</p>
            <ul className="mt-2 space-y-1.5 text-slate-500 dark:text-slate-300">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />{' '}{tr('Re-read every instruction above')}</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />{' '}{tr('Name your file clearly with your roll number')}</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />{' '}{tr('Check the file opens and is within the size limit')}</li>
            </ul>
            <Link to={`/student/courses/${a.courseId}`} className="link-primary mt-3 inline-flex items-center gap-1 font-semibold">{tr('Revise course lessons')}{' '}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>

      {/* Confirm submission modal */}
      <Modal
        open={confirmOpen}
        onClose={() => { if (!submitting) setConfirmOpen(false); }}
        title={tr('Submit this assignment?')}
        description={tr('Please review your submission details before confirming.')}
        size="sm"
        closeOnBackdrop={!submitting}
        footer={(
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting} fullWidth className="sm:w-auto">{tr('Review again')}</Button>
            <Button
              variant={isLate ? 'danger' : 'primary'}
              icon={isLate ? AlertTriangle : Send}
              loading={submitting}
              onClick={handleConfirmSubmit}
              fullWidth
              className="sm:w-auto"
            >
              {submitting ? tr('Submitting…') : isLate ? tr('Yes, submit late') : tr('Confirm & submit')}
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          {isLate && (
            <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertTriangle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />{' '}{tr('The deadline has passed. This submission will be recorded as late.')}</p>
          )}
          {file && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-700 dark:text-rose-300 dark:bg-slate-900"><FileText className="h-5 w-5" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{file.name}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{formatSize(file.sizeKb)} · {a.title}</p>
              </div>
            </div>
          )}
          {note.trim() && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{tr('Note:')}{' '}</span>{note.trim()}
            </div>
          )}
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr('Once submitted you')}{' '}<strong>{tr('cannot edit or resubmit')}</strong>{' '}{tr('unless your teacher returns it. Make sure this is your final work.')}</p>
        </div>
      </Modal>
    </div>
  );
}
