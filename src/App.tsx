import { Suspense, lazy, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './context/AppContext';
import { homeForRole } from './lib/navigation';
import type { Role } from './types';
import { StartScreen } from './components/ui/StartScreen';
import { TricolourBackdrop } from './components/ui/TricolourBackdrop';

// Public pages
import Landing from './pages/Landing';
import NotFound from './pages/NotFound';

const Login = lazy(() => import('./pages/Login'));
const ChangeStarterPassword = lazy(() => import('./pages/ChangeStarterPassword'));
const AppShell = lazy(() => import('./components/layout/AppShell').then((m) => ({ default: m.AppShell })));
const ToastViewport = lazy(() => import('./components/ui/Toast').then((m) => ({ default: m.ToastViewport })));

// Student portal
const StudentDashboard = lazy(() => import('./pages/student/Dashboard'));
const StudentActivities = lazy(() => import('./pages/student/Activities'));
const StudentCourses = lazy(() => import('./pages/student/Courses'));
const StudentCourseDetail = lazy(() => import('./pages/student/CourseDetail'));
const StudentAssignments = lazy(() => import('./pages/student/Assignments'));
const StudentAssignmentDetail = lazy(() => import('./pages/student/AssignmentDetail'));
const StudentAttendance = lazy(() => import('./pages/student/Attendance'));
const StudentFees = lazy(() => import('./pages/student/Fees'));
const StudentExams = lazy(() => import('./pages/student/Exams'));
const StudentTimetable = lazy(() => import('./pages/student/Timetable'));
const StudentLibrary = lazy(() => import('./pages/student/Library'));
const StudentNotices = lazy(() => import('./pages/student/Notices'));
const StudentProfile = lazy(() => import('./pages/student/Profile'));

// Admin portal
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminStudents = lazy(() => import('./pages/admin/Students'));
const AdminStudentProfile = lazy(() => import('./pages/admin/StudentProfile'));
const AdminTeachers = lazy(() => import('./pages/admin/Teachers'));
const AdminTeacherProfile = lazy(() => import('./pages/admin/TeacherProfile'));
const AdminCourses = lazy(() => import('./pages/admin/Courses'));
const AdminFinance = lazy(() => import('./pages/admin/Finance'));
const AdminReports = lazy(() => import('./pages/admin/Reports'));
const AdminNotices = lazy(() => import('./pages/admin/Notices'));
const AdminCalendar = lazy(() => import('./pages/admin/Calendar'));
const AdminLibrary = lazy(() => import('./pages/admin/Library'));
const AdminTransport = lazy(() => import('./pages/admin/Transport'));
const AdminHostel = lazy(() => import('./pages/admin/Hostel'));
const AdminExams = lazy(() => import('./pages/admin/Exams'));

// Teacher portal
const TeacherDashboard = lazy(() => import('./pages/teacher/Dashboard'));
const TeacherClasses = lazy(() => import('./pages/teacher/MyClasses'));
const TeacherAssignments = lazy(() => import('./pages/teacher/Assignments'));
const TeacherTimetable = lazy(() => import('./pages/teacher/Timetable'));
const TeacherLeaves = lazy(() => import('./pages/teacher/Leaves'));
const TeacherProfile = lazy(() => import('./pages/teacher/Profile'));

/**
 * Role gate for portal routes. Unauthenticated visitors are sent to /login
 * (remembering where they wanted to go); signed-in users who open another
 * role's portal are redirected to their own home.
 */
function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useApp();
  const location = useLocation();

  if (!user) {
    return <Navigate to={`/login?role=${role}`} replace state={{ from: location.pathname + location.search + location.hash }} />;
  }
  if (user.role !== role) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  if (role !== 'admin' && user.passwordIsDefault && location.pathname !== `/${role}/change-password`) {
    return <Navigate to={`/${role}/change-password`} replace state={{ from: location.pathname + location.search + location.hash }} />;
  }
  return <>{children}</>;
}

/** Portal layout shell shared by all three role portals (renders its own <Outlet />). */
function PortalLayout() {
  return <AppShell />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TricolourBackdrop />
    <BrowserRouter>
      <Suspense fallback={<StartScreen />}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/student/change-password" element={<RequireRole role="student"><ChangeStarterPassword /></RequireRole>} />
        <Route path="/teacher/change-password" element={<RequireRole role="teacher"><ChangeStarterPassword /></RequireRole>} />

        {/* Student portal */}
        <Route
          path="/student"
          element={(
            <RequireRole role="student">
              <PortalLayout />
            </RequireRole>
          )}
        >
          <Route index element={<StudentDashboard />} />
          <Route path="activities" element={<StudentActivities />} />
          <Route path="courses" element={<StudentCourses />} />
          <Route path="courses/:courseId" element={<StudentCourseDetail />} />
          <Route path="assignments" element={<StudentAssignments />} />
          <Route path="assignments/:assignmentId" element={<StudentAssignmentDetail />} />
          <Route path="attendance" element={<StudentAttendance />} />
          <Route path="fees" element={<StudentFees />} />
          <Route path="exams" element={<StudentExams />} />
          <Route path="timetable" element={<StudentTimetable />} />
          <Route path="library" element={<StudentLibrary />} />
          <Route path="notices" element={<StudentNotices />} />
          <Route path="profile" element={<StudentProfile />} />
          <Route path="*" element={<NotFound inPortal />} />
        </Route>

        {/* Admin portal */}
        <Route
          path="/admin"
          element={(
            <RequireRole role="admin">
              <PortalLayout />
            </RequireRole>
          )}
        >
          <Route index element={<AdminDashboard />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="students/:id" element={<AdminStudentProfile />} />
          <Route path="teachers" element={<AdminTeachers />} />
          <Route path="teachers/:id" element={<AdminTeacherProfile />} />
          <Route path="courses" element={<AdminCourses />} />
          <Route path="finance" element={<AdminFinance />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="notices" element={<AdminNotices />} />
          <Route path="calendar" element={<AdminCalendar />} />
          <Route path="library" element={<AdminLibrary />} />
          <Route path="transport" element={<AdminTransport />} />
          <Route path="hostel" element={<AdminHostel />} />
          <Route path="exams" element={<AdminExams />} />
          <Route path="*" element={<NotFound inPortal />} />
        </Route>

        {/* Teacher portal */}
        <Route
          path="/teacher"
          element={(
            <RequireRole role="teacher">
              <PortalLayout />
            </RequireRole>
          )}
        >
          <Route index element={<TeacherDashboard />} />
          <Route path="classes" element={<TeacherClasses />} />
          <Route path="assignments" element={<TeacherAssignments />} />
          <Route path="timetable" element={<TeacherTimetable />} />
          <Route path="leaves" element={<TeacherLeaves />} />
          <Route path="profile" element={<TeacherProfile />} />
          <Route path="*" element={<NotFound inPortal />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>

      <Suspense fallback={null}><ToastViewport /></Suspense>
    </BrowserRouter>
    </MotionConfig>
  );
}
