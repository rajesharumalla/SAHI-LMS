/**
 * Teacher service — CRUD, timetable, leave requests and profile aggregation.
 * Future Supabase replacement: tables `teachers`, `leave_requests`, `timetable_slots`.
 */
import type { LeaveRequest, Teacher, TimetableSlot } from '../types';
import { DEFAULT_TEACHER_PASSWORD, credentialKey, hashPassword } from '../lib/password';
import { avatarColorFor, isValidEmail, isValidPhone } from '../lib/utils';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, request, uid } from './api';
import { DAY_ORDER, enrichSlot, type CourseWithMeta, type EnrichedSlot } from './courseService';

export interface TeacherQuery {
  search?: string;
  department?: string;
  status?: '' | 'active' | 'on_leave';
  sortBy?: 'name' | 'experienceYears' | 'department';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface TeacherInput {
  employeeId?: string;
  name: string;
  email: string;
  phone: string;
  gender: Teacher['gender'];
  qualification: string;
  experienceYears: number;
  department: string;
  designation: string;
  subjects: string[];
  classes: string[];
  joinDate: string;
  status: Teacher['status'];
  bio: string;
}

export interface LeaveRequestWithTeacher extends LeaveRequest {
  teacherName: string;
  teacherAvatarColor: string;
  department: string;
  employeeId: string;
}

export interface LeaveInput {
  teacherId: string;
  type: LeaveRequest['type'];
  fromDate: string;
  toDate: string;
  reason: string;
}

export interface TeacherProfileData {
  teacher: Teacher;
  courses: CourseWithMeta[];
  timetable: EnrichedSlot[];
  leaves: LeaveRequestWithTeacher[];
  stats: { students: number; courses: number; pendingLeaves: number; experienceYears: number };
}

export async function listTeachers(query: TeacherQuery = {}): Promise<{
  data: Teacher[]; total: number; page: number; pageSize: number; totalPages: number;
}> {
  return request(() => {
    const db = getDb();
    const { search = '', department = '', status = '', sortBy = 'name', sortDir = 'asc', page = 1, pageSize = 8 } = query;
    const needle = search.trim().toLowerCase();
    let rows = db.teachers.filter((t) => {
      const matchesSearch = !needle || t.name.toLowerCase().includes(needle) || t.email.toLowerCase().includes(needle)
        || t.employeeId.toLowerCase().includes(needle) || t.subjects.some((s) => s.toLowerCase().includes(needle));
      return matchesSearch && (!department || t.department === department) && (!status || t.status === status);
    });
    rows = [...rows].sort((a, b) => {
      const cmp = sortBy === 'experienceYears'
        ? a.experienceYears - b.experienceYears
        : String(a[sortBy]).localeCompare(String(b[sortBy]));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return { data: rows.slice(start, start + pageSize), total, page: safePage, pageSize, totalPages };
  });
}

export async function getTeacherById(id: string): Promise<Teacher> {
  return request(() => {
    const teacher = getDb().teachers.find((t) => t.id === id);
    if (!teacher) throw new ServiceError('Teacher not found. The record may have been removed.');
    return teacher;
  });
}

export function getDepartments(): string[] {
  return Array.from(new Set(getDb().teachers.map((t) => t.department))).sort();
}

function validateTeacherInput(input: TeacherInput, existingId?: string) {
  const db = getDb();
  assert(input.name.trim().length >= 3, 'Full name must be at least 3 characters.');
  assert(isValidEmail(input.email), 'Enter a valid email address.');
  assert(isValidPhone(input.phone), 'Enter a valid 10-digit Indian mobile number.');
  assert(input.qualification.trim().length >= 3, 'Qualification is required.');
  assert(Number.isFinite(input.experienceYears) && input.experienceYears >= 0 && input.experienceYears <= 50, 'Experience must be between 0 and 50 years.');
  assert(input.department.trim().length >= 2, 'Department is required.');
  assert(input.designation.trim().length >= 2, 'Designation is required.');
  assert(input.subjects.length > 0, 'Add at least one subject.');
  assert(Boolean(input.joinDate), 'Joining date is required.');
  const dupEmail = db.teachers.find((t) => t.id !== existingId && t.email.toLowerCase() === input.email.trim().toLowerCase());
  assert(!dupEmail, 'A teacher with this email address already exists.');
  if (input.employeeId?.trim()) {
    const dupId = db.teachers.find((t) => t.id !== existingId && t.employeeId.toLowerCase() === input.employeeId!.trim().toLowerCase());
    assert(!dupId, 'This employee ID is already in use.');
  }
}

export async function createTeacher(input: TeacherInput): Promise<Teacher> {
  return request(async () => {
    const passwordHash = await hashPassword(DEFAULT_TEACHER_PASSWORD);
    validateTeacherInput(input);
    const db = getDb();
    const teacher: Teacher = {
      ...input,
      id: uid('t'),
      employeeId: input.employeeId?.trim() || `SAH-T-${String(db.teachers.length + 1).padStart(3, '0')}`,
      name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.trim(),
      qualification: input.qualification.trim(), department: input.department.trim(),
      designation: input.designation.trim(), bio: input.bio.trim() || `${input.designation.trim()} in the ${input.department.trim()} department.`,
      avatarColor: avatarColorFor(input.name),
    };
    db.teachers.push(teacher);
    const now = new Date().toISOString();
    db.credentials[credentialKey('teacher', teacher.id)] = {
      role: 'teacher', linkedId: teacher.id, identifier: teacher.email, email: teacher.email, name: teacher.name,
      passwordHash, isDefaultPassword: true, createdAt: now, updatedAt: now,
    };
    addActivity(db, {
      type: 'teacher', title: 'New faculty member added',
      description: `${teacher.name} joined the ${teacher.department} department as ${teacher.designation}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return teacher;
  });
}

export async function updateTeacher(id: string, input: TeacherInput): Promise<Teacher> {
  return request(() => {
    validateTeacherInput(input, id);
    const db = getDb();
    const index = db.teachers.findIndex((t) => t.id === id);
    if (index === -1) throw new ServiceError('Teacher not found. It may have been deleted.');
    const updated: Teacher = {
      ...db.teachers[index], ...input,
      employeeId: input.employeeId?.trim() || db.teachers[index].employeeId,
      name: input.name.trim(), email: input.email.trim().toLowerCase(), phone: input.phone.trim(),
      qualification: input.qualification.trim(), department: input.department.trim(),
      designation: input.designation.trim(), bio: input.bio.trim(), avatarColor: db.teachers[index].avatarColor,
    };
    db.teachers[index] = updated;
    // Keep the sign-in account in sync with the teacher's record.
    const cred = db.credentials[credentialKey('teacher', id)];
    if (cred) Object.assign(cred, { identifier: updated.email, email: updated.email, name: updated.name });
    addActivity(db, {
      type: 'teacher', title: 'Faculty record updated',
      description: `${updated.name}’s profile was updated by the admin.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return updated;
  });
}

export async function deleteTeacher(id: string): Promise<{ id: string }> {
  return request(() => {
    const db = getDb();
    const teacher = db.teachers.find((t) => t.id === id);
    if (!teacher) throw new ServiceError('Teacher not found. It may already have been deleted.');
    if (id === 't1') throw new ServiceError('Dr. Rohan Mehta’s record cannot be removed because the teacher demo account uses it.');
    const assigned = db.courses.filter((c) => c.teacherId === id);
    if (assigned.length > 0) {
      throw new ServiceError(`Reassign ${assigned.map((c) => c.title).join(', ')} before removing this teacher.`);
    }
    db.teachers = db.teachers.filter((t) => t.id !== id);
    delete db.credentials[credentialKey('teacher', id)];
    db.leaveRequests = db.leaveRequests.filter((l) => l.teacherId !== id);
    addActivity(db, {
      type: 'teacher', title: 'Faculty member removed',
      description: `${teacher.name} (${teacher.employeeId}) was removed from the faculty register.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return { id };
  });
}

/** Enrich leave requests with teacher info. */
export function enrichLeaves(rows: LeaveRequest[]): LeaveRequestWithTeacher[] {
  const db = getDb();
  return rows
    .map((leave) => {
      const teacher = db.teachers.find((t) => t.id === leave.teacherId);
      return {
        ...leave,
        teacherName: teacher?.name ?? 'Unknown teacher',
        teacherAvatarColor: teacher?.avatarColor ?? 'indigo',
        department: teacher?.department ?? '—',
        employeeId: teacher?.employeeId ?? '—',
      };
    })
    .sort((a, b) => {
      const rank = { pending: 0, approved: 1, rejected: 2 } as const;
      return rank[a.status] - rank[b.status] || +new Date(b.appliedOn) - +new Date(a.appliedOn);
    });
}

export async function listLeaveRequests(teacherId?: string): Promise<LeaveRequestWithTeacher[]> {
  return request(() => {
    const rows = getDb().leaveRequests.filter((l) => !teacherId || l.teacherId === teacherId);
    return enrichLeaves(rows);
  });
}

export async function applyLeave(input: LeaveInput): Promise<LeaveRequestWithTeacher> {
  return request(() => {
    const db = getDb();
    assert(Boolean(input.teacherId), 'Teacher is required.');
    assert(Boolean(input.fromDate && input.toDate), 'Please select both start and end dates.');
    assert(input.fromDate <= input.toDate, 'End date cannot be before the start date.');
    assert(input.reason.trim().length >= 10, 'Please give a brief reason (at least 10 characters).');
    const leave: LeaveRequest = {
      id: uid('lr'), teacherId: input.teacherId, type: input.type, fromDate: input.fromDate, toDate: input.toDate,
      reason: input.reason.trim(), status: 'pending', appliedOn: new Date().toISOString(),
    };
    db.leaveRequests.unshift(leave);
    const teacher = db.teachers.find((t) => t.id === input.teacherId);
    addActivity(db, {
      type: 'leave', title: 'Leave request submitted',
      description: `${teacher?.name ?? 'A teacher'} applied for ${leave.type} from ${input.fromDate} to ${input.toDate}.`,
      timestamp: new Date().toISOString(), role: 'teacher',
    });
    persistDb();
    return enrichLeaves([leave])[0];
  });
}

export async function reviewLeaveRequest(id: string, status: 'approved' | 'rejected', reviewer = 'Dr. S. K. Rao (Principal)'): Promise<LeaveRequestWithTeacher> {
  return request(() => {
    const db = getDb();
    const leave = db.leaveRequests.find((l) => l.id === id);
    if (!leave) throw new ServiceError('Leave request not found.');
    if (leave.status !== 'pending') throw new ServiceError(`This request has already been ${leave.status}.`);
    leave.status = status;
    leave.reviewedBy = reviewer;
    const teacher = db.teachers.find((t) => t.id === leave.teacherId);
    addActivity(db, {
      type: 'leave', title: `Leave request ${status}`,
      description: `${teacher?.name ?? 'Teacher'}’s ${leave.type} request (${leave.fromDate} – ${leave.toDate}) was ${status}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return enrichLeaves([leave])[0];
  });
}

export async function getTeacherProfile(id: string): Promise<TeacherProfileData> {
  return request(() => {
    const db = getDb();
    const teacher = db.teachers.find((t) => t.id === id);
    if (!teacher) throw new ServiceError('Teacher not found. The record may have been removed.');
    const courses: CourseWithMeta[] = db.courses.filter((c) => c.teacherId === id).map((c) => {
      const studentCount = c.enrolledStudentIds.length;
      return {
        ...c,
        teacherName: teacher.name, teacherAvatarColor: teacher.avatarColor, teacherDesignation: teacher.designation,
        lessonCount: c.modules.reduce((sum, m) => sum + m.lessons.length, 0),
        moduleCount: c.modules.length, studentCount, schedule: db.timetable.filter((s) => s.courseId === c.id),
      };
    });
    const timetable = db.timetable
      .filter((s) => s.teacherId === id)
      .map(enrichSlot)
      .sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start.localeCompare(b.start));
    const leaves = enrichLeaves(db.leaveRequests.filter((l) => l.teacherId === id));
    const studentIds = new Set(db.courses.filter((c) => c.teacherId === id).flatMap((c) => c.enrolledStudentIds));
    return {
      teacher, courses, timetable, leaves,
      stats: {
        students: studentIds.size, courses: courses.length,
        pendingLeaves: leaves.filter((l) => l.status === 'pending').length,
        experienceYears: teacher.experienceYears,
      },
    };
  });
}

/** Enriched timetable for a teacher (used by the teacher portal). */
export async function getTeacherTimetable(teacherId: string): Promise<EnrichedSlot[]> {
  return request(() => {
    const db = getDb();
    assert(db.teachers.some((t) => t.id === teacherId), 'Teacher not found.');
    return db.timetable
      .filter((s: TimetableSlot) => s.teacherId === teacherId)
      .map(enrichSlot)
      .sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.start.localeCompare(b.start));
  });
}
