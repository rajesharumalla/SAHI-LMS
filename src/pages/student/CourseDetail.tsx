import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, Clock, Download, FileText, Heart,
  ListVideo, Lock, Maximize, MessageSquare, Pause, Play, Send, Volume2, ClipboardList, ExternalLink, RotateCcw,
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
import { Card } from '../../components/ui/Card';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { ProgressBar } from '../../components/ui/Progress';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { ErrorState } from '../../components/ui/EmptyState';
import { ASSIGNMENT_STATUS_META } from '../../lib/assignmentMeta';

/* ------------------------------ Mock media views ----------------------------- */

function VideoPlayerMock({ lesson, courseTitle }: { lesson: LessonWithStatus; courseTitle: string }) {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const totalSeconds = lesson.durationMinutes * 60;

  useEffect(() => {
    setPlaying(false);
    setElapsed(0);
  }, [lesson.id]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= totalSeconds) {
          setPlaying(false);
          return totalSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, totalSeconds]);

  const progress = totalSeconds ? (elapsed / totalSeconds) * 100 : 0;
  const remaining = Math.max(0, totalSeconds - elapsed);
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const playLabel = playing ? 'Pause lesson video' : elapsed >= totalSeconds ? 'Replay lesson video' : 'Play lesson video';

  return (
    <div className="relative overflow-hidden rounded-2xl bg-navy-950 text-white shadow-card-hover">
      {/* Fake video frame */}
      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#111a45] via-[#1e1b4b] to-[#3b1d5e]">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-16 top-0 h-64 w-64 rounded-full bg-brand-500/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 right-0 h-72 w-72 rounded-full bg-saffron-500/25 blur-3xl" aria-hidden="true" />

        {/* Slide "frame" */}
        <div className="relative mx-4 w-full max-w-lg rounded-2xl border border-white/15 bg-white/[0.07] p-5 text-left backdrop-blur-sm sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-saffron-800 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Video Lesson</span>
            <span className="text-[11px] font-semibold text-indigo-200/80">{courseTitle}</span>
          </div>
          <h3 className="mt-3 font-display text-xl font-extrabold leading-snug sm:text-2xl">{lesson.contentTitle}</h3>
          <ul className="mt-3 space-y-1.5">
            {lesson.keyPoints.slice(0, 3).map((point) => (
              <li key={point} className="flex items-start gap-2 text-xs leading-relaxed text-indigo-100/85">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-saffron-400" aria-hidden="true" />{point}
              </li>
            ))}
          </ul>
        </div>

        {/* Big play button */}
        {!playing && (
          <motion.button
            type="button"
            onClick={() => { if (elapsed >= totalSeconds) setElapsed(0); setPlaying(true); }}
            aria-label={playLabel}
            className="focus-ring absolute left-1/2 top-1/2 flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-700 shadow-2xl shadow-navy-950/50 ring-8 ring-white/20"
          >
            {elapsed >= totalSeconds ? <RotateCcw className="h-7 w-7" aria-hidden="true" /> : <Play className="ml-1 h-8 w-8" aria-hidden="true" />}
          </motion.button>
        )}

        {elapsed >= totalSeconds && (
          <span className="absolute left-1/2 top-[calc(50%+52px)] -translate-x-1/2 whitespace-nowrap rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold text-white shadow-lg">
            Video completed — mark the lesson complete below
          </span>
        )}

        {/* Controls */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/95 via-navy-950/70 to-transparent px-4 pb-3 pt-10 sm:px-5">
          <div
            className="group relative h-1.5 w-full cursor-pointer rounded-full bg-white/20"
            role="slider"
            aria-label="Video progress"
            aria-valuemin={0} aria-valuemax={totalSeconds} aria-valuenow={elapsed}
            aria-valuetext={`${fmt(elapsed)} of ${fmt(totalSeconds)}`}
            tabIndex={0}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              setElapsed(Math.round(ratio * totalSeconds));
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') { e.preventDefault(); setElapsed((v) => Math.min(totalSeconds, v + 10)); }
              if (e.key === 'ArrowLeft') { e.preventDefault(); setElapsed((v) => Math.max(0, v - 10)); }
            }}
          >
            <div className="h-full rounded-full bg-gradient-to-r from-saffron-400 to-brand-400" style={{ width: `${progress}%` }} />
            <span className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition group-hover:opacity-100" style={{ left: `calc(${progress}% - 7px)` }} aria-hidden="true" />
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-3 text-xs font-semibold">
            <div className="flex items-center gap-3">
              <button
                type="button" onClick={() => { if (elapsed >= totalSeconds) setElapsed(0); setPlaying((v) => !v); }}
                aria-label={playLabel}
                className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
              >
                {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => setElapsed(0)} aria-label="Restart video" className="focus-ring flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <Volume2 className="hidden h-4 w-4 text-white/70 sm:block" aria-hidden="true" />
              <span className="tabular-nums text-white/90">{fmt(elapsed)} <span className="text-white/50">/ {fmt(totalSeconds)}</span></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white/80 sm:inline-flex">
                <span className={cn('h-1.5 w-1.5 rounded-full', playing ? 'animate-pulse bg-rose-400' : 'bg-white/50')} aria-hidden="true" /> {playing ? 'Playing' : 'Paused'} · Mock player
              </span>
              <Maximize className="h-4 w-4 text-white/70" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
      {remaining === 0 && (
        <p className="border-t border-white/10 bg-navy-900/80 px-4 py-2.5 text-center text-[11px] font-medium text-indigo-100/80">
          You’ve reached the end of this mock video. Real video streaming can be connected later (e.g. Supabase Storage + Mux/Cloudflare Stream).
        </p>
      )}
    </div>
  );
}

function PdfViewerMock({ lesson, courseTitle }: { lesson: LessonWithStatus; courseTitle: string }) {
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
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><FileText className="h-4 w-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{pdf.fileName}</p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">{pdf.pages} pages · {pdf.sizeMb.toFixed(1)} MB · PDF notes</p>
          </div>
        </div>
        <Button size="sm" variant="outline" icon={Download} onClick={download}>Download notes</Button>
      </div>
      <div className="flex justify-center overflow-x-auto px-4 py-6">
        {/* A4 mock page */}
        <div className="w-full max-w-[520px] rounded-xl bg-white p-7 text-slate-800 shadow-card-hover sm:p-9 dark:bg-slate-100">
          <div className="flex items-center justify-between border-b-2 border-saffron-500 pb-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700">SAHI LMS Study Notes</p>
              <h4 className="mt-1 font-display text-xl font-extrabold text-navy-900">{pdf.title}</h4>
            </div>
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">{courseTitle}</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">{pdf.description}</p>
          <div className="mt-5 space-y-3">
            {lesson.keyPoints.map((point, i) => (
              <div key={point} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-saffron-600">Point {i + 1}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{point}</p>
              </div>
            ))}
            <div className="rounded-xl border border-dashed border-slate-300 p-3.5 text-xs leading-relaxed text-slate-500">
              <span className="font-bold text-slate-700">Quick recap: </span>{lesson.contentSummary}
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-3 text-[10px] font-medium text-slate-400">
            <span>Mock preview · Page 1 of {pdf.pages}</span>
            <span>© SAHI LMS</span>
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
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : 'Could not load discussions.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId]);

  const submitPost = async () => {
    if (draft.trim().length < 5) { toast('Question is too short', { description: 'Write at least 5 characters so classmates can help.', variant: 'warning' }); return; }
    setPosting(true);
    try {
      const post = await addDiscussion(courseId, author, draft);
      setPosts((prev) => [post, ...prev]);
      setDraft('');
      toast('Question posted', { description: 'Your classmates and teacher can now reply.', variant: 'success' });
    } catch (err) {
      toast('Could not post your question', { description: err instanceof Error ? err.message : undefined, variant: 'error' });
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
      toast('Reply added', { variant: 'success' });
    } catch (err) {
      toast('Could not add reply', { description: err instanceof Error ? err.message : undefined, variant: 'error' });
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
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300"><MessageSquare className="h-[18px] w-[18px]" aria-hidden="true" /></span>
        <div>
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Course Discussion</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">Ask doubts, share notes and learn together with your class.</p>
        </div>
      </div>

      {/* New post */}
      <div className="mt-5 flex gap-3">
        <Avatar name={author.name} color={author.avatarColor} size="sm" className="mt-1 hidden sm:inline-flex" />
        <div className="flex-1">
          <label htmlFor="discussion-draft" className="sr-only">Ask a question</label>
          <textarea
            id="discussion-draft" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask a question or share something helpful with your class…"
            className="input-base resize-y leading-relaxed"
          />
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-600 dark:text-slate-400">Be respectful and specific. {draft.trim().length}/500</span>
            <Button size="sm" icon={Send} loading={posting} onClick={submitPost} disabled={draft.trim().length < 5 || draft.length > 500}>Post question</Button>
          </div>
        </div>
      </div>

      {/* Thread */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />)}
          </div>
        ) : error ? (
          <ErrorState compact title="Couldn’t load discussions" message={error} />
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-700">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No questions yet — be the first to start the conversation!</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Your teacher and classmates will be able to reply here.</p>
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
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{post.authorName}</span>
                      <Badge variant={post.authorRole === 'teacher' ? 'orange' : 'indigo'}>{post.authorRole === 'teacher' ? 'Faculty' : 'Student'}</Badge>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">{timeAgo(post.createdAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">{post.content}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button" onClick={() => handleLike(post.id)} disabled={likeBusy === post.id}
                        aria-pressed={liked}
                        className={cn('focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold transition', liked ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-slate-800')}
                      >
                        <Heart className={cn('h-3.5 w-3.5', liked && 'fill-current')} aria-hidden="true" /> {post.likes.length > 0 ? post.likes.length : 'Like'}
                      </button>
                      <button
                        type="button" onClick={() => { setReplyTo(replyTo === post.id ? null : post.id); setReplyDraft(''); }}
                        className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-brand-600 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Reply {post.replies.length > 0 && `(${post.replies.length})`}
                      </button>
                    </div>
                  </div>
                </div>

                {(post.replies.length > 0 || replyTo === post.id) && (
                  <div className="mt-3 space-y-2.5 border-l-2 border-slate-200 pl-3 dark:border-slate-700 sm:ml-12 sm:pl-4">
                    {post.replies.map((reply) => (
                      <div key={reply.id} className="flex items-start gap-2.5">
                        <Avatar name={reply.authorName} color={reply.authorColor} size="xs" />
                        <div className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2.5 shadow-sm dark:bg-slate-800/80">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{reply.authorName}</span>
                            <span className="text-[10px] text-slate-600 dark:text-slate-400">{timeAgo(reply.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{reply.content}</p>
                        </div>
                      </div>
                    ))}

                    <AnimatePresence>
                      {replyTo === post.id && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                          <label htmlFor={`reply-${post.id}`} className="sr-only">Write a reply</label>
                          <textarea
                            id={`reply-${post.id}`} rows={2} value={replyDraft} onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Write a helpful reply…" className="input-base text-[13px]"
                          />
                          <div className="mt-2 flex justify-end gap-2">
                            <Button size="xs" variant="ghost" onClick={() => { setReplyTo(null); setReplyDraft(''); }}>Cancel</Button>
                            <Button size="xs" icon={Send} loading={replyBusy} disabled={replyDraft.trim().length < 2} onClick={() => submitReply(post.id)}>Reply</Button>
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
          title="Couldn’t open this course"
          message={error ?? 'The course may have been removed or you may not be enrolled in it.'}
          onRetry={refetch}
        />
        <div className="flex justify-center pb-4">
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/student/courses')}>Back to my courses</Button>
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
      toast('Lesson locked', { description: 'Complete the previous lesson to unlock this one.', variant: 'info' });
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
      toast(finished ? 'Course completed! 🎉' : 'Lesson completed!', {
        description: finished ? `You finished all ${updated.totalLessons} lessons in ${course.title}.` : `“${selected.title}” done. Next up: ${nextUp?.title ?? 'keep exploring'}.`,
        variant: 'success',
      });
    } catch (err) {
      toast('Could not mark lesson complete', { description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setCompleting(false);
    }
  };

  const nextLesson = detail.lessons.find((l) => l.id === activeLessonId) ?? null;

  return (
    <div>
      {/* Breadcrumb + back */}
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
        <Link to="/student/courses" className="focus-ring rounded transition hover:text-brand-600 dark:hover:text-brand-300">{t('navEnrolledCourses')}</Link>
        <span aria-hidden="true">/</span>
        <span>{course.code}</span>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-slate-700 dark:text-slate-200" aria-current="page">{course.title}</span>
      </nav>

      <Link to="/student/courses" className="focus-ring mb-4 inline-flex items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-600 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to my courses
      </Link>

      {/* Course header */}
      <section className={cn('relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-white shadow-card-hover sm:p-7', gradient)} aria-labelledby="course-title">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur">{course.code}</span>
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur">{course.className}</span>
              <span className="rounded-full bg-navy-950/25 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur">{course.credits} credits</span>
            </div>
            <div className="mt-3 flex items-start gap-3.5">
              <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur sm:flex"><Icon className="h-7 w-7" aria-hidden="true" /></span>
              <div className="min-w-0">
                <h1 id="course-title" className="font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-[30px]">{course.title}</h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/85">{course.description}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2.5">
              <Avatar name={teacher.name} color={teacher.avatarColor} size="sm" ring />
              <div className="text-xs">
                <p className="font-bold">{teacher.name}</p>
                <p className="text-white/75">{teacher.designation} · {teacher.department}</p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-5 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur sm:p-5">
            <div
              className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-full"
              style={{ background: `conic-gradient(#ffffff ${progress * 3.6}deg, rgba(255,255,255,0.2) 0deg)` }}
              role="img" aria-label={`Course progress ${progress}%`}
            >
              <div className="flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full bg-navy-950/40 backdrop-blur">
                <span className="font-display text-2xl font-extrabold leading-none">{progress}%</span>
                <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/70">Complete</span>
              </div>
            </div>
            <div className="text-xs">
              <p className="font-bold uppercase tracking-wider text-white/70">Your progress</p>
              <p className="mt-1 text-lg font-extrabold">{completedCount} <span className="text-sm font-semibold text-white/70">of {totalLessons} lessons</span></p>
              <p className="mt-1 text-white/80">{progress >= 100 ? 'Course completed — great work!' : nextLesson ? `Next: ${nextLesson.title}` : 'Start your first lesson'}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Main */}
        <div ref={contentRef} className="min-w-0 space-y-5">
          {selected ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">{selected.moduleTitle}</p>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white sm:text-lg">{selected.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  {selected.status === 'completed' ? (
                    <Badge variant="emerald" icon={CheckCircle2} size="md">Completed</Badge>
                  ) : (
                    <Badge variant="amber" size="md">In progress</Badge>
                  )}
                  <Badge variant="slate" icon={Clock} size="md">{selected.durationMinutes} min</Badge>
                  <Badge variant="indigo" size="md">{selected.type === 'video' ? 'Video' : selected.type === 'pdf' ? 'PDF notes' : 'Quiz'}</Badge>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {selected.type === 'pdf' ? (
                  <PdfViewerMock lesson={selected} courseTitle={course.title} />
                ) : (
                  <VideoPlayerMock lesson={selected} courseTitle={course.title} />
                )}

                <div className="mt-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">About this lesson</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{selected.description}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{selected.contentSummary}</p>
                  <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Key takeaways</p>
                    <ul className="mt-2.5 space-y-2">
                      {selected.keyPoints.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" /> {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-5 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center">
                  {selected.status === 'completed' ? (
                    <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> You’ve completed this lesson. Great work!
                    </p>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Finished this lesson? Mark it complete to unlock <span className="font-semibold text-slate-700 dark:text-slate-200">{nextLesson && nextLesson.id !== selected.id ? `“${nextLesson.title}”` : 'the next lesson'}</span>.
                    </p>
                  )}
                  <div className="flex shrink-0 items-center gap-2">
                    {selected.status === 'available' && nextLesson && nextLesson.id !== selected.id && (
                      <Button variant="outline" onClick={() => setSelectedId(nextLesson.id)}>Skip for now</Button>
                    )}
                    <Button
                      icon={CheckCircle2}
                      loading={completing}
                      disabled={selected.status !== 'available'}
                      onClick={handleMarkComplete}
                      variant={selected.status === 'completed' ? 'outline' : 'primary'}
                    >
                      {selected.status === 'completed' ? 'Completed' : completing ? 'Saving progress…' : 'Mark as complete'}
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-6"><ErrorState compact title="No lessons yet" message="This course doesn’t have any lessons published yet." /></Card>
          )}

          {/* Course overview / syllabus */}
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><ListVideo className="h-[18px] w-[18px]" aria-hidden="true" /></span>
              <div>
                <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Syllabus Overview</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{modules.length} modules · {totalLessons} lessons · {course.credits} credits</p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {modules.map((mod, index) => {
                const done = mod.lessons.filter((l) => l.status === 'completed').length;
                return (
                  <div key={mod.id} className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100"><span className="mr-1.5 text-slate-600 dark:text-slate-400">Module {index + 1}</span>{mod.title}</p>
                      <Badge variant={done === mod.lessons.length ? 'emerald' : 'slate'}>{done}/{mod.lessons.length}</Badge>
                    </div>
                    <ProgressBar value={mod.lessons.length ? (done / mod.lessons.length) * 100 : 0} height="xs" className="mt-3" barClassName="bg-gradient-to-r from-emerald-400 to-teal-500" label={`${mod.title} progress`} />
                  </div>
                );
              })}
            </div>
          </Card>

          <DiscussionBoard courseId={course.id} />
        </div>

        {/* Sidebar */}
        <aside aria-label="Course details" className="space-y-5 xl:sticky xl:top-[88px] xl:self-start">
          {/* Course content */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white"><BookOpen className="h-4 w-4 text-brand-600 dark:text-brand-300" aria-hidden="true" /> Course Content</h2>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{completedCount}/{totalLessons} done</span>
              </div>
              <ProgressBar value={progress} className="mt-3" barClassName="bg-gradient-to-r from-emerald-400 to-teal-500" label="Course content progress" />
              {progress >= 100 && (
                <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> All lessons completed
                </p>
              )}
            </div>
            <div className="max-h-[460px] overflow-y-auto p-2.5">
              {modules.map((mod, mIndex) => {
                const isCollapsed = collapsedModules[mod.id] && !mod.lessons.some((l) => l.id === selectedId);
                const doneInModule = mod.lessons.filter((l) => l.status === 'completed').length;
                return (
                  <div key={mod.id} className="mb-1.5">
                    <button
                      type="button"
                      onClick={() => setCollapsedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))}
                      aria-expanded={!isCollapsed}
                      className="focus-ring flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-left text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform', isCollapsed && '-rotate-90')} aria-hidden="true" />
                        <span className="truncate">Module {mIndex + 1}: {mod.title}</span>
                      </span>
                      <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold', doneInModule === mod.lessons.length ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400')}>{doneInModule}/{mod.lessons.length}</span>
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
                              title={locked ? 'Complete the previous lesson to unlock' : lesson.title}
                              className={cn(
                                'focus-ring flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs transition',
                                active
                                  ? 'bg-brand-50 font-bold text-brand-800 ring-1 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/30'
                                  : locked
                                    ? 'cursor-not-allowed text-slate-400 opacity-70 dark:text-slate-600'
                                    : 'font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60',
                              )}
                            >
                              <span className={cn(
                                'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
                                completed ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : active ? 'bg-brand-600 text-white'
                                    : locked ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
                              )}>
                                {completed ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : locked ? <Lock className="h-3 w-3" aria-hidden="true" /> : lesson.type === 'pdf' ? <FileText className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="ml-0.5 h-3 w-3" aria-hidden="true" />}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate">{lesson.title}</span>
                                <span className="mt-0.5 block text-[10px] font-medium text-slate-600 dark:text-slate-400">{lesson.type === 'pdf' ? 'PDF notes' : lesson.type === 'quiz' ? 'Quiz' : 'Video'} · {lesson.durationMinutes} min{locked ? ' · Locked' : ''}</span>
                              </span>
                              {active && <span className="shrink-0 rounded-full bg-brand-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">Now</span>}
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
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white"><ClipboardList className="h-4 w-4 text-saffron-600 dark:text-saffron-400" aria-hidden="true" /> Course Assignments</h2>
              <Link to="/student/assignments" className="focus-ring inline-flex items-center gap-1 rounded-lg text-[11px] font-bold text-brand-600 hover:text-brand-700 dark:text-brand-300">
                {t('viewAll')} <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
            {assignments.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">No assignments posted for this course yet.</p>
            ) : (
              <ul className="mt-3.5 space-y-2">
                {assignments.map((a) => {
                  const meta = ASSIGNMENT_STATUS_META[a.status];
                  return (
                    <li key={a.id}>
                      <Link to={`/student/assignments/${a.id}`} className="focus-ring group flex items-start gap-2.5 rounded-xl border border-slate-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/40 dark:border-slate-800 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-300">{a.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Due {formatDate(a.dueDate)} · {a.maxMarks} marks</p>
                          <div className="mt-1.5"><Badge variant={meta.variant as BadgeVariant} dot>{meta.label}</Badge></div>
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
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Your faculty</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={teacher.name} color={teacher.avatarColor} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{teacher.name}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{teacher.designation}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-600 dark:text-slate-400">{teacher.qualification} · {teacher.experienceYears} yrs exp.</p>
              </div>
            </div>
            {teacher.bio && <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{teacher.bio}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
