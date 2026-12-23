/**
 * Student service — list/filter/sort/paginate, CRUD and aggregated profile.
 * Future Supabase replacement: `supabase.from('students')...`
 */
import type {
  Assignment,
  AttendanceRecord,
  Course,
  Enrollment,
  FeeInvoice,
  Payment,
  Student,
} from '../types';
import { avatarColorFor, isValidBirthDate, isValidEmail, isValidPhone } from '../lib/utils';
import { credentialKey, DEFAULT_STUDENT_PASSWORD, hashPassword } from '../lib/password';
import { addActivity, dateOnlyOffset, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';
import { summarizeAttendance } from './attendanceService';
import { CLASS_OPTIONS, institutionForClass, streamForClass } from '../lib/programmes';

export { CLASS_OPTIONS, streamForClass } from '../lib/programmes';

export interface StudentQuery {
  search?: string;
  classSection?: string;
  status?: '' | 'active' | 'inactive';
  sortBy?: 'name' | 'rollNo' | 'classSection' | 'gpa' | 'attendancePercent' | 'feeStatus';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StudentInput {
  name: string;
  email: string;
  phone: string;
  gender: Student['gender'];
  dob: string;
  bloodGroup: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  classSection: string;
  stream: string;
  rollNo?: string;
  status?: Student['status'];
  guardian: Student['guardian'];
}

export interface StudentProfileData {
  student: Student;
  enrollments: Array<Enrollment & { course: Course; progress: number }>;
  invoices: FeeInvoice[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  attendanceSummary: { total: number; present: number; absent: number; late: number; percent: number };
  assignments: Assignment[];
}

function normalizeAttendance(studentId: string): StudentProfileData['attendanceSummary'] {
  return summarizeAttendance(getDb().attendance.filter((record) => record.studentId === studentId));
}

function validateStudentInput(input: StudentInput, existingId?: string) {
  assert(input.name.trim().length >= 3, 'Full name must be at least 3 characters.');
  assert(isValidEmail(input.email), 'Enter a valid email address.');
  assert(isValidPhone(input.phone), 'Enter a valid 10-digit Indian mobile number.');
  assert(isValidBirthDate(input.dob), 'Enter a valid date of birth on or before today.');
  assert(CLASS_OPTIONS.includes(input.classSection), 'Please select a class / programme.');
  assert(input.address.trim().length >= 5, 'Please enter a residential address.');
  assert(Boolean(input.city.trim() && input.state.trim()), 'City and state are required.');
  assert(/^[1-9]\d{5}$/.test(input.pinCode.trim()), 'Enter a valid 6-digit Indian PIN code.');
  assert(input.guardian.name.trim().length >= 3, 'Guardian name is required.');
  assert(isValidPhone(input.guardian.phone), 'Enter a valid guardian mobile number.');
  const db = getDb();
  const duplicateEmail = db.students.find(
    (s) => s.id !== existingId && s.email.toLowerCase() === input.email.trim().toLowerCase(),
  );
  assert(!duplicateEmail, 'A student with this email address already exists.');
  if (input.rollNo?.trim()) {
    const duplicateRoll = db.students.find(
      (s) => s.id !== existingId && s.rollNo.toLowerCase() === input.rollNo!.trim().toLowerCase(),
    );
    assert(!duplicateRoll, 'This roll number is already assigned to another student.');
  }
}

export async function listStudents(query: StudentQuery = {}): Promise<Paginated<Student>> {
  return simulate(() => {
    const db = getDb();
    const {
      search = '', classSection = '', status = '',
      sortBy = 'name', sortDir = 'asc', page = 1, pageSize = 8,
    } = query;
    const needle = search.trim().toLowerCase();
    let rows = db.students.filter((s) => {
      const matchesSearch = !needle
        || s.name.toLowerCase().includes(needle)
        || s.rollNo.toLowerCase().includes(needle)
        || s.email.toLowerCase().includes(needle)
        || s.classSection.toLowerCase().includes(needle);
      const matchesClass = !classSection || s.classSection === classSection;
      const matchesStatus = !status || s.status === status;
      return matchesSearch && matchesClass && matchesStatus;
    });
    const feeOrder: Record<string, number> = { paid: 0, partial: 1, due: 2 };
    rows = [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'gpa' || sortBy === 'attendancePercent') cmp = a[sortBy] - b[sortBy];
      else if (sortBy === 'feeStatus') cmp = (feeOrder[a.feeStatus] ?? 0) - (feeOrder[b.feeStatus] ?? 0);
      else cmp = String(a[sortBy]).localeCompare(String(b[sortBy]));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return { data: rows.slice(start, start + pageSize), total, page: safePage, pageSize, totalPages };
  });
}

export async function getStudentById(id: string): Promise<Student> {
  return simulate(() => {
    const student = getDb().students.find((s) => s.id === id);
    if (!student) throw new ServiceError('Student not found. The record may have been removed.');
    return student;
  });
}

export async function getStudentProfile(id: string): Promise<StudentProfileData> {
  return simulate(() => {
    const db = getDb();
    const student = db.students.find((s) => s.id === id);
    if (!student) throw new ServiceError('Student not found. The record may have been removed.');
    const enrollments = db.enrollments
      .filter((e) => e.studentId === id)
      .map((e) => {
        const course = db.courses.find((c) => c.id === e.courseId)!;
        const totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
        return { ...e, course, progress: totalLessons ? Math.round((e.completedLessonIds.length / totalLessons) * 100) : 0 };
      })
      .filter((e) => Boolean(e.course));
    return {
      student,
      enrollments,
      invoices: db.feeInvoices.filter((i) => i.studentId === id),
      payments: db.payments.filter((p) => p.studentId === id).sort((a, b) => +new Date(b.date) - +new Date(a.date)),
      attendance: db.attendance.filter((a) => a.studentId === id).sort((a, b) => b.date.localeCompare(a.date)),
      attendanceSummary: normalizeAttendance(id),
      assignments: db.assignments.filter((a) => a.studentId === id),
    };
  });
}

export async function createStudent(input: StudentInput): Promise<CreateStudentResult> {
  return simulate(async () => {
    const passwordHash = await hashPassword(DEFAULT_STUDENT_PASSWORD);
    validateStudentInput(input);
    const db = getDb();
    const nextNumber = 1042 + db.students.length + 1;
    let rollNo = input.rollNo?.trim() || `SAH-${new Date().getFullYear()}-${nextNumber}`;
    while (db.students.some((s) => s.rollNo.toLowerCase() === rollNo.toLowerCase())) {
      rollNo = `SAH-${new Date().getFullYear()}-${Number(rollNo.split('-').pop()) + 1}`;
    }
    const student: Student = {
      id: uid('s'),
      rollNo,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      gender: input.gender,
      dob: input.dob,
      bloodGroup: input.bloodGroup || 'O+',
      address: input.address.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      pinCode: input.pinCode.trim(),
      institution: institutionForClass(input.classSection),
      classSection: input.classSection,
      stream: streamForClass(input.classSection),
      academicYear: db.students[0]?.academicYear ?? '2026-27',
      admissionDate: dateOnlyOffset(0),
      guardian: { ...input.guardian, name: input.guardian.name.trim(), phone: input.guardian.phone.trim() },
      status: input.status ?? 'active',
      avatarColor: avatarColorFor(input.name),
      attendancePercent: 0,
      gpa: 0,
      feeStatus: 'due',
      totalFee: 0,
      paidFee: 0,
      documents: [],
    };
    db.students.unshift(student);

    const now = new Date().toISOString();
    db.credentials[credentialKey('student', student.id)] = {
      role: 'student', linkedId: student.id, identifier: student.rollNo, email: student.email, name: student.name,
      passwordHash, isDefaultPassword: true, createdAt: now, updatedAt: now,
    };

    addActivity(db, {
      type: 'student', title: 'New student admitted',
      description: `${student.name} (${student.rollNo}) was added to ${student.classSection}. Login account created with a default password.`,
      timestamp: now, role: 'admin',
    });
    persistDb();
    return {
      student,
      credential: { identifier: student.rollNo, email: student.email },
    };
  });
}

/** Result of admitting a student: the record and its non-secret sign-in details. */
export interface CreateStudentResult {
  student: Student;
  credential: {
    identifier: string;
    email: string;
  };
}

export async function updateStudent(id: string, input: StudentInput): Promise<Student> {
  return simulate(() => {
    validateStudentInput(input, id);
    const db = getDb();
    const index = db.students.findIndex((s) => s.id === id);
    if (index === -1) throw new ServiceError('Student not found. It may have been deleted.');
    const previous = db.students[index];
    const updated: Student = {
      ...previous,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      gender: input.gender,
      dob: input.dob,
      bloodGroup: input.bloodGroup || previous.bloodGroup,
      address: input.address.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      pinCode: input.pinCode.trim(),
      institution: institutionForClass(input.classSection),
      classSection: input.classSection,
      stream: streamForClass(input.classSection),
      rollNo: input.rollNo?.trim() || previous.rollNo,
      status: input.status ?? previous.status,
      guardian: { ...input.guardian },
      avatarColor: avatarColorFor(input.name),
    };
    db.students[index] = updated;
    // Keep the sign-in account in sync with the student's record.
    const cred = db.credentials[credentialKey('student', id)];
    if (cred) {
      cred.identifier = updated.rollNo;
      cred.email = updated.email;
      cred.name = updated.name;
    }
    addActivity(db, {
      type: 'student', title: 'Student record updated',
      description: `${updated.name} (${updated.rollNo}) details were updated by the admin.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return updated;
  });
}

export async function deleteStudent(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const student = db.students.find((s) => s.id === id);
    if (!student) throw new ServiceError('Student not found. It may already have been deleted.');
    if (id === 's1') throw new ServiceError('The primary demo student (Aarav Sharma) cannot be deleted.');
    db.students = db.students.filter((s) => s.id !== id);
    delete db.credentials[credentialKey('student', id)];
    db.enrollments = db.enrollments.filter((e) => e.studentId !== id);
    db.examResults = db.examResults.filter((result) => result.studentId !== id);
    db.attendance = db.attendance.filter((a) => a.studentId !== id);
    db.assignments = db.assignments.filter((a) => a.studentId !== id);
    db.feeInvoices = db.feeInvoices.filter((i) => i.studentId !== id);
    db.payments = db.payments.filter((p) => p.studentId !== id);
    db.books.forEach((b) => {
      // Nothing to adjust: copies are recalculated from borrows below.
    });
    db.borrows = db.borrows.filter((b) => b.studentId !== id);
    db.busRoutes.forEach((route) => {
      const allocation = db.transportAllocations.find((t) => t.studentId === id && t.routeId === route.id);
      if (allocation) route.occupied = Math.max(0, route.occupied - 1);
    });
    db.transportAllocations = db.transportAllocations.filter((t) => t.studentId !== id);
    const hostelAllocation = db.hostelAllocations.find((h) => h.studentId === id);
    if (hostelAllocation) {
      const block = db.hostelBlocks.find((b) => b.id === hostelAllocation.blockId);
      const room = block?.rooms.find((r) => r.roomNo === hostelAllocation.roomNo);
      if (block) block.occupied = Math.max(0, block.occupied - 1);
      if (room) room.occupied = Math.max(0, room.occupied - 1);
    }
    db.hostelAllocations = db.hostelAllocations.filter((h) => h.studentId !== id);
    db.courses.forEach((course) => {
      course.enrolledStudentIds = course.enrolledStudentIds.filter((sid) => sid !== id);
    });
    db.books.forEach((book) => {
      const active = db.borrows.filter((b) => b.bookId === book.id && !b.returnedOn).length;
      book.availableCopies = Math.max(0, book.totalCopies - active);
    });
    addActivity(db, {
      type: 'student', title: 'Student record removed',
      description: `${student.name} (${student.rollNo}) was removed from the student register.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return { id };
  });
}

/** Distinct class sections present in the database, for filter dropdowns. */
export function getClassSections(): string[] {
  return Array.from(new Set(getDb().students.map((s) => s.classSection))).sort();
}
