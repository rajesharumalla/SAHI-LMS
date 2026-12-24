/**
 * Dashboard aggregation service.
 * In production these become SQL views / RPCs (e.g. `admin_dashboard_summary`).
 */
import type { ActivityLog, CourseColor, CourseIcon, Notice, Teacher } from '../types';
import type { EnrichedSlot } from './courseService';
import type { AssignmentWithCourse } from './assignmentService';
import { enrichAssignment } from './assignmentService';
import { formatCompactINR, percent, timeToMinutes } from '../lib/utils';
import { getDb } from './mockDb';
import { simulate } from './api';

export interface AdminDashboardData {
  stats: {
    students: number; activeStudents: number; teachers: number; courses: number;
    feeCollected: number; feePending: number; attendance: number; collectionRate: number;
    pendingGrading: number; overdueInvoices: number;
  };
  feeMonthly: Array<{ month: string; collected: number; target: number; expenses: number; collectedLabel: string }>;
  attendanceTrend: Array<{ month: string; attendance: number }>;
  attendanceByClass: Array<{ name: string; shortName: string; attendance: number; students: number }>;
  attendanceDonut: Array<{ name: string; value: number; color: string }>;
  feeDistribution: Array<{ name: string; value: number; color: string }>;
  classStrength: Array<{ name: string; students: number }>;
  recentActivities: ActivityLog[];
  notices: Notice[];
}

export interface TeacherTodayClass extends EnrichedSlot {
  period: number;
  status: 'completed' | 'ongoing' | 'upcoming';
}

export interface TeacherDashboardData {
  teacher: Teacher;
  stats: { classesToday: number; totalStudents: number; pendingGrading: number; courses: number; gradedThisWeek: number };
  todayClasses: TeacherTodayClass[];
  pendingSubmissions: AssignmentWithCourse[];
  myCourses: Array<{ id: string; title: string; code: string; color: CourseColor; icon: CourseIcon; className: string; students: number; lessons: number }>;
  notices: Notice[];
  recentActivities: ActivityLog[];
  weeklyActivity: Array<{ day: string; submissions: number; graded: number }>;
}

export interface WeeklyActivityPoint {
  day: string;
  date: string;
  coursesWatched: number;
  assignmentsSubmitted: number;
  quizzesAttempted: number;
  hoursSpent: number;
  isToday: boolean;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CLASS_ORDER = ['Class 9', 'Class 10', 'Class 11 - Science', 'Class 11 - Commerce', 'Class 12 - Science', 'B.Sc Computer Science', 'B.Com'];

function shortClass(name: string): string {
  return name
    .replace('Class ', 'C')
    .replace(' - Science', ' Sci')
    .replace(' - Commerce', ' Com')
    .replace('B.Sc Computer Science', 'B.Sc CS')
    .replace('B.Com', 'B.Com');
}

function attendancePercent(records: Array<{ status: string }>): number {
  if (!records.length) return 0;
  const attended = records.filter((r) => r.status !== 'absent').length;
  return Math.round((attended / records.length) * 100);
}

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  return simulate(() => {
    const db = getDb();
    const now = new Date();
    const activeStudents = db.students.filter((s) => s.status === 'active');
    const feeCollected = db.payments.reduce((sum, p) => sum + p.amount, 0);
    const totalBilled = db.feeInvoices.reduce((sum, i) => sum + i.amount, 0);
    const feePending = db.feeInvoices.reduce((sum, i) => sum + Math.max(0, i.amount - i.paidAmount), 0);

    // Fee collection, target and expenses for the last 6 months.
    const feeMonthly: AdminDashboardData['feeMonthly'] = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const actualCollected = db.payments
        .filter((p) => `${new Date(p.date).getFullYear()}-${String(new Date(p.date).getMonth() + 1).padStart(2, '0')}` === key)
        .reduce((sum, p) => sum + p.amount, 0);
      const actualExpenses = db.expenses
        .filter((e) => e.date.slice(0, 7) === key)
        .reduce((sum, e) => sum + e.amount, 0);
      // Past months without seeded payments use a healthy deterministic baseline for the demo chart.
      const baselineCollected = 420000 + ((offset * 7) % 4) * 65000 + (offset === 5 ? 60000 : 0);
      const collected = actualCollected > 0 ? actualCollected : baselineCollected;
      const target = 900000 + ((offset * 3) % 3) * 50000;
      const expenses = actualExpenses > 0 ? actualExpenses : 280000 + ((offset * 5) % 3) * 45000;
      feeMonthly.push({
        month: MONTH_SHORT[d.getMonth()], collected, target, expenses,
        collectedLabel: formatCompactINR(collected),
      });
    }

    // Attendance trend over the same six months (live where data exists, seeded baseline otherwise).
    const attendanceTrend: AdminDashboardData['attendanceTrend'] = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthRecords = db.attendance.filter((a) => a.date.startsWith(key));
      const pct = monthRecords.length ? attendancePercent(monthRecords) : 88 + ((offset * 3) % 5);
      attendanceTrend.push({ month: MONTH_SHORT[d.getMonth()], attendance: pct });
    }

    const byClass = CLASS_ORDER.map((className) => {
      const ids = new Set(db.students.filter((s) => s.classSection === className).map((s) => s.id));
      const records = db.attendance.filter((a) => ids.has(a.studentId));
      return {
        name: className, shortName: shortClass(className),
        attendance: records.length ? attendancePercent(records) : 0, students: ids.size,
      };
    }).filter((c) => c.students > 0);

    const totalAttendance = attendancePercent(db.attendance);
    const presentCount = db.attendance.filter((a) => a.status === 'present').length;
    const lateCount = db.attendance.filter((a) => a.status === 'late').length;
    const absentCount = db.attendance.filter((a) => a.status === 'absent').length;

    const paid = activeStudents.filter((s) => s.feeStatus === 'paid').length;
    const partial = activeStudents.filter((s) => s.feeStatus === 'partial').length;
    const due = activeStudents.filter((s) => s.feeStatus === 'due').length;

    const classStrength = CLASS_ORDER.map((className) => ({
      name: shortClass(className), students: db.students.filter((s) => s.classSection === className).length,
    })).filter((c) => c.students > 0);

    return {
      stats: {
        students: activeStudents.length, activeStudents: activeStudents.length, teachers: db.teachers.filter((t) => t.status === 'active').length,
        courses: db.courses.length, feeCollected, feePending, attendance: totalAttendance,
        collectionRate: totalBilled ? Math.round((feeCollected / totalBilled) * 100) : 0,
        pendingGrading: db.assignments.filter((a) => a.status === 'submitted').length,
        overdueInvoices: db.feeInvoices.filter((i) => i.status === 'overdue').length,
      },
      feeMonthly, attendanceTrend, attendanceByClass: byClass,
      attendanceDonut: [
        { name: 'Present', value: presentCount, color: '#2fa57d' },
        { name: 'Late', value: lateCount, color: '#df8f33' },
        { name: 'Absent', value: absentCount, color: '#df7480' },
      ],
      feeDistribution: [
        { name: 'Paid', value: paid, color: '#2fa57d' },
        { name: 'Partial', value: partial, color: '#df8f33' },
        { name: 'Due', value: due, color: '#df7480' },
      ],
      classStrength,
      recentActivities: [...db.activities].sort((a, b) => +new Date(b.timestamp) - +new Date(a.timestamp)).slice(0, 7),
      notices: [...db.notices].sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.date) - +new Date(a.date)).slice(0, 4),
    };
  });
}

export async function getTeacherDashboard(teacherId: string): Promise<TeacherDashboardData> {
  return simulate(() => {
    const db = getDb();
    const teacher = db.teachers.find((t) => t.id === teacherId);
    if (!teacher) throw new Error('Teacher not found.');
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const today = dayNames[new Date().getDay()];
    const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

    const allSlots: EnrichedSlot[] = db.timetable.filter((s) => s.teacherId === teacherId).map((slot) => {
      const course = db.courses.find((c) => c.id === slot.courseId);
      return {
        ...slot,
        courseTitle: course?.title ?? 'Course', courseCode: course?.code ?? '—',
        courseColor: course?.color ?? 'indigo', courseIcon: course?.icon ?? 'book',
        teacherName: teacher.name, teacherAvatarColor: teacher.avatarColor,
      };
    });

    const todayRaw = allSlots.filter((s) => s.day === today).sort((a, b) => a.start.localeCompare(b.start));
    const todayClasses: TeacherTodayClass[] = todayRaw.map((slot, idx) => {
      const start = timeToMinutes(slot.start);
      const end = timeToMinutes(slot.end);
      const status: TeacherTodayClass['status'] = nowMinutes >= end ? 'completed' : nowMinutes >= start ? 'ongoing' : 'upcoming';
      return { ...slot, period: idx + 1, status };
    });

    const myCoursesRaw = db.courses.filter((c) => c.teacherId === teacherId);
    const myCourses = myCoursesRaw.map((c) => ({
      id: c.id, title: c.title, code: c.code, color: c.color, icon: c.icon, className: c.className,
      students: c.enrolledStudentIds.length, lessons: c.modules.reduce((sum, m) => sum + m.lessons.length, 0),
    }));
    const studentIds = new Set(myCoursesRaw.flatMap((c) => c.enrolledStudentIds));

    const pendingSubmissions = db.assignments
      .filter((a) => a.teacherId === teacherId && a.status === 'submitted')
      .map(enrichAssignment)
      .sort((a, b) => +new Date(a.submittedAt ?? a.createdAt) - +new Date(b.submittedAt ?? b.createdAt));

    const myAssignments = db.assignments.filter((a) => a.teacherId === teacherId);
    const weekStart = Date.now() - 7 * 24 * 3600 * 1000;
    const gradedThisWeek = myAssignments.filter((a) => a.grade && +new Date(a.grade.gradedAt) >= weekStart).length;

    const weeklyActivity: TeacherDashboardData['weeklyActivity'] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const submissions = myAssignments.filter((a) => a.submittedAt && +new Date(a.submittedAt) >= +d && +new Date(a.submittedAt) < +next).length;
      const graded = myAssignments.filter((a) => a.grade && +new Date(a.grade.gradedAt) >= +d && +new Date(a.grade.gradedAt) < +next).length;
      weeklyActivity.push({ day: d.toLocaleDateString('en-IN', { weekday: 'short' }), submissions, graded });
    }

    const notices = db.notices
      .filter((n) => n.audience === 'all' || n.audience === 'teachers')
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.date) - +new Date(a.date))
      .slice(0, 4);
    // Only updates from this teacher's own courses and leave requests.
    const courseTitles = myCoursesRaw.map((c) => c.title);
    const recentActivities = db.activities
      .filter((a) => a.userId === teacherId
        || (a.userId !== undefined && studentIds.has(a.userId) && courseTitles.some((title) => a.description.includes(title)))
        || a.description.startsWith(teacher.name))
      .sort((a, b) => +new Date(b.timestamp) - +new Date(a.timestamp))
      .slice(0, 6);

    return {
      teacher,
      stats: {
        classesToday: todayClasses.length, totalStudents: studentIds.size,
        pendingGrading: pendingSubmissions.length, courses: myCourses.length, gradedThisWeek,
      },
      todayClasses, pendingSubmissions: pendingSubmissions.slice(0, 6), myCourses, notices, recentActivities, weeklyActivity,
    };
  });
}

/** A week of study activity for the student dashboard chart (today reflects live actions). */
export async function getStudentWeeklyActivity(studentId: string): Promise<WeeklyActivityPoint[]> {
  return simulate(() => {
    const db = getDb();
    const watched = [3, 4, 2, 3, 4, 2, 3];
    const submittedBase = [1, 1, 0, 1, 2, 1, 0];
    const quizzes = [2, 1, 2, 1, 2, 2, 1];
    const hours = [11, 9, 13, 8, 15, 17, 12];
    const todayISO = new Date().toDateString();
    const submittedToday = db.assignments.filter((a) => a.studentId === studentId && a.submittedAt && new Date(a.submittedAt).toDateString() === todayISO).length;
    const lessonsToday = db.activities.filter((a) => a.userId === studentId && a.type === 'lesson' && new Date(a.timestamp).toDateString() === todayISO).length;

    const points: WeeklyActivityPoint[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const isToday = i === 6;
      points.push({
        day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        date: `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`,
        coursesWatched: watched[i] + (isToday ? lessonsToday : 0),
        assignmentsSubmitted: submittedBase[i] + (isToday ? submittedToday : 0),
        quizzesAttempted: quizzes[i],
        hoursSpent: hours[i] + (isToday ? submittedToday * 1 : 0),
        isToday,
      });
    }
    return points;
  });
}

/** Shared helper for "progress %" in admin lists. */
export function courseProgressPercent(completed: number, total: number): number {
  return percent(completed, total);
}
