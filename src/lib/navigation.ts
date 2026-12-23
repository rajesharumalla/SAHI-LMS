import {
  Activity, BarChart3, BedDouble, BookOpen, Bus, CalendarCheck, CalendarDays, ClipboardCheck, ClipboardList,
  FileText, GraduationCap, LayoutDashboard, Library, Megaphone, Wallet, Users, UserCog, UserRoundCheck,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../types';

export interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  end?: boolean;
}

export const studentNav: NavItem[] = [
  { to: '/student', labelKey: 'navDashboard', icon: LayoutDashboard, end: true },
  { to: '/student/activities', labelKey: 'navMyActivities', icon: Activity },
  { to: '/student/courses', labelKey: 'navEnrolledCourses', icon: BookOpen },
  { to: '/student/assignments', labelKey: 'navAssignments', icon: ClipboardList },
  { to: '/student/attendance', labelKey: 'navAttendance', icon: CalendarCheck },
  { to: '/student/fees', labelKey: 'navFees', icon: Wallet },
  { to: '/student/exams', labelKey: 'navExams', icon: GraduationCap },
  { to: '/student/timetable', labelKey: 'navTimetable', icon: CalendarDays },
  { to: '/student/library', labelKey: 'navLibrary', icon: Library },
  { to: '/student/notices', labelKey: 'navNotices', icon: Megaphone },
  { to: '/student/profile', labelKey: 'navProfileSettings', icon: UserCog },
];

export const adminNav: NavItem[] = [
  { to: '/admin', labelKey: 'navDashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/students', labelKey: 'navStudents', icon: Users },
  { to: '/admin/teachers', labelKey: 'navTeachers', icon: UserRoundCheck },
  { to: '/admin/courses', labelKey: 'navCourses', icon: BookOpen },
  { to: '/admin/finance', labelKey: 'navFinance', icon: Wallet },
  { to: '/admin/reports', labelKey: 'navReports', icon: BarChart3 },
  { to: '/admin/notices', labelKey: 'navNotices', icon: Megaphone },
  { to: '/admin/calendar', labelKey: 'navCalendar', icon: CalendarDays },
  { to: '/admin/library', labelKey: 'navLibrary', icon: Library },
  { to: '/admin/transport', labelKey: 'navTransport', icon: Bus },
  { to: '/admin/hostel', labelKey: 'navHostel', icon: BedDouble },
  { to: '/admin/exams', labelKey: 'navAdminExams', icon: ClipboardCheck },
];

export const teacherNav: NavItem[] = [
  { to: '/teacher', labelKey: 'navDashboard', icon: LayoutDashboard, end: true },
  { to: '/teacher/classes', labelKey: 'navMyClasses', icon: BookOpen },
  { to: '/teacher/assignments', labelKey: 'navAssignments', icon: ClipboardList },
  { to: '/teacher/timetable', labelKey: 'navTimetable', icon: CalendarDays },
  { to: '/teacher/leaves', labelKey: 'navLeaveRequests', icon: FileText },
  { to: '/teacher/profile', labelKey: 'navProfileSettings', icon: UserCog },
];

export function navForRole(role: Role): NavItem[] {
  if (role === 'admin') return adminNav;
  if (role === 'teacher') return teacherNav;
  return studentNav;
}

export function homeForRole(role: Role): string {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  return '/student';
}

/** Short labels for the topbar on very small screens. */
export const shortTitleFor = (pathname: string, items: NavItem[]): string => {
  const exact = items.find((i) => i.to === pathname);
  if (exact) return exact.labelKey;
  const partial = [...items].sort((a, b) => b.to.length - a.to.length).find((i) => pathname.startsWith(i.to) && i.to !== '/admin' && i.to !== '/student' && i.to !== '/teacher');
  return partial?.labelKey ?? 'navDashboard';
};
