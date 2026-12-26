/**
 * Assignment service — tracking, submission, grading and stats.
 * Future Supabase replacement: tables `assignments`, `submissions`, `grades`.
 */
import type { Assignment, AssignmentStatus, CourseColor, CourseIcon } from '../types';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate } from './api';

export interface AssignmentWithCourse extends Assignment {
  courseTitle: string;
  courseCode: string;
  courseColor: CourseColor;
  courseIcon: CourseIcon;
  teacherName: string;
  studentName?: string;
  studentRollNo?: string;
  studentAvatarColor?: string;
}

export interface AssignmentQuery {
  studentId?: string;
  teacherId?: string;
  courseId?: string;
  status?: AssignmentStatus | '';
}

export interface SubmitPayload {
  fileName: string;
  sizeKb: number;
  note: string;
}

export interface AssignmentStats {
  pending: number;
  submitted: number;
  graded: number;
  overdue: number;
  total: number;
}

export function enrichAssignment(a: Assignment): AssignmentWithCourse {
  const db = getDb();
  const course = db.courses.find((c) => c.id === a.courseId);
  const teacher = db.teachers.find((t) => t.id === a.teacherId);
  const student = db.students.find((s) => s.id === a.studentId);
  return {
    ...a,
    courseTitle: course?.title ?? 'Course',
    courseCode: course?.code ?? '—',
    courseColor: course?.color ?? 'indigo',
    courseIcon: course?.icon ?? 'book',
    teacherName: teacher?.name ?? 'Faculty',
    studentName: student?.name,
    studentRollNo: student?.rollNo,
    studentAvatarColor: student?.avatarColor,
  };
}

/** Flip stale "pending" items to "overdue" whenever the deadline has passed. */
function normalizeOverdue(): void {
  const db = getDb();
  const now = Date.now();
  let changed = false;
  db.assignments.forEach((a) => {
    if (a.status === 'pending' && new Date(a.dueDate).getTime() <= now) {
      a.status = 'overdue';
      changed = true;
    }
  });
  if (changed) persistDb({ bookkeeping: true });
}

export async function listAssignments(query: AssignmentQuery = {}): Promise<AssignmentWithCourse[]> {
  return simulate(() => {
    normalizeOverdue();
    const db = getDb();
    return db.assignments
      .filter((a) => (!query.studentId || a.studentId === query.studentId)
        && (!query.teacherId || a.teacherId === query.teacherId)
        && (!query.courseId || a.courseId === query.courseId)
        && (!query.status || a.status === query.status))
      .map(enrichAssignment)
      .sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));
  });
}

export async function getAssignmentById(id: string, studentId: string): Promise<AssignmentWithCourse> {
  return simulate(() => {
    normalizeOverdue();
    const assignment = getDb().assignments.find((a) => a.id === id && a.studentId === studentId);
    if (!assignment) throw new ServiceError('Assignment not found. It may have been removed.');
    return enrichAssignment(assignment);
  });
}

export async function getAssignmentStats(studentId: string): Promise<AssignmentStats> {
  return simulate(() => {
    normalizeOverdue();
    const items = getDb().assignments.filter((a) => a.studentId === studentId);
    return {
      pending: items.filter((a) => a.status === 'pending').length,
      submitted: items.filter((a) => a.status === 'submitted').length,
      graded: items.filter((a) => a.status === 'graded').length,
      overdue: items.filter((a) => a.status === 'overdue').length,
      total: items.length,
    };
  }, 150);
}

export async function submitAssignment(id: string, studentId: string, payload: SubmitPayload): Promise<AssignmentWithCourse> {
  return simulate(() => {
    normalizeOverdue();
    const db = getDb();
    const assignment = db.assignments.find((a) => a.id === id && a.studentId === studentId);
    if (!assignment) throw new ServiceError('Assignment not found. It may have been removed.');
    if (assignment.status === 'submitted') throw new ServiceError('This assignment has already been submitted.');
    if (assignment.status === 'graded') throw new ServiceError('This assignment has already been graded and cannot be resubmitted.');
    assert(payload.fileName.trim().length > 0, 'Please attach a file before submitting.');
    assert(Number.isFinite(payload.sizeKb) && payload.sizeKb > 0, 'The attached file appears to be empty.');
    const ext = `.${payload.fileName.split('.').pop()?.toLowerCase() ?? ''}`;
    assert(payload.fileName.includes('.') && assignment.fileTypes.includes(ext), `Only ${assignment.fileTypes.join(', ')} files are accepted for this assignment.`);
    assert(payload.sizeKb <= assignment.maxFileSizeMb * 1024, `File exceeds the ${assignment.maxFileSizeMb} MB limit.`);
    const now = new Date();
    const late = now.getTime() >= new Date(assignment.dueDate).getTime();
    assignment.status = 'submitted';
    assignment.submittedAt = now.toISOString();
    assignment.submission = {
      id: `sub-${id}-${Date.now().toString(36)}`, fileName: payload.fileName, sizeKb: payload.sizeKb,
      note: payload.note.trim(), submittedAt: now.toISOString(), late,
    };
    const student = db.students.find((s) => s.id === assignment.studentId);
    const course = db.courses.find((c) => c.id === assignment.courseId);
    addActivity(db, {
      type: 'submission', title: late ? 'Assignment submitted (late)' : 'Assignment submitted',
      description: `${student?.name ?? 'Student'} submitted “${assignment.title}” for ${course?.title ?? 'the course'}.`,
      timestamp: now.toISOString(), userId: assignment.studentId, userName: student?.name, role: 'student',
    });
    persistDb();
    return enrichAssignment(assignment);
  }, 700);
}

export async function gradeAssignment(
  id: string,
  marksObtained: number,
  feedback: string,
  gradedBy: string,
): Promise<AssignmentWithCourse> {
  return simulate(() => {
    const db = getDb();
    const assignment = db.assignments.find((a) => a.id === id);
    if (!assignment) throw new ServiceError('Assignment not found.');
    if (!assignment.submission) throw new ServiceError('This assignment has not been submitted yet.');
    assert(Number.isFinite(marksObtained), 'Enter valid marks.');
    assert(marksObtained >= 0 && marksObtained <= assignment.maxMarks, `Marks must be between 0 and ${assignment.maxMarks}.`);
    assert(feedback.trim().length >= 5, 'Please add short feedback (at least 5 characters).');
    const now = new Date();
    assignment.status = 'graded';
    assignment.grade = {
      marksObtained, feedback: feedback.trim(), gradedAt: now.toISOString(), gradedBy,
    };
    const student = db.students.find((s) => s.id === assignment.studentId);
    const course = db.courses.find((c) => c.id === assignment.courseId);
    addActivity(db, {
      type: 'grade', title: 'Assignment graded',
      description: `${student?.name ?? 'Student'} scored ${marksObtained}/${assignment.maxMarks} on “${assignment.title}” in ${course?.title ?? 'the course'}.`,
      timestamp: now.toISOString(), userId: assignment.studentId, userName: student?.name, role: 'student',
    });
    persistDb();
    return enrichAssignment(assignment);
  }, 520);
}
