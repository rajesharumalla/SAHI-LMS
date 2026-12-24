import { useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen, CalendarDays, Clock, Filter, GraduationCap, Layers, MapPin, Search, Users, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { listCourses, type CourseWithMeta } from '../../services/courseService';
import { courseIconFor } from '../../lib/courseVisuals';
import { COURSE_GRADIENTS, cn, formatClock, timeToMinutes } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';

/** Teacher → My Classes: courses assigned to the signed-in faculty member with syllabus and schedule. */
export default function TeacherClasses() {
  useDocumentTitle('My Classes');
  const { user } = useApp();
  const teacherId = user?.linkedId ?? 't1';
  const { data, loading, error, refetch } = useApi<CourseWithMeta[]>(() => listCourses({ teacherId }), [teacherId]);
  const [searchParams] = useSearchParams();
  const searchFromLink = searchParams.get('search') ?? '';
  const [search, setSearch] = useState(searchFromLink);
  const [syllabusCourse, setSyllabusCourse] = useState<CourseWithMeta | null>(null);

  useEffect(() => { setSearch(searchFromLink); }, [searchFromLink]);

  const courses = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.className.toLowerCase().includes(q));
  }, [courses, search]);

  const totalStudents = useMemo(() => new Set(courses.flatMap((c) => c.enrolledStudentIds)).size, [courses]);
  const totalLessons = courses.reduce((sum, c) => sum + c.lessonCount, 0);
  const weeklyPeriods = courses.reduce((sum, c) => sum + c.schedule.length, 0);

  if (error && !data) {
    return (
      <div>
        <PageHeader title={tr('My Classes')} description={tr('Courses you are currently teaching, their syllabus and weekly schedule.')} />
        <Card className="p-6"><ErrorState title={tr('Couldn’t load your classes')} message={error} onRetry={refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={tr('My Classes')}
        description={tr('Courses you are currently teaching, their syllabus and weekly schedule.')}
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: tr('Courses assigned'), value: courses.length, sub: tr('this academic year'), icon: BookOpen, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Students taught'), value: totalStudents, sub: tr('unique students across classes'), icon: Users, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Lessons available'), value: totalLessons, sub: tr('across all modules'), icon: Layers, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Periods per week'), value: weeklyPeriods, sub: tr('scheduled on your timetable'), icon: CalendarDays, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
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

      {/* Search */}
      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('Search your classes by title, code or class…')} aria-label={tr('Search classes')} className="input-base pl-10" />
          </div>
          {search && <Button variant="ghost" size="sm" icon={X} onClick={() => setSearch('')}>{tr('Clear')}</Button>}
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}{tr('of {0} course{1}', courses.length, courses.length === 1 ? '' : 's')}</p>
        )}
      </Card>

      {loading && !data ? (
        <div className="mt-5"><PageSkeleton cards={3} /></div>
      ) : filtered.length === 0 ? (
        <Card className="mt-5 p-6">
          <EmptyState
            icon={BookOpen}
            title={courses.length === 0 ? tr('No classes assigned yet') : tr('No classes match your search')}
            description={courses.length === 0 ? tr('When the administration assigns courses to you, they will appear here with their syllabus and schedule.') : tr('Try a different keyword or clear the search to see all your classes.')}
            action={courses.length > 0 ? <Button size="sm" variant="outline" onClick={() => setSearch('')}>{tr('Clear search')}</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((course, i) => {
            const Icon = courseIconFor(course.icon);
            const sortedSchedule = [...course.schedule].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
            return (
              <motion.article
                key={course.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(i * 0.05, 0.3) }}
                className="card card-hover flex flex-col overflow-hidden"
              >
                <div className={cn('relative p-4 ', COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo)}>
                  <div className="relative flex items-start justify-between gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/75 dark:bg-white/10"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span className="rounded-lg bg-white/75 dark:bg-black/20 px-2 py-0.5 text-xs font-semibold ">{course.code}</span>
                  </div>
                  <h2 className="relative mt-3 font-display text-base font-semibold leading-snug tracking-tight">{course.title}</h2>
                  <p className="relative mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('{0} · {1} credits', course.className, course.credits)}</p>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">{course.description}</p>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 py-2 text-center dark:bg-slate-800/50">
                    <div>
                      <p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{course.studentCount}</p>
                      <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Students')}</p>
                    </div>
                    <div className="border-x border-slate-200/70 dark:border-slate-700/70">
                      <p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{course.moduleCount}</p>
                      <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Modules')}</p>
                    </div>
                    <div>
                      <p className="font-display text-lg font-semibold leading-none text-slate-900 dark:text-white">{course.lessonCount}</p>
                      <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Lessons')}</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Weekly schedule')}</p>
                    {sortedSchedule.length === 0 ? (
                      <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-300">{tr('No periods scheduled yet, contact the admin office.')}</p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {sortedSchedule.map((slot) => (
                          <span key={slot.id} className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                            <Clock className="h-3 w-3" aria-hidden="true" /> {tr(slot.day.slice(0, 3))} · {formatClock(slot.start)} · {slot.room}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">
                      <GraduationCap className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> {course.stream}
                    </span>
                    <Button size="xs" variant="outline" icon={BookOpen} onClick={() => setSyllabusCourse(course)}>{tr('View syllabus')}</Button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Syllabus modal */}
      <Modal
        open={Boolean(syllabusCourse)}
        onClose={() => setSyllabusCourse(null)}
        title={syllabusCourse?.title ?? tr('Syllabus')}
        description={syllabusCourse ? tr('{0} · {1} · {2} module{3} · {4} lesson{5}', syllabusCourse.code, syllabusCourse.className, syllabusCourse.moduleCount, syllabusCourse.moduleCount === 1 ? '' : 's', syllabusCourse.lessonCount, syllabusCourse.lessonCount === 1 ? '' : 's') : undefined}
        size="lg"
        footer={<Button variant="outline" onClick={() => setSyllabusCourse(null)}>{tr('Close')}</Button>}
      >
        {syllabusCourse && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{syllabusCourse.description}</p>
            {syllabusCourse.modules.length === 0 ? (
              <EmptyState compact icon={BookOpen} title={tr('No modules yet')} description={tr('Syllabus modules for this course haven’t been added yet.')} />
            ) : (
              <ol className="space-y-3">
                {syllabusCourse.modules.map((mod, mi) => (
                  <li key={mod.id} className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800">
                    <div className="flex items-center gap-3 bg-slate-50 px-4 py-3 dark:bg-slate-800/50">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-xs font-semibold text-white">{mi + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{mod.title}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{tr('{0} lesson{1}', mod.lessons.length, mod.lessons.length === 1 ? '' : 's')}</p>
                      </div>
                      <Badge variant="indigo">{tr('{0} min', mod.lessons.reduce((s, l) => s + l.durationMinutes, 0))}</Badge>
                    </div>
                    {mod.lessons.length > 0 && (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {mod.lessons.map((lesson) => (
                          <li key={lesson.id} className="flex items-center gap-3 px-4 py-2">
                            <span className={cn('h-2 w-2 shrink-0 rounded-full', lesson.type === 'video' ? 'bg-brand-500' : lesson.type === 'pdf' ? 'bg-saffron-500' : 'bg-emerald-500')} aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 dark:text-slate-200">{lesson.title}</span>
                            <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('{0} · {1} min', tr(lesson.type), lesson.durationMinutes)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {syllabusCourse.schedule.length > 0 && (
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Weekly schedule')}</p>
                <ul className="mt-2 space-y-1.5">
                  {[...syllabusCourse.schedule].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)).map((slot) => (
                    <li key={slot.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                      <span className="w-20 font-semibold text-slate-800 dark:text-slate-100">{tr(slot.day)}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3 text-brand-500" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</span>
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-300"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
