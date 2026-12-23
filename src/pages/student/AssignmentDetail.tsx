import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, Award, CalendarClock, CheckCircle2, Clock,
  CloudUpload, ExternalLink, FileCheck2, FileText, Hourglass, Info, ListChecks, Send, ShieldCheck,
  Sparkles, Trash2, Upload, UserRound, X, Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useCountdown } from '../../hooks/useCountdown';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getAssignmentById, submitAssignment, type AssignmentWithCourse } from '../../services/assignmentService';
import { ASSIGNMENT_STATUS_META, gradeLetter } from '../../lib/assignmentMeta';
import { COURSE_GRADIENTS, cn, formatDate, formatDateTime, timeAgo } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Countdown } from '../../components/ui/Countdown';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';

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
    else toast('Nothing dropped', { description: 'Drop a single file that matches the accepted types.', variant: 'warning' });
  };

  const openConfirm = () => {
    if (!file) {
      setFileError('Please attach your work before submitting.');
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
      toast(updated.submission?.late ? 'Submitted — marked late' : 'Assignment submitted! 🎉', {
        description: updated.submission?.late
          ? 'Your work was received after the deadline and flagged as late for your teacher.'
          : `“${file.name}” was sent to ${updated.teacherName}. You’ll be notified once it’s graded.`,
        variant: updated.submission?.late ? 'warning' : 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not submit your assignment. Please try again.';
      setConfirmOpen(false);
      setFileError(message);
      toast('Submission failed', { description: message, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !assignment) return <PageSkeleton cards={3} />;

  if (error || !assignment) {
    return (
      <Card className="p-6">
        <ErrorState
          title="Couldn’t open this assignment"
          message={error ?? 'This assignment may have been removed or isn’t assigned to you.'}
          onRetry={refetch}
        />
        <div className="flex justify-center gap-2 pb-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/student/assignments')}>Back to assignments</Button>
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
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
        <Link to="/student/assignments" className="focus-ring rounded transition hover:text-brand-600 dark:hover:text-brand-300">{t('navAssignments')}</Link>
        <span aria-hidden="true">/</span>
        <span>{a.courseCode}</span>
        <span aria-hidden="true">/</span>
        <span className="truncate font-semibold text-slate-700 dark:text-slate-200" aria-current="page">{a.title}</span>
      </nav>

      <Link
        to="/student/assignments"
        className="focus-ring mb-4 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-600 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to assignments
      </Link>

      {/* Header card */}
      <section className="relative mb-5 overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900" aria-labelledby="assignment-title">
        <div className={cn('h-1.5 w-full bg-gradient-to-r', gradient)} aria-hidden="true" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <span className={cn('hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm sm:flex', gradient)}>
                <Icon className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusMeta.variant} icon={statusMeta.icon} size="md">{statusMeta.label}</Badge>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">{a.courseCode} · {a.courseTitle}</span>
                </div>
                <h1 id="assignment-title" className="mt-2.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-[28px]">{a.title}</h1>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {a.teacherName}</span>
                  <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Due {formatDate(a.dueDate)} at {formatDateTime(a.dueDate).split(', ')[1]}</span>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-center dark:bg-slate-800/60">
                <p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{a.maxMarks}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Max marks</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-center dark:bg-slate-800/60">
                <p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{a.timeLimitMinutes}<span className="text-xs font-bold text-slate-600 dark:text-slate-400"> min</span></p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Time limit</p>
              </div>
              <Link
                to={`/student/courses/${a.courseId}`}
                className="focus-ring inline-flex items-center gap-1.5 self-stretch rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-brand-600 transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:text-brand-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10"
              >
                View course <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ------------------------------ Main column ------------------------------ */}
        <div className="min-w-0 space-y-5">
          <AnimatePresence mode="wait">
            {/* Pending / overdue → submission workspace */}
            {canSubmit && (
              <motion.div key="submit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><CloudUpload className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <div>
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Submit your work</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-400">Upload one file, add an optional note and confirm.</p>
                      </div>
                    </div>
                    {isLate && (
                      <Badge variant="rose" icon={AlertTriangle} size="md">Deadline passed</Badge>
                    )}
                  </div>

                  <div className="space-y-5 p-5 sm:p-6">
                    {/* Countdown */}
                    <div>
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <Hourglass className="h-3.5 w-3.5" aria-hidden="true" /> {isLate ? 'Overdue by' : 'Time remaining'}
                        </p>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Deadline: <span className="font-bold text-slate-700 dark:text-slate-200">{formatDate(a.dueDate)}, {formatDateTime(a.dueDate).split(', ')[1]}</span>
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
                          <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 dark:border-rose-500/25 dark:bg-rose-500/10">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500 dark:text-rose-300" aria-hidden="true" />
                            <div className="text-[13px] leading-relaxed text-rose-700 dark:text-rose-200">
                              <p className="font-bold">This assignment is past its deadline.</p>
                              <p className="mt-0.5">You can still submit, but your submission will be flagged as <strong>late</strong> and your teacher may apply a late penalty. Submit as early as possible.</p>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Dropzone */}
                    <div>
                      <p className="label-base">Your submission</p>
                      <input
                        ref={inputRef}
                        id="assignment-file"
                        type="file"
                        accept={acceptAttr}
                        aria-label="Assignment file"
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
                              'flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm',
                              dragActive ? 'bg-brand-600 text-white' : 'bg-white text-brand-600 dark:bg-slate-800 dark:text-brand-300',
                            )}
                          >
                            <CloudUpload className="h-7 w-7" aria-hidden="true" />
                          </motion.span>
                          <p className="mt-3.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                            {dragActive ? 'Drop your file to attach it' : 'Drag & drop your file here, or click to browse'}
                          </p>
                          <p id="upload-rules" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Accepted: <span className="font-semibold text-slate-700 dark:text-slate-200">{a.fileTypes.join(', ')}</span> · Max size {a.maxFileSizeMb} MB
                          </p>
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            <button ref={chooseFileRef} type="button" onClick={() => inputRef.current?.click()} aria-describedby="upload-rules" className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-brand-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700">
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Choose file
                            </button>
                            <button
                              type="button"
                              onClick={fillSample}
                              className="focus-ring inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-bold text-saffron-700 ring-1 ring-orange-200 transition hover:bg-orange-100 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30 dark:hover:bg-orange-500/25"
                            >
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Use a sample file
                            </button>
                          </div>
                        </div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                          className="mt-1 flex items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10"
                        >
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm dark:bg-slate-800 dark:text-emerald-300">
                            <FileText className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{file.name}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span>{formatSize(file.sizeKb)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Ready to submit</span>
                              {file.sample && <Badge variant="orange">Demo sample</Badge>}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button" onClick={() => inputRef.current?.click()}
                              className="focus-ring rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-600 transition hover:bg-white dark:text-brand-300 dark:hover:bg-slate-800"
                            >
                              Replace
                            </button>
                            <button
                              type="button" onClick={() => { setFile(null); setFileError(null); }}
                              aria-label={`Remove ${file.name}`}
                              className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </motion.div>
                      )}

                      {fileError && (
                        <p role="alert" className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {fileError}
                        </p>
                      )}
                      <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                        Mock upload: files are never sent anywhere. Only the file name and size are stored in your browser to simulate submission.
                      </p>
                    </div>

                    {/* Note */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label htmlFor="submission-note" className="mb-0 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                          Note for your teacher <span className="font-normal text-slate-600 dark:text-slate-400">(optional)</span>
                        </label>
                        <span className={cn('text-[11px] font-medium tabular-nums', note.length > 280 ? 'text-rose-500' : 'text-slate-600 dark:text-slate-400')}>{note.length}/300</span>
                      </div>
                      <textarea
                        id="submission-note"
                        rows={3}
                        maxLength={300}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Anything your teacher should know about this submission? e.g. “Used recursion for the reverse function — explained in comments.”"
                        className="input-base resize-y leading-relaxed"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center">
                      <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                        Double-check your file before submitting — graded work can’t be resubmitted.
                      </p>
                      <Button
                        size="lg"
                        icon={Send}
                        onClick={openConfirm}
                        disabled={!file}
                        variant={isLate ? 'danger' : 'primary'}
                        className="shrink-0"
                      >
                        {isLate ? 'Submit late work' : 'Submit assignment'}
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
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><FileCheck2 className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <div>
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Submission received</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-400">Turned in {timeAgo(a.submission.submittedAt)} · awaiting evaluation</p>
                      </div>
                    </div>
                    {submittedDueLate ? <Badge variant="rose" icon={AlertTriangle} size="md">Submitted late</Badge> : <Badge variant="sky" icon={CheckCircle2} size="md">On time</Badge>}
                  </div>
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col items-center rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50/60 px-5 py-7 text-center dark:from-sky-500/10 dark:to-indigo-500/5">
                      <motion.span
                        initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.05 }}
                        className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-emerald-500 shadow-card dark:bg-slate-800"
                      >
                        <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
                      </motion.span>
                      <p className="mt-4 font-display text-xl font-extrabold text-slate-900 dark:text-white">Great job — your work is in!</p>
                      <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                        {a.teacherName} will review your submission and share marks with feedback. You’ll see them here and in your notifications.
                      </p>
                    </div>

                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">File submitted</dt>
                        <dd className="mt-2 flex items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-rose-500 shadow-sm dark:bg-slate-800"><FileText className="h-4 w-4" aria-hidden="true" /></span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-bold text-slate-800 dark:text-slate-100">{a.submission.fileName}</span>
                            <span className="text-[11px] text-slate-600 dark:text-slate-400">{formatSize(a.submission.sizeKb)}</span>
                          </span>
                        </dd>
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Submitted on</dt>
                        <dd className="mt-2">
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{formatDate(a.submission.submittedAt)}</p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">{formatDateTime(a.submission.submittedAt)}</p>
                        </dd>
                      </div>
                      {a.submission.note && (
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:col-span-2">
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Your note to the teacher</dt>
                          <dd className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">“{a.submission.note}”</dd>
                        </div>
                      )}
                    </dl>

                    <div className="mt-5 flex items-center gap-2.5 rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span><strong>Status:</strong> Under review. Grades usually appear within 3–5 working days of the deadline.</span>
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
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Award className="h-[18px] w-[18px]" aria-hidden="true" /></span>
                      <div>
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Result &amp; feedback</h2>
                        <p className="text-xs text-slate-600 dark:text-slate-400">Graded {timeAgo(a.grade.gradedAt)} · {a.grade.gradedBy}</p>
                      </div>
                    </div>
                    <Badge variant="emerald" icon={CheckCircle2} size="md">Graded</Badge>
                  </div>

                  <div className="p-5 sm:p-6">
                    <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
                      {/* Score ring */}
                      <div
                        className="relative mx-auto flex h-[148px] w-[148px] items-center justify-center rounded-full"
                        style={{ background: `conic-gradient(#10b981 ${gradePercent * 3.6}deg, rgba(148,163,184,0.22) 0deg)` }}
                        role="img"
                        aria-label={`Scored ${a.grade.marksObtained} out of ${a.maxMarks}, ${gradePercent} percent`}
                      >
                        <div className="flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full bg-white dark:bg-slate-900">
                          <span className="font-display text-[34px] font-extrabold leading-none text-slate-900 dark:text-white">{a.grade.marksObtained}<span className="text-base font-bold text-slate-600 dark:text-slate-400">/{a.maxMarks}</span></span>
                          <span className="mt-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">{gradePercent}%</span>
                        </div>
                      </div>

                      <div className="text-center sm:text-left">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Your grade</p>
                        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                          <span className="rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 px-3.5 py-1.5 font-display text-xl font-extrabold text-white shadow-sm">{gradeLetter(gradePercent)}</span>
                          <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                            {gradePercent >= 90 ? 'Outstanding!' : gradePercent >= 80 ? 'Excellent work!' : gradePercent >= 70 ? 'Very good!' : gradePercent >= 60 ? 'Good effort' : gradePercent >= 40 ? 'Keep practising' : 'Needs improvement'}
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                          You scored <strong className="text-slate-800 dark:text-slate-100">{a.grade.marksObtained} out of {a.maxMarks}</strong> marks.
                          {gradePercent >= 80 ? ' Keep up the consistent effort.' : ' Review the feedback below and revisit the related lessons before the next assessment.'}
                        </p>
                      </div>
                    </div>

                    {/* Feedback */}
                    <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50/60 p-4 dark:border-brand-500/25 dark:bg-brand-500/10 sm:p-5">
                      <div className="flex items-center gap-2">
                        <Avatar name={a.teacherName} color="indigo" size="xs" />
                        <p className="text-xs font-bold text-brand-800 dark:text-brand-200">{a.grade.gradedBy} · Teacher’s feedback</p>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">“{a.grade.feedback}”</p>
                    </div>

                    {/* Submission meta */}
                    {a.submission && (
                      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Your submission</dt>
                          <dd className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                            <FileText className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                            <span className="truncate">{a.submission.fileName}</span>
                            <span className="shrink-0 text-[11px] font-medium text-slate-400">{formatSize(a.submission.sizeKb)}</span>
                          </dd>
                          <dd className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Submitted {formatDateTime(a.submission.submittedAt)} {a.submission.late && <span className="font-semibold text-rose-600 dark:text-rose-400">· late</span>}</dd>
                        </div>
                        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Graded on</dt>
                          <dd className="mt-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">{formatDate(a.grade.gradedAt)}</dd>
                          <dd className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{formatDateTime(a.grade.gradedAt)}</dd>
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
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Info className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">About this assignment</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">Posted {timeAgo(a.createdAt)} · {a.className}</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{a.description}</p>

            <h3 className="mt-6 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <ListChecks className="h-4 w-4 text-saffron-500" aria-hidden="true" /> Instructions
            </h3>
            <ol className="mt-3 space-y-2.5">
              {a.instructions.map((step, index) => (
                <li key={step} className="flex items-start gap-3 rounded-xl bg-slate-50/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-700 dark:bg-slate-900/40 dark:text-slate-200">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[11px] font-extrabold text-brand-600 shadow-sm dark:bg-slate-800 dark:text-brand-300">{index + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* ------------------------------- Sidebar -------------------------------- */}
        <aside aria-label="Assignment details" className="space-y-5 xl:sticky xl:top-[88px] xl:self-start">
          {/* Deadline card */}
          <Card className="overflow-hidden">
            <div className={cn('flex items-center gap-3 px-5 py-4 text-white', canSubmit ? (isLate ? 'bg-gradient-to-r from-rose-600 to-rose-500' : 'bg-gradient-to-r from-brand-700 to-indigo-500') : a.status === 'graded' ? 'bg-gradient-to-r from-emerald-600 to-teal-500' : 'bg-gradient-to-r from-sky-600 to-indigo-500')}>
              <CalendarClock className="h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">{canSubmit ? (isLate ? 'Deadline passed' : 'Submission open') : a.status === 'graded' ? 'Completed' : 'Submitted'}</p>
                <p className="text-sm font-extrabold">{formatDate(a.dueDate)} · {formatDateTime(a.dueDate).split(', ')[1]}</p>
              </div>
            </div>
            <dl className="divide-y divide-slate-100 px-5 text-sm dark:divide-slate-800">
              {[
                { label: 'Status', value: <Badge variant={statusMeta.variant} dot>{statusMeta.label}</Badge> },
                { label: 'Maximum marks', value: <span className="font-bold text-slate-800 dark:text-slate-100">{a.maxMarks}</span> },
                { label: 'Time limit', value: <span className="font-semibold text-slate-700 dark:text-slate-200">{a.timeLimitMinutes} minutes</span> },
                { label: 'File types', value: <span className="font-semibold text-slate-700 dark:text-slate-200">{a.fileTypes.join(', ')}</span> },
                { label: 'Max file size', value: <span className="font-semibold text-slate-700 dark:text-slate-200">{a.maxFileSizeMb} MB</span> },
                { label: 'Assigned', value: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDate(a.createdAt)}</span> },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{row.label}</dt>
                  <dd className="text-right text-xs">{row.value}</dd>
                </div>
              ))}
            </dl>
            {a.status === 'submitted' && (
              <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> Time until deadline</p>
                <Countdown dueDate={a.dueDate} variant="compact" tone="indigo" />
              </div>
            )}
          </Card>

          {/* Faculty */}
          <Card className="p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Subject faculty</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={a.teacherName} color={a.courseColor} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{a.teacherName}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{a.courseTitle}</p>
              </div>
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Zap className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" /> Typical turnaround: 3–5 working days
            </p>
          </Card>

          {/* Quick links */}
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-xs dark:border-slate-700 dark:bg-slate-900/40">
            <p className="font-bold text-slate-700 dark:text-slate-200">Before you submit</p>
            <ul className="mt-2 space-y-1.5 text-slate-500 dark:text-slate-400">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" /> Re-read every instruction above</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" /> Name your file clearly with your roll number</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" /> Check the file opens and is within the size limit</li>
            </ul>
            <Link to={`/student/courses/${a.courseId}`} className="link-primary mt-3 inline-flex items-center gap-1 font-bold">
              Revise course lessons <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>

      {/* Confirm submission modal */}
      <Modal
        open={confirmOpen}
        onClose={() => { if (!submitting) setConfirmOpen(false); }}
        title="Submit this assignment?"
        description="Please review your submission details before confirming."
        size="sm"
        closeOnBackdrop={!submitting}
        footer={(
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting} fullWidth className="sm:w-auto">Review again</Button>
            <Button
              variant={isLate ? 'danger' : 'primary'}
              icon={isLate ? AlertTriangle : Send}
              loading={submitting}
              onClick={handleConfirmSubmit}
              fullWidth
              className="sm:w-auto"
            >
              {submitting ? 'Submitting…' : isLate ? 'Yes, submit late' : 'Confirm & submit'}
            </Button>
          </>
        )}
      >
        <div className="space-y-4">
          {isLate && (
            <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertTriangle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> The deadline has passed. This submission will be recorded as late.
            </p>
          )}
          {file && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-500 shadow-sm dark:bg-slate-900"><FileText className="h-5 w-5" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{file.name}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{formatSize(file.sizeKb)} · {a.title}</p>
              </div>
            </div>
          )}
          {note.trim() && (
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <span className="font-bold text-slate-700 dark:text-slate-200">Note: </span>{note.trim()}
            </div>
          )}
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Once submitted you <strong>cannot edit or resubmit</strong> unless your teacher returns it. Make sure this is your final work.
          </p>
        </div>
      </Modal>
    </div>
  );
}
