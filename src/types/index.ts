/**
 * SAHI LMS — shared domain types.
 * These mirror the future PostgreSQL/Supabase tables so the mock service
 * layer can be swapped for real queries with minimal UI changes.
 */

export type Role = 'admin' | 'teacher' | 'student';
export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
export type AttendanceStatus = 'present' | 'absent' | 'late';
export type AssignmentStatus = 'pending' | 'submitted' | 'graded' | 'overdue';
export type FeeStatus = 'paid' | 'partial' | 'due';
export type InvoiceStatus = 'paid' | 'partial' | 'due' | 'overdue';
export type PaymentMethod = 'UPI' | 'Card' | 'Net Banking' | 'Cash';
export type CourseColor = 'indigo' | 'sky' | 'violet' | 'emerald' | 'rose' | 'amber' | 'teal' | 'orange';
export type CourseIcon = 'network' | 'atom' | 'sigma' | 'flask' | 'book' | 'code' | 'landmark' | 'dna';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  identifier: string;
  subtitle: string;
  avatarColor: string;
  linkedId: string;
  /** True when the account is still signing in with an admin-issued default password. */
  passwordIsDefault?: boolean;
}

/**
 * Local demo credential. Supabase Auth will own credentials after integration.
 */
export interface AuthCredential {
  role: Role;
  /** Links to `students.id`, `teachers.id` or `'admin-1'`. */
  linkedId: string;
  /** Primary login id: roll number for students, email address for staff. */
  identifier: string;
  /** Alternate login id for students (their school email address). */
  email: string;
  name: string;
  passwordHash: string;
  /** True until the account owner sets a personal password. */
  isDefaultPassword: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface Guardian {
  name: string;
  relation: string;
  phone: string;
  occupation: string;
}

export interface StudentDocument {
  id: string;
  name: string;
  type: string;
  sizeKb: number;
  uploadedOn: string;
}

export interface Student {
  id: string;
  rollNo: string;
  name: string;
  email: string;
  phone: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  bloodGroup: string;
  address: string;
  city: string;
  state: string;
  pinCode?: string;
  institution?: string;
  classSection: string;
  stream: string;
  academicYear: string;
  admissionDate: string;
  guardian: Guardian;
  status: 'active' | 'inactive';
  avatarColor: string;
  attendancePercent: number;
  gpa: number;
  feeStatus: FeeStatus;
  totalFee: number;
  paidFee: number;
  documents: StudentDocument[];
}

export interface Teacher {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  gender: 'Male' | 'Female';
  qualification: string;
  experienceYears: number;
  department: string;
  designation: string;
  subjects: string[];
  classes: string[];
  joinDate: string;
  status: 'active' | 'on_leave';
  avatarColor: string;
  bio: string;
}

export interface LessonPdf {
  fileName: string;
  sizeMb: number;
  pages: number;
  title: string;
  description: string;
}

export interface Lesson {
  id: string;
  title: string;
  durationMinutes: number;
  type: 'video' | 'pdf' | 'quiz';
  description: string;
  contentTitle: string;
  contentSummary: string;
  keyPoints: string[];
  pdf?: LessonPdf;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string;
  teacherId: string;
  className: string;
  stream: string;
  credits: number;
  color: CourseColor;
  icon: CourseIcon;
  modules: CourseModule[];
  enrolledStudentIds: string[];
  createdAt: string;
}

export interface TimetableSlot {
  id: string;
  day: Weekday;
  start: string;
  end: string;
  courseId: string;
  teacherId: string;
  className: string;
  room: string;
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  completedLessonIds: string[];
  enrolledOn: string;
}

export interface Submission {
  id: string;
  fileName: string;
  sizeKb: number;
  note: string;
  submittedAt: string;
  late: boolean;
}

export interface AssignmentGrade {
  marksObtained: number;
  feedback: string;
  gradedAt: string;
  gradedBy: string;
}

export interface Assignment {
  id: string;
  title: string;
  courseId: string;
  teacherId: string;
  studentId: string;
  className: string;
  description: string;
  instructions: string[];
  dueDate: string;
  maxMarks: number;
  fileTypes: string[];
  maxFileSizeMb: number;
  timeLimitMinutes: number;
  status: AssignmentStatus;
  createdAt: string;
  submittedAt?: string;
  submission?: Submission;
  grade?: AssignmentGrade;
}

export interface FeeInvoice {
  id: string;
  studentId: string;
  title: string;
  term: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: InvoiceStatus;
  academicYear: string;
  paidOn?: string;
}

export interface Payment {
  id: string;
  receiptNo: string;
  studentId: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  txnId: string;
  date: string;
  status: 'success';
}

export interface FeeStructure {
  id: string;
  className: string;
  tuition: number;
  labAndExam: number;
  transport: number;
  hostel: number;
  total: number;
  academicYear: string;
}

export interface Expense {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
  vendor: string;
  status: 'paid' | 'pending';
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  courseId?: string;
}

export interface Exam {
  id: string;
  title: string;
  courseId: string;
  className: string;
  date: string; // ISO
  startTime: string;
  durationMinutes: number;
  maxMarks: number;
  room: string;
  type: 'Unit Test' | 'Mid Term' | 'Final';
  resultsPublished: boolean;
}

export interface ExamResult {
  id: string;
  studentId: string;
  courseId: string;
  subject: string;
  term: string;
  marksObtained: number;
  maxMarks: number;
  examDate: string;
  remark: string;
}

export type NoticeCategory = 'exam' | 'event' | 'holiday' | 'general' | 'fee';
export type NoticeAudience = 'all' | 'students' | 'teachers' | 'parents';

export interface Notice {
  id: string;
  title: string;
  content: string;
  category: NoticeCategory;
  audience: NoticeAudience;
  date: string;
  pinned: boolean;
  author: string;
}

export type EventType = 'exam' | 'holiday' | 'cultural' | 'sports' | 'meeting';

export interface SchoolEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string;
  type: EventType;
  venue: string;
  description: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
  coverColor: string;
  description: string;
  rating: number;
  isEbook?: boolean;
}

export interface BorrowRecord {
  id: string;
  bookId: string;
  studentId: string;
  borrowedOn: string; // YYYY-MM-DD
  dueOn: string; // YYYY-MM-DD
  returnedOn?: string;
  status: 'borrowed' | 'returned' | 'overdue';
}

export interface BusRoute {
  id: string;
  name: string;
  busNumber: string;
  driverName: string;
  driverPhone: string;
  capacity: number;
  occupied: number;
  fee: number;
  status: 'active' | 'maintenance';
  stops: { name: string; time: string }[];
}

export interface TransportAllocation {
  id: string;
  studentId: string;
  routeId: string;
  stop: string;
  session: string;
}

export interface HostelRoom {
  id: string;
  roomNo: string;
  floor: number;
  capacity: number;
  occupied: number;
  type: 'AC' | 'Non-AC';
}

export interface HostelBlock {
  id: string;
  name: string;
  warden: string;
  wardenPhone: string;
  gender: 'Boys' | 'Girls';
  capacity: number;
  occupied: number;
  feePerYear: number;
  rooms: HostelRoom[];
}

export interface HostelAllocation {
  id: string;
  studentId: string;
  blockId: string;
  roomNo: string;
  allocatedOn: string;
}

export interface LeaveRequest {
  id: string;
  teacherId: string;
  type: 'Casual Leave' | 'Sick Leave' | 'Earned Leave' | 'Compensatory Off';
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedOn: string;
  reviewedBy?: string;
}

export type ActivityType =
  | 'submission'
  | 'grade'
  | 'announcement'
  | 'payment'
  | 'enrollment'
  | 'lesson'
  | 'exam'
  | 'discussion'
  | 'student'
  | 'teacher'
  | 'course'
  | 'leave'
  | 'library';

export interface ActivityLog {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  userId?: string;
  userName?: string;
  role?: Role | 'system';
}

export interface DiscussionReply {
  id: string;
  authorId: string;
  authorName: string;
  authorColor: string;
  content: string;
  createdAt: string;
}

export interface DiscussionPost {
  id: string;
  courseId: string;
  authorId: string;
  authorName: string;
  authorRole: 'student' | 'teacher';
  authorColor: string;
  content: string;
  createdAt: string;
  likes: string[]; // user ids who liked
  replies: DiscussionReply[];
}

export interface MockDatabase {
  version: number;
  students: Student[];
  teachers: Teacher[];
  courses: Course[];
  timetable: TimetableSlot[];
  enrollments: Enrollment[];
  assignments: Assignment[];
  feeInvoices: FeeInvoice[];
  payments: Payment[];
  feeStructures: FeeStructure[];
  expenses: Expense[];
  attendance: AttendanceRecord[];
  exams: Exam[];
  examResults: ExamResult[];
  notices: Notice[];
  events: SchoolEvent[];
  books: Book[];
  borrows: BorrowRecord[];
  busRoutes: BusRoute[];
  transportAllocations: TransportAllocation[];
  hostelBlocks: HostelBlock[];
  hostelAllocations: HostelAllocation[];
  leaveRequests: LeaveRequest[];
  activities: ActivityLog[];
  discussions: DiscussionPost[];
  readNotices: Record<string, string[]>;
  /** Sign-in credentials keyed by `credentialKey(role, linkedId)` e.g. `student:s1`. */
  credentials: Record<string, AuthCredential>;
}
