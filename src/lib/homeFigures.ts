import type { CourseColor, CourseIcon } from '../types';
import type { EnrichedSlot } from '../services/courseService';
import { getDb } from '../services/mockDb';
import { addDays, formatDay, formatMinutes, planDay } from './timetable';
import { timeToMinutes } from './utils';

export interface HomeCourse { id: string; title: string; color: CourseColor; icon: CourseIcon; done: number; total: number; progress: number; next: string | null }

export interface HomeFigures {
  name: string;
  classSection: string;
  courses: HomeCourse[];
  attendance: { percent: number; days: number } | null;
  graded: { title: string; marks: number; max: number } | null;
  nextClass: { title: string; when: string; today: boolean } | null;
  payment: { amount: number; date: string } | null;
  notice: string | null;
}

/**
 * What the home page shows of the student portal. Everything is read from the saved demo records of
 * one student, the same way the student dashboard counts it. A record that does not exist is null.
 */
export function getHomeFigures(now = new Date()): HomeFigures | null {
  const db = getDb();
  const student = db.students.find((s) => s.id === 's1' && s.status === 'active') ?? db.students.find((s) => s.status === 'active');
  if (!student) return null;

  const enrollments = db.enrollments.filter((e) => e.studentId === student.id);
  const courses = enrollments.flatMap((e): HomeCourse[] => {
    const course = db.courses.find((c) => c.id === e.courseId);
    if (!course) return [];
    const lessons = course.modules.flatMap((m) => m.lessons);
    const finished = new Set(e.completedLessonIds);
    const done = lessons.filter((l) => finished.has(l.id)).length;
    return [{
      id: course.id, title: course.title, color: course.color, icon: course.icon, done, total: lessons.length,
      progress: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
      next: lessons.find((l) => !finished.has(l.id))?.title ?? null,
    }];
  });
  const unfinished = courses.filter((c) => c.progress < 100).sort((a, b) => b.progress - a.progress);

  const days = db.attendance.filter((a) => a.studentId === student.id);
  const graded = db.assignments
    .filter((a) => a.studentId === student.id && a.status === 'graded' && a.grade)
    .sort((a, b) => +new Date(b.grade?.gradedAt ?? 0) - +new Date(a.grade?.gradedAt ?? 0))[0];

  const classOf = new Map(enrollments.map((e) => [e.courseId, db.courses.find((c) => c.id === e.courseId)?.className]));
  const slots = db.timetable.filter((s) => s.className === student.classSection || s.className === classOf.get(s.courseId)) as EnrichedSlot[];
  let nextClass: HomeFigures['nextClass'] = null;
  // Six weeks reaches past any school break that is likely to be on the calendar.
  for (let offset = 0; offset <= 42 && slots.length > 0 && !nextClass; offset += 1) {
    const plan = planDay(slots, db.events, addDays(now, offset));
    const slot = plan.slots.find((s) => offset > 0 || timeToMinutes(s.end) > now.getHours() * 60 + now.getMinutes());
    if (!slot) continue;
    const time = formatMinutes(timeToMinutes(slot.start));
    const day = formatDay(plan.date, offset < 7 ? { weekday: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
    nextClass = { title: db.courses.find((c) => c.id === slot.courseId)?.title ?? '', today: offset === 0, when: offset === 0 ? time : `${day}, ${time}` };
  }

  const payment = db.payments.filter((p) => p.studentId === student.id).sort((a, b) => +new Date(b.date) - +new Date(a.date))[0];
  const notice = db.notices
    .filter((n) => n.audience === 'all' || n.audience === 'students')
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.date) - +new Date(a.date))[0];

  return {
    name: student.name, classSection: student.classSection,
    courses: (unfinished.length ? unfinished : courses).slice(0, 4),
    attendance: days.length ? { percent: Math.round((days.filter((a) => a.status !== 'absent').length / days.length) * 100), days: days.length } : null,
    graded: graded?.grade ? { title: graded.title, marks: graded.grade.marksObtained, max: graded.maxMarks } : null,
    nextClass,
    payment: payment ? { amount: payment.amount, date: payment.date } : null,
    notice: notice?.title ?? null,
  };
}
