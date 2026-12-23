/**
 * Attendance service.
 * Future Supabase replacement: table `attendance` (student_id, date, status, course_id).
 */
import type { AttendanceRecord } from '../types';
import { getDb } from './mockDb';
import { ServiceError, simulate } from './api';

export interface AttendanceSummary {
  total: number;
  present: number; // includes late arrivals
  absent: number;
  late: number;
  percent: number;
}

export interface StudentAttendanceData {
  records: AttendanceRecord[];
  summary: AttendanceSummary;
}

export function summarizeAttendance(records: AttendanceRecord[]): AttendanceSummary {
  const presentOnly = records.filter((r) => r.status === 'present').length;
  const late = records.filter((r) => r.status === 'late').length;
  const absent = records.filter((r) => r.status === 'absent').length;
  const total = presentOnly + late + absent;
  return {
    total,
    present: presentOnly + late,
    absent,
    late,
    percent: total ? Math.round(((presentOnly + late) / total) * 100) : 0,
  };
}

export async function getStudentAttendance(studentId: string): Promise<StudentAttendanceData> {
  return simulate(() => {
    const db = getDb();
    if (!db.students.some((s) => s.id === studentId)) throw new ServiceError('Student not found.');
    const records = db.attendance
      .filter((a) => a.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
    return { records, summary: summarizeAttendance(records) };
  });
}
