import { useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle, BookOpen, CalendarClock, CalendarDays, Clock, Filter, GraduationCap, Layers, MapPin,
  Pencil, Plus, RefreshCw, Search, Trash2, UserRound, Users, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useApi } from '../../hooks/useApi';
import { useEditWatch } from '../../hooks/useEditWatch';
import { EditNotice } from '../../components/ui/EditNotice';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  DAY_ORDER, addScheduleSlot, createCourse, deleteCourse, deleteScheduleSlot, getCourseById, listCourses, updateCourse,
  type CourseInput, type CourseWithMeta,
} from '../../services/courseService';
import { listTeachers } from '../../services/teacherService';
import { CLASS_OPTIONS, streamForClass } from '../../services/studentService';
import type { CourseColor, CourseIcon, Weekday } from '../../types';
import { COURSE_GRADIENTS, cn, formatClock } from '../../lib/utils';
import { COURSE_ICONS, courseIconFor } from '../../lib/courseVisuals';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { PageSkeleton } from '../../components/ui/PageSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { tr } from '../../lib/tr';
import { CountUp } from '../../components/ui/AnimatedCounter';
import { RefreshList } from '../../components/ui/RefreshList';

const COLORS: CourseColor[] = ['indigo', 'sky', 'violet', 'emerald', 'rose', 'amber', 'teal', 'orange'];
const ICONS = Object.keys(COURSE_ICONS) as CourseIcon[];

interface CourseForm {
  title: string; code: string; description: string; teacherId: string; className: string; credits: string;
  color: CourseColor; icon: CourseIcon; syllabus: string;
  addSlot: boolean; day: Weekday; start: string; end: string; room: string;
}

const EMPTY_FORM: CourseForm = {
  title: '', code: '', description: '', teacherId: '', className: 'Class 11 - Science', credits: '4',
  color: 'indigo', icon: 'book', syllabus: '',
  addSlot: false, day: 'Monday', start: '09:00', end: '10:00', room: '',
};

function validateCourse(f: CourseForm): Partial<Record<keyof CourseForm, string>> {
  const e: Partial<Record<keyof CourseForm, string>> = {};
  if (f.title.trim().length < 3) e.title = tr('Course title must be at least 3 characters.');
  if (!/^[A-Za-z]{2,6}[- ]?\d{2,4}$/.test(f.code.trim())) e.code = tr('Use a format like CS301 or MATH-201.');
  if (f.description.trim().length < 15) e.description = tr('Add a short description (at least 15 characters).');
  if (!f.teacherId) e.teacherId = tr('Assign a teacher to this course.');
  const credits = Number(f.credits);
  if (!Number.isFinite(credits) || credits < 1 || credits > 6) e.credits = tr('Credits must be between 1 and 6.');
  if (f.addSlot) {
    if (!f.room.trim()) e.room = tr('Room / venue is required.');
    if (!f.start || !f.end || f.start >= f.end) e.end = tr('End time must be after the start time.');
  }
  return e;
}

function formFromCourse(course: CourseWithMeta): CourseForm {
  return {
    title: course.title, code: course.code, description: course.description, teacherId: course.teacherId,
    className: course.className, credits: String(course.credits), color: course.color, icon: course.icon,
    syllabus: '', addSlot: false, day: 'Monday', start: '09:00', end: '10:00', room: '',
  };
}

/** Admin → Courses: catalogue management, teacher assignment, syllabus creation and schedule slots. */
export default function AdminCourses() {
  useDocumentTitle('Courses');
  const { toast, t } = useApp();

  const [searchParams] = useSearchParams();
  const searchFromLink = searchParams.get('search') ?? '';
  const [searchInput, setSearchInput] = useState(searchFromLink);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');

  useEffect(() => {
    setSearchInput(searchFromLink);
    setClassFilter('');
    setTeacherFilter('');
  }, [searchFromLink]);

  const { data: courses, loading, error, refetch, setData } = useApi(() => listCourses(), []);
  const { data: teacherPage } = useApi(() => listTeachers({ pageSize: 100, sortBy: 'name', sortDir: 'asc' }), []);
  const teachers = teacherPage?.data ?? [];

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Course form state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CourseWithMeta | null>(null);
  const [form, setForm] = useState<CourseForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CourseForm, string>>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Schedule modal
  const [scheduleHeld, setScheduleCourse] = useState<CourseWithMeta | null>(null);
  const scheduleCourse = scheduleHeld && (courses?.find((c) => c.id === scheduleHeld.id) ?? scheduleHeld);
  const [slotDay, setSlotDay] = useState<Weekday>('Monday');
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [slotRoom, setSlotRoom] = useState('');
  const [slotError, setSlotError] = useState('');
  const [slotBusy, setSlotBusy] = useState(false);
  const [removingSlotId, setRemovingSlotId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<CourseWithMeta | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, teacherId: teachers[0]?.id ?? '', className: CLASS_OPTIONS[2] ?? CLASS_OPTIONS[0] });
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (course: CourseWithMeta) => {
    setEditing(course);
    setForm(formFromCourse(course));
    setErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const watch = useEditWatch(formOpen, editing, getCourseById, formFromCourse);

  const setField = <K extends keyof CourseForm>(key: K, value: CourseForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (formError) setFormError('');
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validateCourse(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError(tr('Please fix the highlighted fields before saving.'));
      return;
    }
    setSaving(true);
    setFormError('');
    const payload: CourseInput = {
      title: form.title.trim(), code: form.code.trim(), description: form.description.trim(), teacherId: form.teacherId,
      className: form.className, stream: streamForClass(form.className), credits: Number(form.credits),
      color: form.color, icon: form.icon,
      syllabus: !editing ? form.syllabus : undefined,
      schedule: form.addSlot ? { day: form.day, start: form.start, end: form.end, room: form.room.trim() } : null,
    };
    try {
      if (editing) {
        const updated = await updateCourse(editing.id, payload);
        setData((prev) => (prev ? prev.map((c) => (c.id === updated.id ? updated : c)) : prev));
        toast(tr('Course updated'), { description: tr('{0} ({1}) was saved successfully.', updated.title, updated.code), variant: 'success' });
      } else {
        const created = await createCourse(payload);
        await refetch();
        toast(tr('Course created'), {
          description: tr('{0} ({1}) is now live with {2} lesson{3}.', created.title, created.code, created.lessonCount, created.lessonCount === 1 ? '' : 's'),
          variant: 'success',
        });
      }
      setFormOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The course could not be saved. Please try again.';
      setFormError(message);
      toast(editing ? tr('Could not update course') : tr('Could not create course'), { description: message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCourse(deleteTarget.id);
      toast(tr('Course removed'), { description: tr('{0} and its timetable slots, assignments and enrolments were removed.', deleteTarget.title), variant: 'success' });
      setDeleteTarget(null);
      await refetch();
    } catch (err) {
      toast(tr('Could not delete course'), { description: err instanceof Error ? err.message : tr('Please try again.'), variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  // ----- Schedule management -----
  const openSchedule = (course: CourseWithMeta) => {
    setScheduleCourse(course);
    setSlotDay('Monday');
    setSlotStart('09:00');
    setSlotEnd('10:00');
    setSlotRoom('');
    setSlotError('');
  };

  const refreshCourseSchedule = async (courseId: string) => {
    const fresh = await getCourseById(courseId);
    setData((prev) => (prev ? prev.map((c) => (c.id === fresh.id ? fresh : c)) : prev));
    setScheduleCourse(fresh);
  };

  const handleAddSlot = async () => {
    if (!scheduleCourse) return;
    setSlotError('');
    if (!slotRoom.trim()) { setSlotError(tr('Room / venue is required.')); return; }
    if (!slotStart || !slotEnd || slotStart >= slotEnd) { setSlotError(tr('Class end time must be after the start time.')); return; }
    setSlotBusy(true);
    try {
      await addScheduleSlot(scheduleCourse.id, { day: slotDay, start: slotStart, end: slotEnd, room: slotRoom.trim() });
      await refreshCourseSchedule(scheduleCourse.id);
      setSlotRoom('');
      toast(tr('Class scheduled'), { description: tr('{0} added on {1}, {2} – {3}.', scheduleCourse.title, slotDay, formatClock(slotStart), formatClock(slotEnd)), variant: 'success' });
    } catch (err) {
      setSlotError(err instanceof Error ? err.message : tr('Could not add this slot.'));
    } finally {
      setSlotBusy(false);
    }
  };

  const handleRemoveSlot = async (slotId: string) => {
    if (!scheduleCourse) return;
    setRemovingSlotId(slotId);
    setSlotError('');
    try {
      await deleteScheduleSlot(slotId);
      await refreshCourseSchedule(scheduleCourse.id);
      toast(tr('Period removed'), { description: tr('The period was removed from the timetable.'), variant: 'success' });
    } catch (err) {
      setSlotError(err instanceof Error ? err.message : tr('Could not remove this slot.'));
    } finally {
      setRemovingSlotId(null);
    }
  };

  const filtered = useMemo(() => {
    const list = courses ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((c) => {
      const matchesSearch = !q || c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.teacherName.toLowerCase().includes(q);
      return matchesSearch && (!classFilter || c.className === classFilter) && (!teacherFilter || c.teacherId === teacherFilter);
    });
  }, [courses, search, classFilter, teacherFilter]);

  const hasFilters = Boolean(search || classFilter || teacherFilter);
  const clearFilters = () => { setSearchInput(''); setSearch(''); setClassFilter(''); setTeacherFilter(''); };
  const totalStudents = (courses ?? []).reduce((sum, c) => sum + c.studentCount, 0);
  const totalLessons = (courses ?? []).reduce((sum, c) => sum + c.lessonCount, 0);
  const totalSlots = (courses ?? []).reduce((sum, c) => sum + c.schedule.length, 0);

  const scheduleSlots = useMemo(() => {
    if (!scheduleCourse) return [];
    return [...scheduleCourse.schedule].sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start.localeCompare(b.start));
  }, [scheduleCourse]);

  return (
    <div>
      <PageHeader
        title={t('navCourses')}
        description={tr('Create courses, assign faculty, shape the syllabus and manage weekly class schedules.')}
        actions={<Button size="sm" icon={Plus} onClick={openAdd}>{tr('Add course')}</Button>}
      />

      {/* Summary strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: tr('Active courses'), value: (courses ?? []).length, icon: BookOpen, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Total enrolments'), value: totalStudents, icon: Users, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Lessons published'), value: totalLessons, icon: Layers, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
          { label: tr('Weekly periods'), value: totalSlots, icon: CalendarClock, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
        ].map((s) => (
          <Card key={s.label} className="flex items-center gap-4 p-4">
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{tr(s.label)}</p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-none text-ink"><CountUp text={s.value} /></p>
            </div>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <input
              type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tr('Search by course title, code or teacher…')} aria-label={tr('Search courses')} className="input-base pl-10"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select aria-label={tr('Filter by class')} value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="sm:w-[190px]">
              <option value="">{tr('All classes')}</option>
              {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select aria-label={tr('Filter by teacher')} value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)} className="sm:w-[190px]">
              <option value="">{tr('All teachers')}</option>
              {teachers.map((tc) => <option key={tc.id} value={tc.id}>{tc.name}</option>)}
            </Select>
            {hasFilters && <Button variant="ghost" size="sm" icon={X} onClick={clearFilters} className="col-span-2 sm:col-span-1">{tr('Clear')}</Button>}
          </div>
        </div>
        {courses && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-300">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />{' '}{tr('Showing')}{' '}<strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}{tr('of {0} course{1}', courses.length, courses.length === 1 ? '' : 's')}{loading && <RefreshCw className="h-3 w-3 animate-spin text-brand-500" aria-hidden="true" />}
          </p>
        )}
      </Card>

      {/* Courses grid */}
      {error ? (
        <Card className="mt-5 p-6"><ErrorState title={tr('Couldn’t load courses')} message={error} onRetry={refetch} /></Card>
      ) : loading && !courses ? (
        <div className="mt-5"><PageSkeleton cards={0} /></div>
      ) : filtered.length === 0 ? (
        <Card className="mt-5 p-6">
          <EmptyState
            icon={BookOpen} title={hasFilters ? tr('No courses match your filters') : tr('No courses yet')}
            description={hasFilters ? tr('Try a different keyword or clear the filters.') : tr('Create your first course, assign a teacher and add topics to build the syllabus.')}
            action={hasFilters ? <Button size="sm" variant="outline" onClick={clearFilters}>{tr('Clear filters')}</Button> : <Button size="sm" icon={Plus} onClick={openAdd}>{tr('Add course')}</Button>}
          />
        </Card>
      ) : (
        <RefreshList items={filtered} className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((course, i) => {
            const Icon = courseIconFor(course.icon);
            return (
              <article
                key={course.id}
                className="card card-hover flex flex-col overflow-hidden"
              >
                <div className={cn('relative h-24 p-4 ', COURSE_GRADIENTS[course.color] ?? COURSE_GRADIENTS.indigo)}>
                  <div className="relative flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/75 dark:bg-white/10"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                    <span className="rounded-lg bg-white/75 dark:bg-black/20 px-2 py-1 text-xs font-semibold ">{course.code}</span>
                  </div>
                  <p className="absolute bottom-2.5 right-4 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('{0} credits', course.credits)}</p>
                </div>
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="indigo">{course.className}</Badge>
                    <Badge variant="slate">{course.stream}</Badge>
                  </div>
                  <h2 className="mt-2 font-display text-[17px] font-semibold leading-snug tracking-tight text-ink">{course.title}</h2>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300"><UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {course.teacherName}</p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{course.description}</p>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 py-2 text-center dark:bg-slate-800/50">
                    <div><p className="font-display text-lg font-semibold leading-none text-ink">{course.studentCount}</p><p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Students')}</p></div>
                    <div><p className="font-display text-lg font-semibold leading-none text-ink">{course.lessonCount}</p><p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Lessons')}</p></div>
                    <div><p className="font-display text-lg font-semibold leading-none text-ink">{course.schedule.length}</p><p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{tr('Periods')}</p></div>
                  </div>

                  {course.schedule.length > 0 && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-300">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
                      <span className="truncate">{tr(course.schedule[0].day.slice(0, 3))} {formatClock(course.schedule[0].start)} · {course.schedule[0].room}{course.schedule.length > 1 ? tr(' +{0} more', course.schedule.length - 1) : ''}</span>
                    </p>
                  )}

                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <Button size="sm" variant="outline" icon={CalendarDays} onClick={() => openSchedule(course)} className="flex-1">{tr('Schedule')}</Button>
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(course)} className="flex-1">{tr('Edit')}</Button>
                    <button type="button" aria-label={tr('Delete {0}', course.title)} title={tr('Delete course')} onClick={() => setDeleteTarget(course)} className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </RefreshList>
      )}

      {/* ----------------------------- Add/edit modal ---------------------------- */}
      <Modal
        open={formOpen} onClose={() => { if (!saving) setFormOpen(false); }}
        title={editing ? tr('Edit course: {0}', editing.title) : tr('Create a new course')}
        description={editing ? tr('Update course details, faculty assignment and appearance.') : tr('Set up the course, assign a teacher and add topics to build the starter syllabus.')}
        size="xl" closeOnBackdrop={!saving}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>{tr('Cancel')}</Button>
            <Button type="submit" form="course-form" loading={saving} icon={editing ? undefined : Plus}>{saving ? tr('Saving…') : editing ? tr('Save changes') : tr('Create course')}</Button>
          </>
        }
      >
        <form id="course-form" onSubmit={handleSave} noValidate className="space-y-6">
          <EditNotice newer={Boolean(watch.newer)} removed={watch.removed} onLoad={() => { if (watch.newer) openEdit(watch.newer); }} />
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium leading-relaxed text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" /> {tr(formError)}
            </div>
          )}

          <fieldset>
            <legend className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Course details')}</legend>
            <div className="grid gap-4 sm:grid-cols-6">
              <Field label={tr('Course title')} htmlFor="co-title" error={errors.title} required className="sm:col-span-4">
                <Input id="co-title" value={form.title} error={Boolean(errors.title)} onChange={(e) => setField('title', e.target.value)} placeholder={tr('e.g. Introduction to Data Science')} autoComplete="off" />
              </Field>
              <Field label={tr('Course code')} htmlFor="co-code" error={errors.code} required className="sm:col-span-2">
                <Input id="co-code" value={form.code} error={Boolean(errors.code)} onChange={(e) => setField('code', e.target.value.toUpperCase())} placeholder={tr('CS301')} autoComplete="off" />
              </Field>
              <Field label={tr('Class / programme')} htmlFor="co-class" required className="sm:col-span-3">
                <Select id="co-class" value={form.className} onChange={(e) => setField('className', e.target.value)}>
                  {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label={tr('Assigned teacher')} htmlFor="co-teacher" error={errors.teacherId} required className="sm:col-span-3">
                <Select id="co-teacher" value={form.teacherId} error={Boolean(errors.teacherId)} onChange={(e) => setField('teacherId', e.target.value)}>
                  <option value="">{tr('Select a teacher…')}</option>
                  {teachers.map((tc) => <option key={tc.id} value={tc.id}>{tc.name} · {tc.department}</option>)}
                </Select>
              </Field>
              <Field label={tr('Credits')} htmlFor="co-credits" error={errors.credits} hint="1 – 6" required className="sm:col-span-2">
                <Input id="co-credits" type="number" min={1} max={6} value={form.credits} error={Boolean(errors.credits)} onChange={(e) => setField('credits', e.target.value)} />
              </Field>
              <div className="sm:col-span-4">
                <p className="label-base">{tr('Stream (auto)')}</p>
                <p className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">{streamForClass(form.className)}</p>
              </div>
              <Field label={tr('Description')} htmlFor="co-desc" error={errors.description} required className="sm:col-span-6">
                <Textarea id="co-desc" rows={3} value={form.description} error={Boolean(errors.description)} onChange={(e) => setField('description', e.target.value)} placeholder={tr('What will students learn in this course?')} />
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Card appearance')}</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="label-base">{tr('Colour theme')}</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Course colour')}>
                  {COLORS.map((c) => (
                    <button
                      key={c} type="button" onClick={() => setField('color', c)} aria-label={tr('Colour {0}', c)} aria-pressed={form.color === c}
                      className={cn('focus-ring h-9 w-9 rounded-xl transition', COURSE_GRADIENTS[c], form.color === c ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : 'opacity-70 hover:opacity-100')}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="label-base">{tr('Icon')}</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Course icon')}>
                  {ICONS.map((key) => {
                    const Icon = COURSE_ICONS[key];
                    const active = form.icon === key;
                    return (
                      <button
                        key={key} type="button" onClick={() => setField('icon', key)} aria-label={tr('Icon {0}', key)} aria-pressed={active}
                        className={cn('focus-ring flex h-9 w-9 items-center justify-center rounded-xl border transition', active ? 'border-brand-500 bg-brand-50 text-brand-600 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-300' : 'border-slate-200 text-slate-500 hover:border-brand-300 dark:border-slate-700 dark:text-slate-300')}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            {/* Preview */}
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', COURSE_GRADIENTS[form.color])}>
                {(() => { const Icon = COURSE_ICONS[form.icon]; return <Icon className="h-5 w-5" aria-hidden="true" />; })()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{form.title || tr('Course title preview')}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{form.code || tr('CODE')} · {form.className} · {teachers.find((tc) => tc.id === form.teacherId)?.name ?? tr('Teacher not assigned')}</p>
              </div>
            </div>
          </fieldset>

          {!editing && (
            <fieldset>
              <legend className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Syllabus topics')}</legend>
              <Field label={tr('Topics (one per line)')} htmlFor="co-syllabus" hint={tr('Each line becomes a lesson in the starter module. Leave blank for a default welcome lesson.')}>
                <Textarea id="co-syllabus" rows={5} value={form.syllabus} onChange={(e) => setField('syllabus', e.target.value)} placeholder={tr('Introduction to the field\nCore concepts and definitions\nProblem solving techniques\nApplications and case studies')} />
              </Field>
            </fieldset>
          )}

          <fieldset>
            <legend className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Weekly schedule')}</legend>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={form.addSlot} onChange={(e) => setField('addSlot', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              {editing ? tr('Add another weekly period') : tr('Add a weekly period now')}
            </label>
            {form.addSlot && (
              <div className="mt-3 grid gap-4 sm:grid-cols-4">
                <Field label={tr('Day')} htmlFor="co-day">
                  <Select id="co-day" value={form.day} onChange={(e) => setField('day', e.target.value as Weekday)}>
                    {DAY_ORDER.map((d) => <option key={d} value={d}>{tr(d)}</option>)}
                  </Select>
                </Field>
                <Field label={tr('Start time')} htmlFor="co-start">
                  <Input id="co-start" type="time" value={form.start} onChange={(e) => setField('start', e.target.value)} />
                </Field>
                <Field label={tr('End time')} htmlFor="co-end" error={errors.end}>
                  <Input id="co-end" type="time" value={form.end} error={Boolean(errors.end)} onChange={(e) => setField('end', e.target.value)} />
                </Field>
                <Field label={tr('Room')} htmlFor="co-room" error={errors.room}>
                  <Input id="co-room" value={form.room} error={Boolean(errors.room)} onChange={(e) => setField('room', e.target.value)} placeholder={tr('e.g. Lab 2 / Room 204')} />
                </Field>
              </div>
            )}
            {editing && <p className="mt-3 text-xs text-slate-500 dark:text-slate-300">{tr('Manage or remove existing periods from the')}{' '}<strong>{tr('Schedule')}</strong>{' '}{tr('button on the course card.')}</p>}
          </fieldset>
        </form>
      </Modal>

      {/* ------------------------------ Schedule modal --------------------------- */}
      <Modal
        open={Boolean(scheduleCourse)} onClose={() => { if (!slotBusy && !removingSlotId) setScheduleCourse(null); }}
        title={scheduleCourse ? tr('Schedule: {0}', scheduleCourse.title) : tr('Schedule')}
        description={scheduleCourse ? `${scheduleCourse.code} · ${scheduleCourse.className} · ${scheduleCourse.teacherName}` : undefined}
        size="lg" closeOnBackdrop={!slotBusy && !removingSlotId}
        footer={<Button variant="outline" onClick={() => setScheduleCourse(null)} disabled={slotBusy || Boolean(removingSlotId)}>{tr('Close')}</Button>}
      >
        {scheduleCourse && (
          <div className="space-y-5">
            {/* Existing slots */}
            <div>
              <h3 className="text-xs font-medium text-slate-500 dark:text-slate-300">{tr('Current periods ({0})', scheduleSlots.length)}</h3>
              {scheduleSlots.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-300">{tr('No periods scheduled yet. Add the first class using the form below.')}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {scheduleSlots.map((slot) => (
                    <li key={slot.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-800/50">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600 dark:bg-slate-900 dark:text-brand-300"><CalendarDays className="h-4 w-4" aria-hidden="true" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">{tr(slot.day)}</p>
                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" /> {formatClock(slot.start)} – {formatClock(slot.end)}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {slot.room}</span>
                        </p>
                      </div>
                      <button
                        type="button" aria-label={tr('Remove {0} period at {1}', tr(slot.day), slot.start)} disabled={Boolean(removingSlotId) || slotBusy}
                        onClick={() => void handleRemoveSlot(slot.id)}
                        className="focus-ring flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                      >
                        {removingSlotId === slot.id ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Add slot form */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Plus className="h-4 w-4 text-brand-500" aria-hidden="true" />{' '}{tr('Add a period')}</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label={tr('Day')} htmlFor="slot-day">
                  <Select id="slot-day" value={slotDay} onChange={(e) => setSlotDay(e.target.value as Weekday)}>
                    {DAY_ORDER.map((d) => <option key={d} value={d}>{tr(d)}</option>)}
                  </Select>
                </Field>
                <Field label={tr('Room / venue')} htmlFor="slot-room" required>
                  <Input id="slot-room" value={slotRoom} onChange={(e) => { setSlotRoom(e.target.value); if (slotError) setSlotError(''); }} placeholder={tr('e.g. Room 204')} />
                </Field>
                <Field label={tr('Start time')} htmlFor="slot-start">
                  <Input id="slot-start" type="time" value={slotStart} onChange={(e) => { setSlotStart(e.target.value); if (slotError) setSlotError(''); }} />
                </Field>
                <Field label={tr('End time')} htmlFor="slot-end">
                  <Input id="slot-end" type="time" value={slotEnd} onChange={(e) => { setSlotEnd(e.target.value); if (slotError) setSlotError(''); }} />
                </Field>
              </div>
              {slotError && (
                <p role="alert" className="mt-3 flex items-start gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {tr(slotError)}
                </p>
              )}
              <div className="mt-3 flex justify-end">
                <Button size="sm" icon={Plus} loading={slotBusy} disabled={Boolean(removingSlotId)} onClick={() => void handleAddSlot()}>{slotBusy ? tr('Adding…') : tr('Add period')}</Button>
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
                <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />{tr('A period cannot overlap with another class period for {0}.', scheduleCourse.className)}</p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null); }}
        onConfirm={handleDelete}
        title={tr('Delete this course?')}
        message={deleteTarget ? tr('{0} ({1}) will be removed along with its timetable slots, assignments, discussions and {2} student enrolment{3}. This cannot be undone.', deleteTarget.title, deleteTarget.code, deleteTarget.studentCount, deleteTarget.studentCount === 1 ? '' : 's') : ''}
        confirmLabel={deleting ? tr('Deleting…') : tr('Delete course')}
        cancelLabel={tr('Keep course')}
        variant="danger"
        icon={Trash2}
        loading={deleting}
      />
    </div>
  );
}
