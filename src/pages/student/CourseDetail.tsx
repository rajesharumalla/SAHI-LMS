import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, Clock, Download, FileText, Heart,
  ListVideo, Lock, MessageSquare, Play, Send, ClipboardList, ExternalLink,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  getStudentCourseDetail, markLessonComplete, type StudentCourseDetail, type LessonWithStatus,
} from '../../services/courseService';
import { listAssignments, type AssignmentWithCourse } from '../../services/assignmentService';
import { addDiscussion, addReply, listDiscussions, toggleLike } from '../../services/discussionService';
import type { DiscussionPost } from '../../types';
import { COURSE_GRADIENTS, cn, downloadMockPdf, formatDate, formatINR, timeAgo } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { FlowDiagram } from '../../components/ui/FlowDiagram';
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { LessonPlayer } from '../../components/learning/LessonPlayer';
import { QuickCheck } from '../../components/learning/QuickCheck';
import { Avatar } from '../../components/ui/Avatar';
import { ProgressBar, ProgressRing } from '../../components/ui/Progress';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { ASSIGNMENT_STATUS_META } from '../../lib/assignmentMeta';
import { tr, useLanguage } from '../../lib/tr';

/* ------------------------------ Mock media views ----------------------------- */

function PdfViewerMock({ lesson, courseTitle }: { lesson: LessonWithStatus; courseTitle: string }) {
  useLanguage();
  const pdf = lesson.pdf ?? { title: lesson.contentTitle, fileName: `${lesson.title}.pdf`, sizeMb: 1.2, pages: 8, description: lesson.contentSummary };

  const download = () => {
    downloadMockPdf(
      pdf.fileName,
      pdf.title,
      [
        `Course: ${courseTitle}`,
        `Lesson: ${lesson.title}`,
        `Pages: ${pdf.pages}  |  Size: ${pdf.sizeMb.toFixed(1)} MB`,
        '',
        pdf.description,
        '',
        ...lesson.keyPoints.map((point, i) => `${i + 1}. ${point}`),
        '',
        'This is a mock study-notes PDF generated in the browser for the SAHI LMS demo.',
      ],
    );
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><FileText className="h-4 w-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{pdf.fileName}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} pages · {1} MB · PDF notes', pdf.pages, pdf.sizeMb.toFixed(1))}</p>
          </div>
        </div>
        <Button size="sm" variant="outline" icon={Download} onClick={download}>{tr('Download notes')}</Button>
      </div>
      <div className="flex justify-center overflow-x-auto px-4 py-6">
        {/* A4 mock page */}
        <div className="w-full max-w-[520px] rounded-xl bg-white p-7 text-slate-800 shadow-card-hover sm:p-9 dark:bg-slate-100">
          <div className="flex items-center justify-between border-b-2 border-saffron-500 pb-3">
            <div>
              <p className="text-xs font-semibold text-brand-700">{tr('SAHI LMS Study Notes')}</p>
              <h4 className="mt-1 font-display text-xl font-semibold text-navy-900">{pdf.title}</h4>
            </div>
            <span className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-brand-700">{courseTitle}</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">{pdf.description}</p>
          <div className="mt-5 space-y-3">
            {lesson.keyPoints.map((point, i) => (
              <div key={point} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold text-saffron-600">{tr('Point {0}', i + 1)}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{point}</p>
              </div>
            ))}
            <div className="rounded-xl border border-dashed border-slate-300 p-4 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
              <span className="font-semibold text-slate-700">{tr('Quick recap:')}{' '}</span>{lesson.contentSummary}
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-medium text-slate-500 dark:text-slate-300">
            <span>{tr('Mock preview · Page 1 of {0}', pdf.pages)}</span>
            <span>{tr('© SAHI LMS')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Discussion -------------------------------- */

function DiscussionBoard({ courseId }: { courseId: string }) {
  const { user, toast } = useApp();
  const [posts, setPosts] = useState<DiscussionPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [likeBusy, setLikeBusy] = useState<string | null>(null);

  const author = useMemo(() => ({
    id: user?.id ?? 's1', name: user?.name ?? 'Aarav Sharma', role: 'student' as const, avatarColor: user?.avatarColor ?? 'indigo',
  }), [user]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listDiscussions(courseId)
      .then((rows) => { if (active) { setPosts(rows); setError(null); } })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : tr('Could not load discussions.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId]);

  const submitPost = async () => {
    if (draft.trim().length < 5) { toast(tr('Question is too short'), { description: tr('Write at least 5 characters so classmates can help.'), variant: 'warning' }); return; }
    setPosting(true);
    try {
      const post = await addDiscussion(courseId, author, draft);
      setPosts((prev) => [post, ...prev]);
      setDraft('');
      toast(tr('Question posted'), { description: tr('Your classmates and teacher can now reply.'), variant: 'success' });
    } catch (err) {
      toast(tr('Could not post your question'), { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setPosting(false);
    }
  };

  const submitReply = async (postId: string) => {
    if (replyDraft.trim().length < 2) return;
    setReplyBusy(true);
    try {
      const updated = await addReply(courseId, postId, author, replyDraft);
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setReplyDraft('');
      setReplyTo(null);
      toast(tr('Reply added'), { variant: 'success' });
    } catch (err) {
      toast(tr('Could not add reply'), { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setReplyBusy(false);
    }
  };

  const handleLike = async (postId: string) => {
    setLikeBusy(postId);
    try {
      const updated = await toggleLike(courseId, postId, author.id);
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch {
      // Non-blocking
    } finally {
      setLikeBusy(null);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Course Discussion')}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">{tr('Ask doubts, share notes and learn together with your class.')}</p>
        </div>
      </div>

      {/* New post */}
      <div className="mt-5 flex gap-3">
        <Avatar name={author.name} color={author.avatarColor} size="sm" className="mt-1 hidden sm:inline-flex" />
        <div className="flex-1">
          <label htmlFor="discussion-draft" className="sr-only">{tr('Ask a question')}</label>
          <textarea
            id="discussion-draft" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder={tr('Ask a question or share something helpful with your class…')}
            className="input-base resize-y leading-relaxed"
          />
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300">{tr('Be respectful and specific. {0}/500', draft.trim().length)}</span>
            <Button size="sm" icon={Send} loading={posting} onClick={submitPost} disabled={draft.trim().length < 5 || draft.length > 500}>{tr('Post question')}</Button>
          </div>
        </div>
      </div>

      {/* Thread */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800" />)}
          </div>
        ) : error ? (
          <ErrorState compact title={tr('Couldn’t load discussions')} message={error} />
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-700">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{tr('No questions yet')}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{tr('Your teacher and classmates will be able to reply here.')}</p>
          </div>
        ) : (
          posts.map((post) => {
            const liked = post.likes.includes(author.id);
            return (
              <article key={post.id} className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={post.authorName} color={post.authorColor} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{post.authorName}</span>
                      <Badge variant={post.authorRole === 'teacher' ? 'orange' : 'indigo'}>{post.authorRole === 'teacher' ? tr('Faculty') : tr('Student')}</Badge>
                      <span className="text-xs text-slate-600 dark:text-slate-300">{timeAgo(post.createdAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">{post.content}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button" onClick={() => handleLike(post.id)} disabled={likeBusy === post.id}
                        aria-pressed={liked}
                        className={cn('focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition', liked ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-slate-800')}
                      >
                        <Heart className={cn('h-3.5 w-3.5', liked && 'fill-current')} aria-hidden="true" /> {post.likes.length > 0 ? post.likes.length : tr('Like')}
                      </button>
                      <button
                        type="button" onClick={() => { setReplyTo(replyTo === post.id ? null : post.id); setReplyDraft(''); }}
                        className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-brand-600 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Reply')}{' '}{post.replies.length > 0 && `(${post.replies.length})`}
                      </button>
                    </div>
                  </div>
                </div>

                {(post.replies.length > 0 || replyTo === post.id) && (
                  <div className="mt-3 space-y-2 border-l-2 border-slate-200 pl-3 dark:border-slate-700 sm:ml-12 sm:pl-4">
                    {post.replies.map((reply) => (
                      <div key={reply.id} className="flex items-start gap-2">
                        <Avatar name={reply.authorName} color={reply.authorColor} size="xs" />
                        <div className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 dark:bg-slate-800/80">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{reply.authorName}</span>
                            <span className="text-xs text-slate-600 dark:text-slate-300">{timeAgo(reply.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">{reply.content}</p>
                        </div>
                      </div>
                    ))}

                    <AnimatePresence>
                      {replyTo === post.id && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                          <label htmlFor={`reply-${post.id}`} className="sr-only">{tr('Write a reply')}</label>
                          <textarea
                            id={`reply-${post.id}`} rows={2} value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={tr('Write a helpful reply…')} className="input-base text-sm"
                          />
                          <div className="mt-2 flex justify-end gap-2">
                            <Button size="xs" variant="ghost" onClick={() => { setReplyTo(null); setReplyDraft(''); }}>{tr('Cancel')}</Button>
                            <Button size="xs" icon={Send} loading={replyBusy} disabled={replyDraft.trim().length < 2} onClick={() => submitReply(post.id)}>{tr('Reply')}</Button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </Card>
  );
}

/* -------------------------------- Main page -------------------------------- */

interface CourseDetailBundle {
  detail: StudentCourseDetail;
  assignments: AssignmentWithCourse[];
}

export default function StudentCourseDetailPage() {
  const [revision, setRevision] = useState<'takeaways' | 'check'>('takeaways');
  const { courseId = '' } = useParams();
  const navigate = useNavigate();
  const { user, t, toast } = useApp();
  const studentId = user?.linkedId ?? 's1';

  const { data, loading, error, refetch, setData } = useApi<CourseDetailBundle>(async () => {
    const [detail, assignments] = await Promise.all([
      getStudentCourseDetail(courseId, studentId),
      listAssignments({ studentId, courseId }),
    ]);
    return { detail, assignments };
  }, [courseId, studentId]);

  const detail = data?.detail ?? null;
  useDocumentTitle(detail ? detail.course.title : 'Course');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const contentRef = useRef<HTMLDivElement>(null);

  // Choose the first available lesson (or the last completed one) once data arrives / course changes.
  useEffect(() => {
    if (!detail) return;
    setSelectedId((prev) => {
      if (prev && detail.lessons.some((l) => l.id === prev)) return prev;
      return detail.activeLessonId ?? [...detail.lessons].reverse().find((l) => l.status === 'completed')?.id ?? detail.lessons[0]?.id ?? null;
    });
  }, [detail]);

  const selected = detail?.lessons.find((l) => l.id === selectedId) ?? null;

  if (loading && !data) return <PageSkeleton cards={3} />;
  if (error || !data || !detail) {
    return (
      <Card className="p-6">
        <ErrorState
          title={tr('Couldn’t open this course')}
          message={error ?? tr('The course may have been removed or you may not be enrolled in it.')}
          onRetry={refetch}
        />
        <div className="flex justify-center pb-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/student/courses')}>{tr('Back to my courses')}</Button>
        </div>
      </Card>
    );
  }

  const { course, teacher, modules, progress, completedCount, totalLessons, activeLessonId } = detail;
  const Icon = courseIconFor(course.icon);
  const gradient = COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo;
  const { assignments } = data;

  const selectLesson = (lesson: LessonWithStatus) => {
    if (lesson.status === 'locked') {
      toast(tr('Lesson locked'), { description: tr('Complete the previous lesson to unlock this one.'), variant: 'info' });
      return;
    }
    setSelectedId(lesson.id);
    if (window.innerWidth < 1280) contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleMarkComplete = async () => {
    if (!selected || selected.status !== 'available') return;
    setCompleting(true);
    try {
      const updated = await markLessonComplete(course.id, selected.id, studentId);
      const nextUp = updated.lessons.find((l) => l.id === updated.activeLessonId);
      setData({ detail: updated, assignments });
      if (nextUp) setSelectedId(nextUp.id);
      const finished = updated.completedCount >= updated.totalLessons;
      toast(finished ? tr('Course completed') : tr('Lesson completed'), {
        description: finished ? tr('You finished all {0} lessons in {1}.', updated.totalLessons, course.title) : tr('“{0}” done. Next up: {1}.', selected.title, nextUp?.title ?? tr('keep exploring')),
        variant: 'success',
      });
    } catch (err) {
      toast(tr('Could not mark lesson complete'), { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setCompleting(false);
    }
  };

  const nextLesson = detail.lessons.find((l) => l.id === activeLessonId) ?? null;

  return (
    <div>
      {/* Breadcrumb + back */}
      <nav aria-label={tr('Breadcrumb')} className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <Link to="/student/courses" className="focus-ring rounded transition hover:text-brand-600 dark:hover:text-brand-300">{t('navEnrolledCourses')}</Link>
        <span aria-hidden="true">/</span>
        <span>{course.code}</span>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-slate-700 dark:text-slate-200" aria-current="page">{course.title}</span>
      </nav>

      <Link to="/student/courses" className="focus-ring mb-4 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-slate-600 transition hover:text-brand-600 dark:text-slate-300 dark:hover:text-brand-300">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />{' '}{tr('Back to my courses')}</Link>

      {/* Course header */}
      <section className="paper mb-5 rounded-2xl p-5 sm:p-6" aria-labelledby="course-title">
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/75 dark:bg-white/10 px-3 py-0.5 text-xs font-semibold">{course.code}</span>
              <span className="rounded-full bg-white/75 dark:bg-white/10 px-3 py-0.5 text-xs font-semibold">{course.className}</span>
              <span className="rounded-full bg-white/75 dark:bg-black/20 px-3 py-0.5 text-xs font-medium">{tr('{0} credits', course.credits)}</span>
            </div>
            <div className="mt-3 flex items-start gap-4">
              <span className={cn('hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl sm:flex', gradient)}><Icon className="h-7 w-7" aria-hidden="true" /></span>
              <div className="min-w-0">
                <h1 id="course-title" className="font-display text-2xl font-semibold leading-tight tracking-tight sm:text-[30px]">{course.title}</h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">{course.description}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <Avatar name={teacher.name} color={teacher.avatarColor} size="sm" ring />
              <div className="text-xs">
                <p className="font-semibold">{teacher.name}</p>
                <p className="text-slate-600 dark:text-slate-300">{teacher.designation} · {teacher.department}</p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-5 rounded-2xl border border-white dark:border-white/10 bg-white/75 dark:bg-white/10 p-4 sm:p-5">
            <ProgressRing value={progress} size={92} strokeWidth={8} color="var(--chart-accent)" label={tr('Course progress {0}%', progress)}>
              <span className="text-xl font-semibold leading-none">{progress}%</span>
            </ProgressRing>
            <div className="text-xs">
              <p className="font-semibold text-slate-600 dark:text-slate-300">{tr('Your progress')}</p>
              <p className="mt-1 text-lg font-semibold">{completedCount} <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{tr('of {0} lessons', totalLessons)}</span></p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{progress >= 100 ? tr('Course completed') : nextLesson ? tr('Next: {0}', nextLesson.title) : tr('Start your first lesson')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Learning path: syllabus as a flow chart */}
      <Card className="mb-5 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{tr('Learning path')}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{tr('{0} modules, {1} lessons. Select a lesson to open it.', modules.length, totalLessons)}</p>
        </div>
        <FlowDiagram
          label={tr('Learning path for {0}', course.title)}
          selectedId={selectedId}
          onSelect={(id) => { const lesson = detail.lessons.find((l) => l.id === id); if (lesson) selectLesson(lesson); }}
          columns={modules.map((mod, i) => ({ title: `${i + 1}. ${mod.title}`, meta: tr('{0} of {1} done', mod.lessons.filter((l) => l.status === 'completed').length, mod.lessons.length) }))}
          nodes={modules.flatMap((mod, col) => mod.lessons.map((lesson, row) => ({
            id: lesson.id, col, row, title: lesson.title,
            meta: tr('{0}, {1} min', lesson.type === 'video' ? tr('Video') : lesson.type === 'pdf' ? tr('PDF notes') : tr('Quiz'), lesson.durationMinutes),
            state: lesson.status === 'completed' ? 'done' as const : lesson.status === 'available' ? 'current' as const : 'upcoming' as const,
          })))}
          edges={detail.lessons.slice(1).map((lesson, i) => ({ from: detail.lessons[i].id, to: lesson.id, active: detail.lessons[i].status === 'completed' }))}
        />
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Main */}
        <div ref={contentRef} className="min-w-0 space-y-5">
          {selected ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-brand-600 dark:text-brand-300">{selected.moduleTitle}</p>
                  <h2 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white sm:text-lg">{selected.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  {selected.status === 'completed' ? (
                    <Badge variant="emerald" icon={CheckCircle2} size="md">{tr('Completed')}</Badge>
                  ) : (
                    <Badge variant="amber" size="md">{tr('In progress')}</Badge>
                  )}
                  <Badge variant="slate" icon={Clock} size="md">{tr('{0} min', selected.durationMinutes)}</Badge>
                  <Badge variant="indigo" size="md">{selected.type === 'video' ? tr('Video') : selected.type === 'pdf' ? tr('PDF notes') : tr('Quiz')}</Badge>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {selected.type === 'pdf' ? (
                  <PdfViewerMock lesson={selected} courseTitle={course.title} />
                ) : (
                  <LessonPlayer lesson={selected} courseTitle={course.title} />
                )}

                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{tr('About this lesson')}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{selected.description}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{selected.contentSummary}</p>
                  <Tabs
                    className="mt-5" ariaLabel={tr('Lesson revision')} active={revision} onChange={(id) => setRevision(id as 'takeaways' | 'check')}
                    tabs={[{ id: 'takeaways', label: tr('Key takeaways') }, { id: 'check', label: tr('Quick check') }]}
                  />
                  <div role="tabpanel" id={`panel-${revision}`} aria-labelledby={`tab-${revision}`} className="pt-4">
                    {revision === 'check' ? <QuickCheck key={selected.id} lessonId={selected.id} points={selected.keyPoints} /> : (
                      <ul className="space-y-2">
                        {selected.keyPoints.map((point) => (
                          <li key={point} className="flex items-start gap-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" /> {point}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center">
                  {selected.status === 'completed' ? (
                    <p className="inline-flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />{' '}{tr('Lesson completed')}</p>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-300">{tr('Finished this lesson? Mark it complete to unlock')}{' '}<span className="font-medium text-slate-700 dark:text-slate-200">{nextLesson && nextLesson.id !== selected.id ? `“${nextLesson.title}”` : tr('the next lesson')}</span>.
                    </p>
                  )}
                  <div className="flex shrink-0 items-center gap-2">
                    {selected.status === 'available' && nextLesson && nextLesson.id !== selected.id && (
                      <Button variant="outline" onClick={() => setSelectedId(nextLesson.id)}>{tr('Skip for now')}</Button>
                    )}
                    <Button
                      icon={CheckCircle2}
                      loading={completing}
                      disabled={selected.status !== 'available'}
                      onClick={handleMarkComplete}
                      variant={selected.status === 'completed' ? 'outline' : 'primary'}
                    >
                      {selected.status === 'completed' ? tr('Completed') : completing ? tr('Saving progress…') : tr('Mark as complete')}
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-6"><ErrorState compact title={tr('No lessons yet')} message={tr('This course doesn’t have any lessons published yet.')} /></Card>
          )}

          <DiscussionBoard courseId={course.id} />
        </div>

        {/* Sidebar */}
        <aside aria-label={tr('Course details')} className="space-y-5 xl:sticky xl:top-[88px] xl:self-start">
          {/* Course content */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><BookOpen className="h-4 w-4 text-brand-600 dark:text-brand-300" aria-hidden="true" />{' '}{tr('Course Content')}</h2>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('{0}/{1} done', completedCount, totalLessons)}</span>
              </div>
              <ProgressBar value={progress} className="mt-3" barClassName="bg-emerald-500" label={tr('Course content progress')} />
              {progress >= 100 && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('All lessons completed')}</p>
              )}
            </div>
            <div className="max-h-[460px] overflow-y-auto p-3">
              {modules.map((mod, mIndex) => {
                const isCollapsed = collapsedModules[mod.id] && !mod.lessons.some((l) => l.id === selectedId);
                const doneInModule = mod.lessons.filter((l) => l.status === 'completed').length;
                return (
                  <div key={mod.id} className="mb-1.5">
                    <button
                      type="button"
                      onClick={() => setCollapsedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))}
                      aria-expanded={!isCollapsed}
                      className="focus-ring flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400 transition-transform', isCollapsed && '-rotate-90')} aria-hidden="true" />
                        <span className="truncate">{tr('Module {0}: {1}', mIndex + 1, mod.title)}</span>
                      </span>
                      <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-xs font-semibold', doneInModule === mod.lessons.length ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300')}>{doneInModule}/{mod.lessons.length}</span>
                    </button>
                    {!isCollapsed && (
                    <ul className="mt-1 space-y-1 pl-1.5">
                      {mod.lessons.map((lesson) => {
                        const active = lesson.id === selectedId;
                        const locked = lesson.status === 'locked';
                        const completed = lesson.status === 'completed';
                        return (
                          <li key={lesson.id}>
                            <button
                              type="button"
                              onClick={() => selectLesson(lesson)}
                              disabled={locked}
                              aria-current={active ? 'true' : undefined}
                              title={locked ? tr('Complete the previous lesson to unlock') : lesson.title}
                              className={cn(
                                'focus-ring flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs transition',
                                active
                                  ? 'bg-brand-50 font-semibold text-brand-800 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/30'
                                  : locked
                                    ? 'cursor-not-allowed text-slate-400 opacity-70 dark:text-slate-600'
                                    : 'font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60',
                              )}
                            >
                              <span className={cn(
                                'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
                                completed ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : active ? 'bg-brand-600 text-white'
                                    : locked ? 'bg-slate-100 text-slate-500 dark:text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
                              )}>
                                {completed ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : locked ? <Lock className="h-3 w-3" aria-hidden="true" /> : lesson.type === 'pdf' ? <FileText className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="ml-0.5 h-3 w-3" aria-hidden="true" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate">{lesson.title}</span>
                                <span className="mt-0.5 block text-xs font-medium text-slate-600 dark:text-slate-300">{tr('{0} · {1} min{2}', lesson.type === 'pdf' ? tr('PDF notes') : lesson.type === 'quiz' ? tr('Quiz') : tr('Video'), lesson.durationMinutes, locked ? tr(' · Locked') : '')}</span>
                              </span>
                              {active && <span className="shrink-0 rounded-full bg-brand-600 px-1.5 py-0.5 text-xs font-semibold text-white">{tr('Now')}</span>}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Course assignments */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><ClipboardList className="h-4 w-4 text-saffron-600 dark:text-saffron-400" aria-hidden="true" />{' '}{tr('Course Assignments')}</h2>
              <Link to="/student/assignments" className="focus-ring inline-flex items-center gap-1 rounded-lg text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300">
                {t('viewAll')} <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
            {assignments.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-300">{tr('No assignments posted for this course yet.')}</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {assignments.map((a) => {
                  const meta = ASSIGNMENT_STATUS_META[a.status];
                  return (
                    <li key={a.id}>
                      <Link to={`/student/assignments/${a.id}`} className="focus-ring group flex items-start gap-2 rounded-xl border border-slate-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-800 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{a.title}</p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-300">{tr('Due {0} · {1} marks', formatDate(a.dueDate), a.maxMarks)}</p>
                          <div className="mt-1.5"><Badge variant={meta.variant as BadgeVariant} dot>{tr(meta.label)}</Badge></div>
                        </div>
                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-brand-500" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Teacher card */}
          <Card className="p-5">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Your faculty')}</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={teacher.name} color={teacher.avatarColor} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{teacher.name}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-300">{teacher.designation}</p>
                <p className="mt-0.5 break-words text-xs text-slate-600 dark:text-slate-300">{tr('{0} · {1} yrs exp.', teacher.qualification, teacher.experienceYears)}</p>
              </div>
            </div>
            {teacher.bio && <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{teacher.bio}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
