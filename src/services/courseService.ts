/**
 * Course service — catalogue, CRUD, timetable, syllabus and student progress.
 * Future Supabase replacement: tables `courses`, `course_modules`, `lessons`,
 * `enrollments`, `timetable_slots`, `lesson_progress`.
 */
import type {
  Course,
  CourseColor,
  CourseIcon,
  CourseModule,
  Lesson,
  Student,
  Teacher,
  TimetableSlot,
  Weekday,
} from '../types';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';

export interface CourseWithMeta extends Course {
  teacherName: string;
  teacherAvatarColor: string;
  teacherDesignation: string;
  lessonCount: number;
  moduleCount: number;
  studentCount: number;
  schedule: TimetableSlot[];
}

export interface EnrichedSlot extends TimetableSlot {
  courseTitle: string;
  courseCode: string;
  courseColor: CourseColor;
  courseIcon: CourseIcon;
  teacherName: string;
  teacherAvatarColor: string;
}

export interface EnrolledCourse extends CourseWithMeta {
  enrollmentId: string;
  completedLessonIds: string[];
  completedCount: number;
  totalLessons: number;
  progress: number;
  nextLesson: (Lesson & { moduleTitle: string }) | null;
}

export interface LessonWithStatus extends Lesson {
  moduleId: string;
  moduleTitle: string;
  status: 'completed' | 'available' | 'locked';
}

export interface StudentCourseDetail {
  course: CourseWithMeta;
  teacher: Teacher;
  completedLessonIds: string[];
  modules: Array<{ id: string; title: string; lessons: LessonWithStatus[] }>;
  lessons: LessonWithStatus[];
  progress: number;
  completedCount: number;
  totalLessons: number;
  activeLessonId: string | null;
}

export interface CourseInput {
  title: string;
  code: string;
  description: string;
  teacherId: string;
  className: string;
  stream: string;
  credits: number;
  color: CourseColor;
  icon: CourseIcon;
  /** One syllabus topic per line — becomes the initial module. */
  syllabus?: string;
  schedule?: { day: Weekday; start: string; end: string; room: string } | null;
}

export const DAY_ORDER: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function lessonCount(course: Course): number {
  return course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
}

function enrichCourse(course: Course): CourseWithMeta {
  const db = getDb();
  const teacher = db.teachers.find((t) => t.id === course.teacherId);
  return {
    ...course,
    teacherName: teacher?.name ?? 'Unassigned',
    teacherAvatarColor: teacher?.avatarColor ?? 'indigo',
    teacherDesignation: teacher?.designation ?? 'Faculty',
    lessonCount: lessonCount(course),
    moduleCount: course.modules.length,
    studentCount: course.enrolledStudentIds.length,
    schedule: db.timetable.filter((s) => s.courseId === course.id),
  };
}

export function enrichSlot(slot: TimetableSlot): EnrichedSlot {
  const db = getDb();
  const course = db.courses.find((c) => c.id === slot.courseId);
  const teacher = db.teachers.find((t) => t.id === slot.teacherId);
  return {
    ...slot,
    courseTitle: course?.title ?? 'Course',
    courseCode: course?.code ?? '—',
    courseColor: course?.color ?? 'indigo',
    courseIcon: course?.icon ?? 'book',
    teacherName: teacher?.name ?? 'Faculty',
    teacherAvatarColor: teacher?.avatarColor ?? 'indigo',
  };
}

export async function listCourses(params: { search?: string; className?: string; teacherId?: string } = {}): Promise<CourseWithMeta[]> {
  return simulate(() => {
    const { search = '', className = '', teacherId = '' } = params;
    const needle = search.trim().toLowerCase();
    return getDb().courses
      .filter((c) => {
        const matchesSearch = !needle
          || c.title.toLowerCase().includes(needle)
          || c.code.toLowerCase().includes(needle)
          || c.description.toLowerCase().includes(needle);
        return matchesSearch && (!className || c.className === className) && (!teacherId || c.teacherId === teacherId);
      })
      .map(enrichCourse);
  });
}

export async function getCourseById(id: string): Promise<CourseWithMeta> {
  return simulate(() => {
    const course = getDb().courses.find((c) => c.id === id);
    if (!course) throw new ServiceError('Course not found. It may have been removed.');
    return enrichCourse(course);
  });
}

type SlotDetails = Pick<TimetableSlot, 'day' | 'start' | 'end' | 'room' | 'className' | 'teacherId'>;

function validateScheduleSlot(slot: SlotDetails, existing: TimetableSlot[]) {
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  assert(DAY_ORDER.includes(slot.day) && clock.test(slot.start) && clock.test(slot.end), 'Choose a valid day and period time.');
  assert(slot.start < slot.end, 'Class end time must be after the start time.');
  assert(slot.room.trim().length > 0, 'Room / venue is required.');
  const overlaps = existing.filter((other) => other.day === slot.day && slot.start < other.end && slot.end > other.start);
  assert(!overlaps.some((other) => other.className === slot.className), 'This class already has another period at that time.');
  assert(!overlaps.some((other) => other.teacherId === slot.teacherId), 'This teacher already has another period at that time.');
  assert(!overlaps.some((other) => other.room.trim().toLowerCase() === slot.room.trim().toLowerCase()), 'This room already has another period at that time.');
}

function validateCourseInput(input: CourseInput, existingId?: string) {
  const db = getDb();
  assert(input.title.trim().length >= 3, 'Course title must be at least 3 characters.');
  assert(/^[A-Za-z]{2,6}[- ]?\d{2,4}$/.test(input.code.trim()), 'Course code should look like CS301 or MATH-201.');
  assert(input.description.trim().length >= 15, 'Please add a short description (at least 15 characters).');
  assert(Boolean(input.teacherId), 'Please assign a teacher to this course.');
  assert(db.teachers.some((t) => t.id === input.teacherId), 'Selected teacher could not be found.');
  assert(Boolean(input.className), 'Please choose the class / programme.');
  assert(input.credits >= 1 && input.credits <= 6, 'Credits must be between 1 and 6.');
  const duplicate = db.courses.find((c) => c.id !== existingId && c.code.toLowerCase() === input.code.trim().toLowerCase());
  assert(!duplicate, 'A course with this code already exists.');
}

function buildStarterModules(input: CourseInput, code: string, title: string): CourseModule[] {
  const topics = (input.syllabus ?? '')
    .split('\n')
    .map((t) => t.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim())
    .filter(Boolean);
  if (topics.length === 0) {
    return [{
      id: uid('mod'), title: 'Getting Started',
      lessons: [{
        id: uid('les'), title: '1.1 Welcome & Course Orientation', durationMinutes: 8, type: 'video',
        description: 'Meet your faculty and understand how this course is structured.',
        contentTitle: `Welcome to ${title}`, contentSummary: 'An overview of the course outcomes, assessment pattern and suggested study plan.',
        keyPoints: ['Go through the syllabus and assessment plan.', 'Complete each lesson in sequence.', 'Use the discussion board to ask questions.'],
      }],
    }];
  }
  return [{
    id: uid('mod'), title: 'Syllabus & Learning Resources',
    lessons: topics.map((topic, i) => {
      const isPdf = i % 3 === 2;
      const lessonTitle = `${i + 1}.${i + 1} ${topic.charAt(0).toUpperCase()}${topic.slice(1)}`;
      const base: Lesson = {
        id: uid('les'), title: lessonTitle, durationMinutes: 10 + (i % 4) * 3, type: isPdf ? 'pdf' : 'video',
        description: `Understand ${topic.toLowerCase()} with clear explanations and examples.`,
        contentTitle: topic.charAt(0).toUpperCase() + topic.slice(1),
        contentSummary: `This lesson introduces ${topic.toLowerCase()} as part of ${code} — ${title}. Make notes of key definitions and try the examples on your own.`,
        keyPoints: ['Focus on the core definition and intuition.', 'Work through the examples step by step.', 'Add questions to the course discussion board.'],
      };
      if (isPdf) {
        base.pdf = {
          title, fileName: `${code}-${topic.split(' ').slice(0, 3).join('-')}-Notes.pdf`, sizeMb: 1.1, pages: 8,
          description: `Revision notes for ${topic}.`,
        };
      }
      return base;
    }),
  }];
}

export async function createCourse(input: CourseInput): Promise<CourseWithMeta> {
  return simulate(() => {
    validateCourseInput(input);
    const db = getDb();
    if (input.schedule) validateScheduleSlot({ ...input.schedule, className: input.className, teacherId: input.teacherId }, db.timetable);
    const title = input.title.trim();
    const code = input.code.trim().toUpperCase();
    const course: Course = {
      id: uid('c'), code, title, description: input.description.trim(), teacherId: input.teacherId,
      className: input.className, stream: input.stream || 'General', credits: input.credits,
      color: input.color, icon: input.icon, enrolledStudentIds: [],
      modules: buildStarterModules(input, code, title),
      createdAt: new Date().toISOString(),
    };
    db.courses.unshift(course);
    if (input.schedule) {
      db.timetable.push({
        id: uid('tt'), day: input.schedule.day, start: input.schedule.start, end: input.schedule.end,
        courseId: course.id, teacherId: course.teacherId, className: course.className, room: input.schedule.room.trim(),
      });
    }
    // Keep the teacher's class list in sync.
    const teacher = db.teachers.find((t) => t.id === course.teacherId);
    if (teacher && !teacher.classes.includes(course.className)) teacher.classes.push(course.className);
    addActivity(db, {
      type: 'course', title: 'New course created',
      description: `${course.title} (${course.code}) was added for ${course.className}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return enrichCourse(course);
  });
}

export async function updateCourse(id: string, input: CourseInput): Promise<CourseWithMeta> {
  return simulate(() => {
    validateCourseInput(input, id);
    const db = getDb();
    const index = db.courses.findIndex((c) => c.id === id);
    if (index === -1) throw new ServiceError('Course not found. It may have been deleted.');
    const previous = db.courses[index];
    const updated: Course = {
      ...previous, title: input.title.trim(), code: input.code.trim().toUpperCase(), description: input.description.trim(),
      teacherId: input.teacherId, className: input.className, stream: input.stream || previous.stream,
      credits: input.credits, color: input.color, icon: input.icon,
    };
    const schedule = db.timetable.map((slot) => {
      if (slot.courseId === id && slot.className === previous.className && slot.teacherId === previous.teacherId) {
        return { ...slot, className: updated.className, teacherId: updated.teacherId };
      }
      return slot;
    });
    if (updated.className !== previous.className || updated.teacherId !== previous.teacherId) {
      schedule.forEach((slot, slotIndex) => {
        if (slot !== db.timetable[slotIndex]) validateScheduleSlot(slot, schedule.filter((other) => other.id !== slot.id));
      });
    }
    if (input.schedule) {
      const slot = { ...input.schedule, teacherId: updated.teacherId, className: updated.className, room: input.schedule.room.trim() };
      validateScheduleSlot(slot, schedule);
      schedule.push({ ...slot, id: uid('tt'), courseId: id });
    }
    db.courses[index] = updated;
    db.timetable = schedule;
    const teacher = db.teachers.find((person) => person.id === updated.teacherId);
    if (teacher && !teacher.classes.includes(updated.className)) teacher.classes.push(updated.className);
    addActivity(db, {
      type: 'course', title: 'Course updated',
      description: `${updated.title} (${updated.code}) details were updated.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return enrichCourse(updated);
  });
}

export async function deleteCourse(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const course = db.courses.find((c) => c.id === id);
    if (!course) throw new ServiceError('Course not found. It may already have been deleted.');
    db.courses = db.courses.filter((c) => c.id !== id);
    db.enrollments = db.enrollments.filter((e) => e.courseId !== id);
    db.assignments = db.assignments.filter((a) => a.courseId !== id);
    db.timetable = db.timetable.filter((s) => s.courseId !== id);
    db.discussions = db.discussions.filter((d) => d.courseId !== id);
    db.exams = db.exams.filter((exam) => exam.courseId !== id);
    db.examResults = db.examResults.filter((r) => r.courseId !== id);
    addActivity(db, {
      type: 'course', title: 'Course removed',
      description: `${course.title} (${course.code}) was removed from the catalogue.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return { id };
  });
}

export async function addScheduleSlot(
  courseId: string,
  slot: { day: Weekday; start: string; end: string; room: string },
): Promise<EnrichedSlot> {
  return simulate(() => {
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new ServiceError('Course not found.');
    validateScheduleSlot({ ...slot, teacherId: course.teacherId, className: course.className }, db.timetable);
    const newSlot: TimetableSlot = {
      id: uid('tt'), courseId, teacherId: course.teacherId, className: course.className,
      day: slot.day, start: slot.start, end: slot.end, room: slot.room.trim(),
    };
    db.timetable.push(newSlot);
    addActivity(db, {
      type: 'course', title: 'Class scheduled',
      description: `${course.title} added on ${slot.day}, ${slot.start}–${slot.end} in ${slot.room}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return enrichSlot(newSlot);
  });
}

export async function deleteScheduleSlot(slotId: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const slot = db.timetable.find((t) => t.id === slotId);
    if (!slot) throw new ServiceError('Timetable slot not found.');
    db.timetable = db.timetable.filter((t) => t.id !== slotId);
    persistDb();
    return { id: slotId };
  });
}

/* ------------------------------ Student views ----------------------------- */

function buildStudentCourseDetail(course: Course, studentId: string): StudentCourseDetail {
  const db = getDb();
  const enrollment = db.enrollments.find((e) => e.studentId === studentId && e.courseId === course.id);
  const completed = new Set(enrollment?.completedLessonIds ?? []);
  const completedLessonIds = [...completed];
  let activeAssigned = false;
  const modules = course.modules.map((m) => ({
    id: m.id,
    title: m.title,
    lessons: m.lessons.map((l): LessonWithStatus => {
      let status: LessonWithStatus['status'];
      if (completed.has(l.id)) status = 'completed';
      else if (!activeAssigned) { status = 'available'; activeAssigned = true; }
      else status = 'locked';
      return { ...l, moduleId: m.id, moduleTitle: m.title, status };
    }),
  }));
  const lessons = modules.flatMap((m) => m.lessons);
  const totalLessons = lessons.length;
  const completedCount = lessons.filter((l) => l.status === 'completed').length;
  const nextLesson = lessons.find((l) => l.status === 'available') ?? null;
  const teacher = db.teachers.find((t) => t.id === course.teacherId);
  return {
    course: enrichCourse(course),
    teacher: teacher ?? ({
      id: '', employeeId: '', name: 'Faculty', email: '', phone: '', gender: 'Male', qualification: '', experienceYears: 0,
      department: '', designation: 'Faculty', subjects: [], classes: [], joinDate: '', status: 'active', avatarColor: 'indigo', bio: '',
    } as Teacher),
    completedLessonIds,
    modules,
    lessons,
    progress: totalLessons ? Math.round((completedCount / totalLessons) * 100) : 0,
    completedCount,
    totalLessons,
    activeLessonId: nextLesson?.id ?? null,
  };
}

export async function getStudentCourses(studentId: string): Promise<EnrolledCourse[]> {
  return simulate(() => {
    const db = getDb();
    const enrollments = db.enrollments.filter((e) => e.studentId === studentId);
    return enrollments
      .map((en) => {
        const course = db.courses.find((c) => c.id === en.courseId);
        if (!course) return null;
        const allLessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
        const completed = new Set(en.completedLessonIds);
        const completedCount = allLessons.filter((l) => completed.has(l.id)).length;
        const next = allLessons.find((l) => !completed.has(l.id)) ?? null;
        return {
          ...enrichCourse(course),
          enrollmentId: en.id,
          completedLessonIds: en.completedLessonIds,
          completedCount,
          totalLessons: allLessons.length,
          progress: allLessons.length ? Math.round((completedCount / allLessons.length) * 100) : 0,
          nextLesson: next,
        } satisfies EnrolledCourse;
      })
      .filter((c): c is EnrolledCourse => Boolean(c));
  });
}

export async function getStudentCourseDetail(courseId: string, studentId: string): Promise<StudentCourseDetail> {
  return simulate(() => {
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new ServiceError('Course not found. It may have been removed from the catalogue.');
    const enrollment = db.enrollments.find((e) => e.studentId === studentId && e.courseId === courseId);
    if (!enrollment) throw new ServiceError('You are not enrolled in this course.');
    return buildStudentCourseDetail(course, studentId);
  });
}

export async function markLessonComplete(courseId: string, lessonId: string, studentId: string): Promise<StudentCourseDetail> {
  return simulate(() => {
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new ServiceError('Course not found.');
    const enrollment = db.enrollments.find((e) => e.studentId === studentId && e.courseId === courseId);
    if (!enrollment) throw new ServiceError('You are not enrolled in this course.');
    const detail = buildStudentCourseDetail(course, studentId);
    const target = detail.lessons.find((l) => l.id === lessonId);
    if (!target) throw new ServiceError('Lesson not found.');
    if (target.status === 'completed') { return detail; }
    if (target.status === 'locked') {
      throw new ServiceError('This lesson is locked. Complete the previous lesson first to unlock it.');
    }
    enrollment.completedLessonIds.push(lessonId);
    const student = db.students.find((s) => s.id === studentId);
    addActivity(db, {
      type: 'lesson', title: 'Lesson completed',
      description: `${student?.name ?? 'Student'} completed “${target.title}” in ${course.title}.`,
      timestamp: new Date().toISOString(), userId: studentId, userName: student?.name, role: 'student',
    });
    persistDb();
    return buildStudentCourseDetail(course, studentId);
  }, 280);
}

export async function getStudentTimetable(studentId: string): Promise<EnrichedSlot[]> {
  return simulate(() => {
    const db = getDb();
    const student: Student | undefined = db.students.find((s) => s.id === studentId);
    if (!student) throw new ServiceError('Student not found.');
    const enrollmentClasses = new Map(db.enrollments.filter((e) => e.studentId === studentId).map((e) => [
      e.courseId, db.courses.find((course) => course.id === e.courseId)?.className,
    ]));
    const slots = db.timetable.filter((slot) => slot.className === student.classSection || slot.className === enrollmentClasses.get(slot.courseId));
    return slots
      .map(enrichSlot)
      .sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start.localeCompare(b.start));
  });
}
