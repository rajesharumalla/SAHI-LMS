/**
 * Examination service — schedule, results, GPA/grade cards and analytics.
 * Future Supabase replacement: tables `exams`, `exam_results` + a GPA SQL view.
 */
import type { CourseColor, CourseIcon, Exam, ExamResult } from '../types';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';

export interface ExamWithMeta extends Exam {
  courseTitle: string;
  courseCode: string;
  courseColor: CourseColor;
  courseIcon: CourseIcon;
  teacherName: string;
}

export interface SubjectGpa {
  subject: string;
  courseIds: string[];
  gpa: number;
  color: CourseColor;
  icon: CourseIcon;
  /** Change since the first term, or null until both terms are published. */
  trend: number | null;
}

export interface GradeCardRow {
  subject: string;
  courseId: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  remark: string;
}

export interface GradeCard {
  term: string;
  rows: GradeCardRow[];
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  result: 'PASS' | 'NEEDS IMPROVEMENT';
}

export interface StudentResultsData {
  results: ExamResult[];
  subjectGpa: SubjectGpa[];
  overallGpa: number;
  percentage: number;
  grade: string;
  gradeCards: GradeCard[];
  trend: Array<{ term: string; percentage: number }>;
  bestSubject: SubjectGpa | null;
  focusSubject: SubjectGpa | null;
}

export interface ExamInput {
  title: string;
  courseId: string;
  className: string;
  date: string; // ISO
  startTime: string;
  durationMinutes: number;
  maxMarks: number;
  room: string;
  type: Exam['type'];
}

const TERM_ORDER = ['Unit Test 1', 'Mid Term', 'Unit Test 2'];

export function gradeFor(percentage: number): string {
  if (percentage >= 91) return 'A1';
  if (percentage >= 81) return 'A2';
  if (percentage >= 71) return 'B1';
  if (percentage >= 61) return 'B2';
  if (percentage >= 51) return 'C1';
  if (percentage >= 41) return 'C2';
  if (percentage >= 33) return 'D';
  return 'E';
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function enrichExam(exam: Exam): ExamWithMeta {
  const db = getDb();
  const course = db.courses.find((c) => c.id === exam.courseId);
  const teacher = db.teachers.find((t) => t.id === course?.teacherId);
  return {
    ...exam,
    courseTitle: course?.title ?? 'Course',
    courseCode: course?.code ?? '—',
    courseColor: course?.color ?? 'indigo',
    courseIcon: course?.icon ?? 'book',
    teacherName: teacher?.name ?? 'Faculty',
  };
}

export async function listExams(query: { studentId?: string; className?: string } = {}): Promise<ExamWithMeta[]> {
  return simulate(() => {
    const db = getDb();
    let courseIds: Set<string> | null = null;
    if (query.studentId) {
      courseIds = new Set(db.enrollments.filter((e) => e.studentId === query.studentId).map((e) => e.courseId));
    }
    return db.exams
      .filter((e) => (!courseIds || courseIds.has(e.courseId)) && (!query.className || e.className === query.className))
      .map(enrichExam)
      .sort((a, b) => +new Date(a.date) - +new Date(b.date));
  });
}

export async function createExam(input: ExamInput): Promise<ExamWithMeta> {
  return simulate(() => {
    const db = getDb();
    assert(input.title.trim().length >= 5, 'Exam title must be at least 5 characters.');
    const course = db.courses.find((c) => c.id === input.courseId);
    assert(Boolean(course), 'Please select a valid course.');
    assert(Boolean(input.date), 'Exam date is required.');
    assert(/^\d{2}:\d{2}$/.test(input.startTime), 'Start time is required.');
    assert(input.durationMinutes >= 15 && input.durationMinutes <= 300, 'Duration must be between 15 and 300 minutes.');
    assert(input.maxMarks > 0 && input.maxMarks <= 200, 'Max marks must be between 1 and 200.');
    assert(input.room.trim().length >= 2, 'Room / venue is required.');
    const exam: Exam = {
      id: uid('ex'), title: input.title.trim(), courseId: input.courseId, className: input.className || course!.className,
      date: input.date, startTime: input.startTime, durationMinutes: input.durationMinutes, maxMarks: input.maxMarks,
      room: input.room.trim(), type: input.type, resultsPublished: false,
    };
    db.exams.push(exam);
    addActivity(db, {
      type: 'exam', title: 'Exam scheduled',
      description: `${exam.title} scheduled for ${exam.className} in ${exam.room}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return enrichExam(exam);
  });
}

export async function toggleExamResults(id: string): Promise<ExamWithMeta> {
  return simulate(() => {
    const db = getDb();
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) throw new ServiceError('Exam not found.');
    exam.resultsPublished = !exam.resultsPublished;
    addActivity(db, {
      type: 'exam', title: exam.resultsPublished ? 'Results published' : 'Results unpublished',
      description: `Results for ${exam.title} were ${exam.resultsPublished ? 'published to students' : 'withdrawn from students'}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return enrichExam(exam);
  });
}

/** Results are recorded per term, so an exam covers results of its kind dated within two weeks of it. */
const RESULT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Whether a student may see a result. The nearest matching exam decides: until
 * the admin publishes it, its marks stay hidden. Results from earlier terms
 * with no exam on the schedule have no publish switch and remain visible.
 */
function isReleased(result: ExamResult, exams: Exam[]): boolean {
  const gap = (exam: Exam) => Math.abs(+new Date(exam.date) - +new Date(result.examDate));
  const [exam] = exams
    .filter((row) => row.courseId === result.courseId && result.term.startsWith(row.type) && gap(row) <= RESULT_WINDOW_MS)
    .sort((a, b) => gap(a) - gap(b));
  return exam ? exam.resultsPublished : true;
}

/** A student's own results: only what the school has published, including every average built from them. */
export async function getStudentResults(studentId: string): Promise<StudentResultsData> {
  return simulate(() => {
    const db = getDb();
    const results = db.examResults
      .filter((r) => r.studentId === studentId && isReleased(r, db.exams))
      .sort((a, b) => TERM_ORDER.indexOf(a.term) - TERM_ORDER.indexOf(b.term));
    const courseIds = Array.from(new Set(results.map((r) => r.courseId)));
    const byCourse = new Map<string, ExamResult[]>();
    results.forEach((r) => {
      if (!byCourse.has(r.courseId)) byCourse.set(r.courseId, []);
      byCourse.get(r.courseId)!.push(r);
    });
    const courseGpa = (courseId: string): number => {
      const rows = byCourse.get(courseId) ?? [];
      if (!rows.length) return 0;
      const avgPct = rows.reduce((sum, r) => sum + (r.marksObtained / r.maxMarks) * 100, 0) / rows.length;
      return round1(avgPct / 10);
    };

    // Group Physics + Chemistry into "Science" (Class 11 Science convention).
    const used = new Set<string>();
    const groups: Array<{ subject: string; ids: string[] }> = [];
    if (courseIds.includes('c2') && courseIds.includes('c4')) {
      groups.push({ subject: 'Science', ids: ['c2', 'c4'] });
      used.add('c2'); used.add('c4');
    }
    const singleNames: Record<string, string> = { c1: 'Computer Science', c2: 'Physics', c3: 'Mathematics', c4: 'Chemistry', c5: 'English', c6: 'Web Development', c7: 'Accountancy', c8: 'Biology' };
    courseIds.forEach((cid) => {
      if (used.has(cid)) return;
      groups.push({ subject: singleNames[cid] ?? 'Subject', ids: [cid] });
    });

    const subjectGpa: SubjectGpa[] = groups.map((g) => {
      const gp = g.ids.reduce((sum, id) => sum + courseGpa(id), 0) / g.ids.length;
      const firstCourse = db.courses.find((c) => c.id === g.ids[0]);
      const rows = g.ids.flatMap((id) => byCourse.get(id) ?? []);
      const firstTerm = rows.filter((r) => r.term === 'Unit Test 1');
      const lastTerm = rows.filter((r) => r.term === 'Unit Test 2');
      const pctOf = (list: ExamResult[]) => (list.length ? list.reduce((s, r) => s + (r.marksObtained / r.maxMarks) * 100, 0) / list.length : 0);
      return {
        subject: g.subject, courseIds: g.ids, gpa: round1(gp),
        color: firstCourse?.color ?? 'indigo', icon: firstCourse?.icon ?? 'book',
        trend: firstTerm.length && lastTerm.length ? round1((pctOf(lastTerm) - pctOf(firstTerm)) / 10) : null,
      };
    });
    const overallGpa = subjectGpa.length ? round1(subjectGpa.reduce((sum, s) => sum + s.gpa, 0) / subjectGpa.length) : 0;
    const percentage = Math.round(overallGpa * 10);

    // Grade cards per term.
    const gradeCards: GradeCard[] = TERM_ORDER.map((term) => {
      const termResults = results.filter((r) => r.term === term);
      const rows: GradeCardRow[] = termResults.map((r) => {
        const pct = (r.marksObtained / r.maxMarks) * 100;
        return {
          subject: singleNames[r.courseId] ?? r.subject, courseId: r.courseId,
          marksObtained: r.marksObtained, maxMarks: r.maxMarks, percentage: Math.round(pct), grade: gradeFor(pct), remark: r.remark,
        };
      });
      const totalMarks = rows.reduce((s, r) => s + r.marksObtained, 0);
      const maxMarks = rows.reduce((s, r) => s + r.maxMarks, 0);
      const pct = maxMarks ? (totalMarks / maxMarks) * 100 : 0;
      const result: GradeCard['result'] = pct >= 33 ? 'PASS' : 'NEEDS IMPROVEMENT';
      return {
        term, rows, totalMarks, maxMarks, percentage: Math.round(pct), grade: gradeFor(pct), result,
      };
    }).filter((card) => card.rows.length > 0);

    const trend = gradeCards.map((c) => ({ term: c.term, percentage: c.percentage }));
    const sorted = [...subjectGpa].sort((a, b) => b.gpa - a.gpa);
    return {
      results, subjectGpa, overallGpa, percentage, grade: gradeFor(percentage), gradeCards, trend,
      bestSubject: sorted[0] ?? null, focusSubject: sorted[sorted.length - 1] ?? null,
    };
  });
}

/** Average marks percentage per subject across all students (admin analytics). */
export async function getExamPerformance(): Promise<Array<{ subject: string; average: number; highest: number; students: number }>> {
  return simulate(() => {
    const db = getDb();
    const groups = new Map<string, { sum: number; count: number; highest: number; students: Set<string>; subject: string }>();
    db.examResults.forEach((r) => {
      const course = db.courses.find((c) => c.id === r.courseId);
      const key = r.courseId;
      const pct = (r.marksObtained / r.maxMarks) * 100;
      if (!groups.has(key)) {
        const subject = r.courseId === 'c1' ? 'Computer Science' : r.subject;
        groups.set(key, { sum: 0, count: 0, highest: 0, students: new Set(), subject: subject || course?.title || 'Subject' });
      }
      const g = groups.get(key)!;
      g.sum += pct; g.count += 1; g.highest = Math.max(g.highest, pct); g.students.add(r.studentId);
    });
    const fixedNames: Record<string, string> = { c1: 'Computer Science', c2: 'Physics', c3: 'Mathematics', c4: 'Chemistry', c5: 'English', c6: 'Web Development', c7: 'Accountancy', c8: 'Biology' };
    return Array.from(groups.entries()).map(([courseId, g]) => ({
      subject: fixedNames[courseId] ?? g.subject,
      average: Math.round(g.sum / g.count),
      highest: Math.round(g.highest),
      students: g.students.size,
    })).sort((a, b) => b.average - a.average);
  });
}
