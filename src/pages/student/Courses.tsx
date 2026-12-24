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
import { tr, useLanguage } from '../../lib/tr';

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
        title={tr('Enrolled Courses')}
        description={tr('Pick up right where you left off. Your lessons unlock one by one as you complete them.')}
        actions={
          <div className="w-full sm:w-64">
            <Input
              type="search" placeholder={tr('Search your courses…')} aria-label={tr('Search enrolled courses')} leadingIcon={Search}
              value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 rounded-xl"
            />
          </div>
        }
      />

      {error ? (
        <Card className="p-6"><ErrorState title={tr('Couldn’t load your courses')} message={error} onRetry={refetch} /></Card>
      ) : !courses || courses.length === 0 ? (
        <Card className="p-6">
          <EmptyState icon={BookOpen} title={tr('No enrolled courses yet')} description={tr('Once your school enrolls you in courses, they will show up here with lessons and progress.')} />
        </Card>
      ) : (
        <>
          {/* Summary strip */}
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <Card className="flex items-center gap-4 p-4">
              <div>
                <p className="font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{courses.length}</p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Courses this academic year')}</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4 p-4">
              <div>
                <p className="font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{completedLessons}<span className="text-base font-semibold text-slate-600 dark:text-slate-300"> / {totalLessons}</span></p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Lessons completed')}</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-semibold leading-none text-slate-900 dark:text-white">{avg}%</p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Average progress')}</p>
                <ProgressBar value={avg} className="mt-2" height="xs" label={tr('Average course progress')} />
              </div>
            </Card>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-6">
              <EmptyState compact icon={Search} title={tr('No courses match your search')} description={tr('Nothing found for “{0}”. Try a different course name, code or teacher.', search)} action={<Button variant="outline" size="sm" onClick={() => setSearch('')}>{tr('Clear search')}</Button>} />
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
  useLanguage();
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
      <div className={cn('relative h-32 overflow-hidden p-5 ', gradient)}>
        <div className="relative flex items-start justify-between gap-2">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/75 dark:bg-white/10">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded-full bg-white/75 dark:bg-white/10 px-3 py-0.5 text-xs font-semibold">{course.code}</span>
            <span className="rounded-full bg-white/75 dark:bg-black/20 px-3 py-0.5 text-xs font-medium">{tr('{0} credits', course.credits)}</span>
          </div>
        </div>
        <p className="relative mt-2 line-clamp-1 text-sm font-medium text-slate-600 dark:text-slate-300">{course.className}</p>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-lg font-semibold leading-snug tracking-tight text-slate-900 dark:text-white">
            <Link to={`/student/courses/${course.id}`} className="focus-ring rounded transition hover:text-brand-600 dark:hover:text-brand-300">{course.title}</Link>
          </h2>
          {complete ? <Badge variant="emerald" icon={CheckCircle2}>{tr('Completed')}</Badge> : <Badge variant="indigo">{course.progress}%</Badge>}
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {course.teacherName} · {course.teacherDesignation}
        </p>
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{course.description}</p>

        {/* Progress */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">{tr('Course progress')}</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100">{tr('{0} / {1} lessons', course.completedCount, course.totalLessons)}</span>
          </div>
          <ProgressBar
            value={course.progress}
            delay={0.15 + index * 0.05}
            barClassName={complete ? 'bg-emerald-500' : 'bg-brand-400'}
            label={tr('{0} progress', course.title)}
          />
        </div>

        {/* Next lesson */}
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 dark:bg-slate-900 dark:text-brand-300">
            {complete ? <CheckCircle2 className="h-[18px] w-[18px]" aria-hidden="true" /> : <PlayCircle className="h-[18px] w-[18px]" aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{complete ? tr('All lessons done') : tr('Next up')}</p>
            <p className="line-clamp-2 break-words text-sm font-medium text-slate-800 dark:text-slate-100">
              {complete ? tr('Revise any lesson anytime') : course.nextLesson?.title ?? tr('Start your first lesson')}
            </p>
          </div>
          {!complete && course.nextLesson && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300"><Clock className="h-3 w-3" aria-hidden="true" />{' '}{tr('{0} min', course.nextLesson.durationMinutes)}</span>
          )}
        </div>

        <Link
          to={`/student/courses/${course.id}`}
          className="focus-ring mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-700 "
        >
          {complete ? tr('Review course') : course.progress === 0 ? tr('Start learning') : tr('Continue learning')}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </motion.article>
  );
}
