import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, CheckCircle2, Clock, PlayCircle, Search, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getStudentCourses } from '../../services/courseService';
import type { EnrolledCourse } from '../../services/courseService';
import { COURSE_GRADIENTS, cn } from '../../lib/utils';
import { courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ProgressBar } from '../../components/ui/Progress';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';

/** Student → Enrolled Courses catalogue with progress and continue CTA. */
export default function StudentCourses() {
  useDocumentTitle('Enrolled Courses');
  const { user } = useApp();
  const studentId = user?.linkedId ?? 's1';
  const [search, setSearch] = useState('');

  const { data: courses, loading, error, refetch } = useApi(() => getStudentCourses(studentId), [studentId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!courses) return [];
    if (!q) return courses;
    return courses.filter((c) => c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.teacherName.toLowerCase().includes(q));
  }, [courses, search]);

  if (loading && !courses) return <PageSkeleton cards={3} />;

  const totalLessons = (courses ?? []).reduce((s, c) => s + c.totalLessons, 0);
  const completedLessons = (courses ?? []).reduce((s, c) => s + c.completedCount, 0);
  const avg = courses && courses.length > 0 ? Math.round(courses.reduce((s, c) => s + c.progress, 0) / courses.length) : 0;

  return (
    <div>
      <PageHeader
        title="Enrolled Courses"
        description="Pick up right where you left off. Your lessons unlock one by one as you complete them."
        actions={
          <div className="w-full sm:w-64">
            <Input
              type="search" placeholder="Search your courses…" aria-label="Search enrolled courses" leadingIcon={Search}
              value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 rounded-xl"
            />
          </div>
        }
      />

      {error ? (
        <Card className="p-6"><ErrorState title="Couldn’t load your courses" message={error} onRetry={refetch} /></Card>
      ) : !courses || courses.length === 0 ? (
        <Card className="p-6">
          <EmptyState icon={BookOpen} title="No enrolled courses yet" description="Once your school enrolls you in courses, they will show up here with lessons and progress." />
        </Card>
      ) : (
        <>
          {/* Summary strip */}
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <Card className="flex items-center gap-4 p-4">
              <span className="icon-tile bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><BookOpen className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <p className="font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{courses.length}</p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Courses this academic year</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4 p-4">
              <span className="icon-tile bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <p className="font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{completedLessons}<span className="text-base font-bold text-slate-600 dark:text-slate-400"> / {totalLessons}</span></p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Lessons completed</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4 p-4">
              <span className="icon-tile bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300"><PlayCircle className="h-5 w-5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-extrabold leading-none text-slate-900 dark:text-white">{avg}%</p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Average progress</p>
                <ProgressBar value={avg} className="mt-2" height="xs" label="Average course progress" />
              </div>
            </Card>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-6">
              <EmptyState compact icon={Search} title="No courses match your search" description={`Nothing found for “${search}”. Try a different course name, code or teacher.`} action={<Button variant="outline" size="sm" onClick={() => setSearch('')}>Clear search</Button>} />
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
              {filtered.map((course, index) => (
                <CourseCard key={course.id} course={course} index={index} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CourseCard({ course, index }: { course: EnrolledCourse; index: number }) {
  const Icon = courseIconFor(course.icon);
  const gradient = COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo;
  const complete = course.progress >= 100;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06 }}
      className="card card-hover group flex flex-col overflow-hidden"
    >
      {/* Cover */}
      <div className={cn('relative h-32 overflow-hidden bg-gradient-to-br p-5 text-white', gradient)}>
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-50" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/15 blur-xl" aria-hidden="true" />
        <div className="relative flex items-start justify-between gap-2">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur">{course.code}</span>
            <span className="rounded-full bg-navy-950/25 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur">{course.credits} credits</span>
          </div>
        </div>
        <p className="relative mt-2 line-clamp-1 text-[13px] font-semibold text-white/85">{course.className}</p>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white">
            <Link to={`/student/courses/${course.id}`} className="focus-ring rounded transition hover:text-brand-600 dark:hover:text-brand-300">{course.title}</Link>
          </h2>
          {complete ? <Badge variant="emerald" icon={CheckCircle2}>Completed</Badge> : <Badge variant="indigo">{course.progress}%</Badge>}
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {course.teacherName} · {course.teacherDesignation}
        </p>
        <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">{course.description}</p>

        {/* Progress */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Course progress</span>
            <span className="font-bold text-slate-800 dark:text-slate-100">{course.completedCount} / {course.totalLessons} lessons</span>
          </div>
          <ProgressBar
            value={course.progress}
            delay={0.15 + index * 0.05}
            barClassName={complete ? 'bg-gradient-to-r from-emerald-400 to-teal-500' : 'bg-gradient-to-r from-brand-500 to-saffron-500'}
            label={`${course.title} progress`}
          />
        </div>

        {/* Next lesson */}
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm dark:bg-slate-900 dark:text-brand-300">
            {complete ? <CheckCircle2 className="h-[18px] w-[18px]" aria-hidden="true" /> : <PlayCircle className="h-[18px] w-[18px]" aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">{complete ? 'All lessons done' : 'Next up'}</p>
            <p className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              {complete ? 'Revise any lesson anytime' : course.nextLesson?.title ?? 'Start your first lesson'}
            </p>
          </div>
          {!complete && course.nextLesson && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400"><Clock className="h-3 w-3" aria-hidden="true" /> {course.nextLesson.durationMinutes} min</span>
          )}
        </div>

        <Link
          to={`/student/courses/${course.id}`}
          className="focus-ring mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-4 text-sm font-bold text-white shadow-indigo transition hover:from-brand-700 hover:to-brand-600 "
        >
          {complete ? 'Review course' : course.progress === 0 ? 'Start learning' : 'Continue learning'}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </motion.article>
  );
}
