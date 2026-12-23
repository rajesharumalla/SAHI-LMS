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
        <PageHeader title="My Classes" description="Courses you are currently teaching, their syllabus and weekly schedule." />
        <Card className="p-6"><ErrorState title="Couldn’t load your classes" message={error} onRetry={refetch} /></Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="My Classes"
        description="Courses you are currently teaching, their syllabus and weekly schedule."
      />

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Courses assigned', value: courses.length, sub: 'this academic year', icon: BookOpen, tile: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
          { label: 'Students taught', value: totalStudents, sub: 'unique students across classes', icon: Users, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
          { label: 'Lessons available', value: totalLessons, sub: 'across all modules', icon: Layers, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
          { label: 'Periods per week', value: weeklyPeriods, sub: 'scheduled on your timetable', icon: CalendarDays, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300' },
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

      {/* Search */}
      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your classes by title, code or class…" aria-label="Search classes" className="input-base pl-10" />
          </div>
          {search && <Button variant="ghost" size="sm" icon={X} onClick={() => setSearch('')}>Clear</Button>}
        </div>
        {data && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Showing <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> of {courses.length} course{courses.length === 1 ? '' : 's'}
          </p>
        )}
      </Card>

      {loading && !data ? (
        <div className="mt-5"><PageSkeleton cards={3} /></div>
      ) : filtered.length === 0 ? (
        <Card className="mt-5 p-6">
          <EmptyState
            icon={BookOpen}
            title={courses.length === 0 ? 'No classes assigned yet' : 'No classes match your search'}
            description={courses.length === 0 ? 'When the administration assigns courses to you, they will appear here with their syllabus and schedule.' : 'Try a different keyword or clear the search to see all your classes.'}
            action={courses.length > 0 ? <Button size="sm" variant="outline" onClick={() => setSearch('')}>Clear search</Button> : undefined}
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
                <div className={cn('relative bg-gradient-to-br p-4 text-white', COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo)}>
                  <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" aria-hidden="true" />
                  <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15 blur-xl" aria-hidden="true" />
                  <div className="relative flex items-start justify-between gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span className="rounded-lg bg-black/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur">{course.code}</span>
                  </div>
                  <h2 className="relative mt-3 font-display text-base font-extrabold leading-snug tracking-tight">{course.title}</h2>
                  <p className="relative mt-0.5 text-[11px] font-semibold text-white/80">{course.className} · {course.credits} credits</p>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{course.description}</p>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 py-2.5 text-center dark:bg-slate-800/50">
                    <div>
                      <p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{course.studentCount}</p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Students</p>
                    </div>
                    <div className="border-x border-slate-200/70 dark:border-slate-700/70">
                      <p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{course.moduleCount}</p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Modules</p>
                    </div>
                    <div>
                      <p className="font-display text-lg font-extrabold leading-none text-slate-900 dark:text-white">{course.lessonCount}</p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Lessons</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Weekly schedule</p>
                    {sortedSchedule.length === 0 ? (
                      <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">No periods scheduled yet — contact the admin office.</p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {sortedSchedule.map((slot) => (
                          <span key={slot.id} className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                            <Clock className="h-3 w-3" aria-hidden="true" /> {slot.day.slice(0, 3)} · {formatClock(slot.start)} · {slot.room}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <GraduationCap className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> {course.stream}
                    </span>
                    <Button size="xs" variant="outline" icon={BookOpen} onClick={() => setSyllabusCourse(course)}>View syllabus</Button>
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
        title={syllabusCourse?.title ?? 'Syllabus'}
        description={syllabusCourse ? `${syllabusCourse.code} · ${syllabusCourse.className} · ${syllabusCourse.moduleCount} module${syllabusCourse.moduleCount === 1 ? '' : 's'} · ${syllabusCourse.lessonCount} lesson${syllabusCourse.lessonCount === 1 ? '' : 's'}` : undefined}
        size="lg"
        footer={<Button variant="outline" onClick={() => setSyllabusCourse(null)}>Close</Button>}
      >
        {syllabusCourse && (
          <div className="space-y-4">
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{syllabusCourse.description}</p>
            {syllabusCourse.modules.length === 0 ? (
              <EmptyState compact icon={BookOpen} title="No modules yet" description="Syllabus modules for this course haven’t been added yet." />
            ) : (
              <ol className="space-y-3">
                {syllabusCourse.modules.map((mod, mi) => (
                  <li key={mod.id} className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800">
                    <div className="flex items-center gap-3 bg-slate-50 px-4 py-3 dark:bg-slate-800/50">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-[11px] font-extrabold text-white">{mi + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-slate-900 dark:text-white">{mod.title}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">{mod.lessons.length} lesson{mod.lessons.length === 1 ? '' : 's'}</p>
                      </div>
                      <Badge variant="indigo">{mod.lessons.reduce((s, l) => s + l.durationMinutes, 0)} min</Badge>
                    </div>
                    {mod.lessons.length > 0 && (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {mod.lessons.map((lesson) => (
                          <li key={lesson.id} className="flex items-center gap-3 px-4 py-2.5">
                            <span className={cn('h-2 w-2 shrink-0 rounded-full', lesson.type === 'video' ? 'bg-brand-500' : lesson.type === 'pdf' ? 'bg-saffron-500' : 'bg-emerald-500')} aria-hidden="true" />
                            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">{lesson.title}</span>
                            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">{lesson.type} · {lesson.durationMinutes} min</span>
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
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Weekly schedule</p>
                <ul className="mt-2 space-y-1.5">
                  {[...syllabusCourse.schedule].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)).map((slot) => (
                    <li key={slot.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                      <span className="w-20 font-bold text-slate-800 dark:text-slate-100">{slot.day}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3 text-brand-500" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</span>
                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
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
