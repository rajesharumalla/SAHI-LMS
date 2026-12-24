import type { ActivityLog, Student } from '../types';
import { getStudentAttendance } from '../services/attendanceService';
import type { AssignmentWithCourse } from '../services/assignmentService';
import { getAdminDashboard, type AdminDashboardData } from '../services/dashboardService';
import { listExpenses, listInvoices, listPayments } from '../services/feeService';
import { listStudents } from '../services/studentService';
import { CLASS_OPTIONS } from './programmes';
import { toISODate } from './utils';

/**
 * Figures for charts, counted only from saved records.
 * The dashboard service fills months without records with sample values, sets its own fee targets and
 * lists 7 of the 17 classes, so those fields are rebuilt here and must not be read from it directly.
 */
export interface MonthFigure { key: string; month: string; collected: number; billed: number; expenses: number }
export interface ClassFigure { name: string; students: number; attendance: number | null }
export interface AttendancePoint { key: string; month: string; attendance: number }

export interface AdminFigures {
  dashboard: Pick<AdminDashboardData, 'stats' | 'attendanceDonut' | 'feeDistribution' | 'recentActivities' | 'notices'>;
  months: MonthFigure[];
  classes: ClassFigure[];
  attendance: AttendancePoint[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function lastMonths(count: number): Array<{ key: string; month: string }> {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, month: MONTHS[d.getMonth()] };
  });
}

function classFigures(students: Student[]): ClassFigure[] {
  const names = [...new Set([...CLASS_OPTIONS, ...students.map((s) => s.classSection)])];
  return names.map((name) => {
    const inClass = students.filter((s) => s.classSection === name && s.status === 'active');
    // A student with no attendance taken yet is saved as 0, which is not a real average.
    const marked = inClass.filter((s) => s.attendancePercent > 0);
    return {
      name, students: inClass.length,
      attendance: marked.length ? Math.round(marked.reduce((sum, s) => sum + s.attendancePercent, 0) / marked.length) : null,
    };
  }).filter((c) => c.students > 0);
}

/** Months in which attendance was taken, read from one student per class. A month nobody has records for is left out. */
async function monthsWithAttendance(students: Student[]): Promise<Set<string>> {
  const sample = [...new Map(students.filter((s) => s.attendancePercent > 0).map((s) => [s.classSection, s.id])).values()];
  const data = await Promise.all(sample.map((id) => getStudentAttendance(id)));
  return new Set(data.flatMap((d) => d.records.map((r) => r.date.slice(0, 7))));
}

export async function getAdminFigures(): Promise<AdminFigures> {
  const studentsRequest = listStudents({ pageSize: 100000 }).then((page) => page.data);
  const [dashboard, payments, invoices, expenses, students, recorded] = await Promise.all([
    getAdminDashboard(), listPayments(), listInvoices(), listExpenses(), studentsRequest, studentsRequest.then(monthsWithAttendance),
  ]);
  const range = lastMonths(6);
  const total = <T,>(rows: T[], key: string, date: (row: T) => string, amount: (row: T) => number) => (
    rows.filter((row) => date(row) === key).reduce((sum, row) => sum + amount(row), 0));
  return {
    dashboard,
    months: range.map(({ key, month }) => ({
      key, month,
      collected: total(payments, key, (p) => toISODate(new Date(p.date)).slice(0, 7), (p) => p.amount),
      billed: total(invoices, key, (i) => i.dueDate.slice(0, 7), (i) => i.amount),
      expenses: total(expenses, key, (e) => e.date.slice(0, 7), (e) => e.amount),
    })),
    classes: classFigures(students),
    // The service covers the same six months in the same order.
    attendance: range.map(({ key, month }, i) => ({ key, month, attendance: dashboard.attendanceTrend[i]?.attendance ?? 0 })).filter((p) => recorded.has(p.key)),
  };
}

export interface StudyDay { day: string; date: string; lessons: number; submitted: number; marked: number; isToday: boolean }

/** The student's last seven days, counted from saved lessons, submissions and marks. */
export function studyWeek(assignments: AssignmentWithCourse[], activities: ActivityLog[], studentId: string): StudyDay[] {
  const on = (iso: string | null | undefined, day: string) => Boolean(iso) && new Date(iso as string).toDateString() === day;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const day = d.toDateString();
    return {
      day: d.toLocaleDateString('en-IN', { weekday: 'short' }), date: `${d.getDate()} ${MONTHS[d.getMonth()]}`, isToday: i === 6,
      lessons: activities.filter((a) => a.userId === studentId && a.type === 'lesson' && on(a.timestamp, day)).length,
      submitted: assignments.filter((a) => on(a.submittedAt, day)).length,
      marked: assignments.filter((a) => on(a.grade?.gradedAt, day)).length,
    };
  });
}
