# SAHI LMS — Learning Management System

> **Learn Today, Build Tomorrow.** A complete, frontend-only Learning Management System built for Indian schools and colleges, with dedicated **Admin**, **Teacher** and **Student** portals.

SAHI LMS is a fully interactive demo: every screen, form, chart, table and workflow works end-to-end, backed by a realistic in-browser mock database. No backend or API keys are needed to run it — when you are ready for production, every data call goes through a small `Promise`-based service layer that is designed to be swapped for Supabase.

---

## ✨ Highlights

- **Three role portals** — Administrator console, Teacher workspace and a rich Student portal, each with its own navigation, dashboard and role-guarded routes.
- **64 demo students, 20 faculty, 25 courses** seeded deterministically around today's date, so timetables, dues, attendance and deadlines always look current.
- **Indian education conventions out of the box** — ₹ (INR) formatting with lakh/crore grouping, DD/MM/YYYY dates, April–March academic year (`2026-27`), CBSE-style class/section names, UPI / card / net-banking / cash fee payments and Indian names, cities and phone numbers.
- **Real workflows, not static mockups** — grade submissions, submit assignments, pay fee invoices and download receipts, mark lessons complete, issue and return library books, allocate hostel rooms and bus routes, publish exam results, publish/pin notices, approve or reject teacher leave, and more.
- **Polished UX** — deep indigo + saffron palette, navy sidebar, light and dark mode, English/हिन्दी language toggle, responsive collapsible sidebar, skeleton loaders, toasts, empty/error states, validated forms, confirmation dialogs, Framer Motion transitions and Recharts visualisations.
- **Accessible** — keyboard-friendly navigation, skip link, ARIA labelling on tabs/dialogs/icon buttons, visible focus rings and contrast-checked colours.
- **No binary assets** — the logo, favicon, landing illustrations and course artwork are all inline SVG/CSS.

---

## 🧱 Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | React 18 + TypeScript 5.6 (strict mode) |
| Build tool | Vite 6 |
| Styling | Tailwind CSS 3.4 (custom `brand` indigo, `saffron`, `navy` palettes) |
| Routing | React Router 6 (nested layouts + role guard) |
| Animation | Framer Motion 11 |
| Charts | Recharts 2 |
| Icons | Lucide React |
| Data | Promise-based mock services in `src/services` + `localStorage` persistence |
| Backend (placeholder) | `src/services/supabaseClient.ts` — ready for `@supabase/supabase-js` |

---

## 🚀 Getting Started

**Prerequisites:** Node.js 18 or newer and npm.

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server (http://localhost:5173)
npm run dev

# 3. Production build
npm run build

# 4. Preview the production build (http://localhost:4173)
npm run preview

# 5. Type-check only
npm run typecheck
```

No environment variables are required for the demo. Copy `.env.example` to `.env.local` only when you start wiring a real Supabase project.

### Demo sign-in

Select Administrator, Teacher or Student and choose **Use demo account**. Students added in the administrator portal must change their starter password before opening their portal. Authentication and password changes run locally, and the mock database stores salted password hashes. Use localhost to run the demo.

The remember option chooses device storage or tab storage for the session. The mock database, theme and language use local storage.

---

## 🔐 Environment Variables (optional)

See `.env.example`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_USE_MOCK_API=true
```

These values are read in `src/services/supabaseClient.ts`. The app never crashes without them — `supabase` is a typed placeholder until you uncomment the real client.

---

## 📁 Folder Structure

```
SAHI LMS LMS Project/
├── index.html                  # HTML shell, Google Fonts, meta
├── public/
│   └── favicon.svg             # Inline SVG mark
├── src/
│   ├── main.tsx                # createRoot + AppProvider + App
│   ├── App.tsx                 # Routes for public pages + 3 role portals (RequireRole guard)
│   ├── index.css               # Tailwind layers + shared component classes
│   ├── types/
│   │   └── index.ts            # All domain types + MockDatabase shape
│   ├── lib/
│   │   ├── utils.ts            # formatINR, formatDate (DD/MM/YYYY), academic year, CSV/PDF helpers, cn()
│   │   ├── i18n.ts             # English / Hindi dictionary + translate()
│   │   ├── navigation.ts       # Sidebar items per role, homeForRole()
│   │   ├── courseVisuals.ts    # Course icon lookup
│   │   ├── activityMeta.ts     # Activity type → icon / tile / label
│   │   ├── noticeMeta.ts       # Notice categories, event types, audience labels
│   │   └── assignmentMeta.ts   # Assignment status meta, kanban columns, grade letters
│   ├── context/
│   │   └── AppContext.tsx      # auth session, theme, language, toasts
│   ├── hooks/
│   │   ├── useApi.ts           # loading / error / data / refetch for async services
│   │   ├── useCountdown.ts     # due-date countdowns
│   │   └── useDocumentTitle.ts # sets "<Page> · SAHI LMS"
│   ├── components/
│   │   ├── layout/
│   │   │   ├── AppShell.tsx    # Sidebar + Topbar + animated <Outlet/> + footer
│   │   │   ├── Sidebar.tsx     # Dark navy, collapsible desktop rail, mobile drawer
│   │   │   └── Topbar.tsx      # Global search, notifications, theme, language, account menu
│   │   └── ui/                 # Reusable kit (see below)
│   ├── pages/
│   │   ├── Landing.tsx         # Marketing landing page
│   │   ├── Login.tsx           # Split-screen login with role selector + demo autofill
│   │   ├── NotFound.tsx        # 404 page
│   │   ├── admin/              # 14 admin pages
│   │   ├── teacher/            # 6 teacher pages
│   │   └── student/            # 13 student pages
│   └── services/
│       ├── api.ts              # simulate(), delay(), uid(), assert(), ServiceError, clone()
│       ├── mockDb.ts           # Table mapping, migration, CRUD and localStorage
│       ├── mockSeed.ts         # Synthetic school and college seed records
│       ├── supabaseClient.ts   # Placeholder client + config
│       ├── index.ts            # Barrel export (namespace per service)
│       └── *Service.ts         # 14 domain services (auth, students, teachers, …)
├── tailwind.config.js          # Palettes, shadows, fonts, animations
├── vite.config.ts              # React plugin, dev port 5173
├── tsconfig*.json
└── package.json
```

### Event handling note

Imports use **relative paths** (`../../services/...`). The `@/*` alias exists in `tsconfig.app.json` for editor IntelliSense only — the Vite config does not resolve it, so keep using relative imports in new files.

---

## 🧭 Pages & Routes

### Public

| Route | Page |
| --- | --- |
| `/` | Landing page — hero, portals, features, stats, testimonials, CTA |
| `/login` | Split-screen login (`?role=admin\|teacher\|student` preselects a portal) |
| `*` | 404 — "This page has bunked the class!" |

`RequireRole` redirects unauthenticated visitors to `/login` and sends signed-in users who open another role's portal back to their own home.

### Student portal (`/student/*`)

| Route | What it does |
| --- | --- |
| `/student` | Dashboard — greeting, next class, attendance ring, pending assignments, fee status, weekly study chart, notices |
| `/student/activities` | Chronological activity timeline with type filters and CSV export |
| `/student/courses` | Enrolled courses with progress rings, search and filter |
| `/student/courses/:courseId` | Course player — modules, lessons (video/PDF/quiz), mark complete, discussions, course files |
| `/student/assignments` | Table + Kanban views, status/course filters, countdowns |
| `/student/assignments/:assignmentId` | Brief, submission upload (simulated), grade + feedback view |
| `/student/attendance` | Monthly calendar with present/absent/holiday legend and subject-wise summary |
| `/student/fees` | Invoice list, pay modal (UPI / card / net banking / cash, partial payments), receipt PDFs |
| `/student/exams` | Datesheet, results with marks, grades, CGPA trend and subject performance |
| `/student/timetable` | Weekly timetable with today highlighted and exam/period details |
| `/student/library` | Catalogue, search, borrow/return state, due dates and fines, my loans |
| `/student/notices` | Notice board with category filters, read/unread tracking, pinned items |
| `/student/profile` | Profile hero, personal/guardian/academic info, theme, language, notification toggles, password (demo), reset data |

### Admin portal (`/admin/*`)

| Route | What it does |
| --- | --- |
| `/admin` | Dashboard — totals, fee collection chart, attendance chart, activity feed, notices, quick actions |
| `/admin/students` | Searchable/filterable/sortable/paginated student register, add/edit modal, delete confirmation, `?new=1` deep link |
| `/admin/students/:id` | Student profile tabs — personal, academic, fees, attendance, documents |
| `/admin/teachers` | Faculty register with search, department/status filters, add/edit/delete, `?new=1` deep link |
| `/admin/teachers/:id` | Teacher profile — details, timetable, assigned courses, leave approvals |
| `/admin/courses` | Course catalogue, create/edit with modules & lessons, assign teacher, schedule slots, delete |
| `/admin/finance` | Tabs: overview, invoices (record payment), payments, dues, fee structures, expenses; mock PDF receipts |
| `/admin/reports` | Overview / academic / attendance / finance / faculty reports with charts, CSV and mock PDF exports |
| `/admin/notices` | Publish notices, filter by category/audience/search, pin/unpin, delete |
| `/admin/calendar` | Month grid, add/delete events (exam, holiday, event, sports, cultural, meeting…), upcoming list, day panel |
| `/admin/library` | Book catalogue cards, add book, issue book, returns ledger |
| `/admin/transport` | Bus routes, add route with dynamic stops, maintenance toggle, assign students, allocations table |
| `/admin/hostel` | Blocks and rooms with bed occupancy, allocate/vacate rooms with gender compatibility |
| `/admin/exams` | Exam schedule, publish/unpublish results, performance analytics charts and subject breakdown |

### Teacher portal (`/teacher/*`)

| Route | What it does |
| --- | --- |
| `/teacher` | Dashboard — hero with next class, KPI cards, today's schedule, grading queue, weekly pulse chart, my courses, notices, activity |
| `/teacher/classes` | Assigned courses with stats, weekly slots, syllabus viewer |
| `/teacher/assignments` | Grading workspace — status chips, search, course filter, grade modal (marks + feedback, quick-fill, validation), review graded |
| `/teacher/timetable` | Weekly teaching grid grouped by day with today's status, CSVs export |
| `/teacher/leaves` | Apply for leave (casual/sick/earned/comp-off), indicative balances, filterable history |
| `/teacher/profile` | Teacher profile, professional summary, assigned courses, weekly load, leave history, preferences, security & demo reset |

### Reusable UI kit (`src/components/ui/`)

`Button` · `Card` / `CardHeader` · `Badge` · `Avatar` · `Logo` / `TricolourBar` · `Input` / `Select` / `Textarea` / `Field` · `Modal` · `ConfirmDialog` · `Tabs` · `Table` · `Pagination` · `StatCard` · `ProgressRing` / `ProgressBar` · `AnimatedCounter` · `Countdown` · `PageHeader` · `EmptyState` / `ErrorState` · `Skeleton` / `PageSkeleton` / `TableSkeleton` · `ToastViewport` · `ChartTooltip`

---

## 🗄️ Mock Data Layer

- **`src/services/mockSeed.ts`** builds deterministic school and college sample data. **`src/services/mockDb.ts`** stores it in `localStorage` under **`sahilms_mock_db_v1`**. First load seeds it; afterwards every mutation (`persistDb()`) is saved there.
- **`simulate(handler, ms = 320)`** in `src/services/api.ts` wraps synchronous mock operations in a `Promise` with a small artificial latency so loading skeletons and spinners behave like a real network.
- Services return **deep clones** so UI code cannot accidentally mutate the store.
- **Resetting data:** every Profile page has *Profile & Settings → Security & demo → Reset demo data*. It calls `resetDb()` and restores the original seed. You can also clear the `sahilms_mock_db_v1` key from DevTools → Application → Local Storage.
- Seeded records use stable ids: student `s1` (Aarav Sharma), teacher `t1` (Dr. Rohan Mehta), admin `admin-1`, courses `c1`–`c25`, assignments `a1`–`a9`.

### Mock tables → future Supabase tables

`MockDatabase` (in `src/types/index.ts`) maps one-to-one to proposed Postgres tables:

| `MockDatabase` key | Suggested table | Notes |
| --- | --- | --- |
| `students` | `students` | plus `profiles` (auth user ↔ role) |
| `teachers` | `teachers` | |
| `courses` | `courses` | `modules` as `jsonb` or a `course_modules` + `lessons` pair |
| `timetable` | `timetable_slots` | |
| `enrollments` | `enrollments` | `completed_lesson_ids text[]` |
| `assignments` | `assignments` | `submission` and `grade` as `jsonb` or separate tables |
| `feeInvoices`, `payments`, `feeStructures`, `expenses` | `fee_invoices`, `payments`, `fee_structures`, `expenses` | |
| `attendance` | `attendance_records` | unique `(student_id, date)` |
| `exams`, `examResults` | `exams`, `exam_results` | |
| `notices`, `events` | `notices`, `events` | |
| `books`, `borrows` | `books`, `borrow_records` | |
| `busRoutes`, `transportAllocations` | `bus_routes`, `transport_allocations` | |
| `hostelBlocks`, `hostelAllocations` | `hostel_blocks`, `hostel_allocations` | rooms can stay `jsonb` |
| `leaveRequests` | `leave_requests` | |
| `activities` | `activities` | |
| `discussions` | `discussion_posts` | replies as `jsonb` or `discussion_replies` |
| `readNotices` | `notice_reads` | `(user_id, notice_id)` |

---

## 🔄 Replacing Mock Services with Supabase

Every page imports only from `src/services/*` and every function returns a `Promise`. To go live:

1. `npm install @supabase/supabase-js`
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local`.
3. Uncomment the client initialisation in `src/services/supabaseClient.ts`.
4. Replace the body of each function below with the equivalent Supabase query — the TypeScript signatures and return shapes are the contract the UI already relies on, so **no component changes should be needed**.

| Service file | Functions to replace | Reads / writes |
| --- | --- | --- |
| `authService.ts` | `login`, `requestPasswordReset` | `supabase.auth.signInWithPassword`; load role + `linkedId` from `profiles` |
| `studentService.ts` | `listStudents`, `getStudentById`, `getStudentProfile`, `createStudent`, `updateStudent`, `deleteStudent`, `getClassSections` | `students`, `enrollments`, `assignments`, `fee_invoices`, `attendance_records`, `activities` |
| `teacherService.ts` | `listTeachers`, `getTeacherById`, `getDepartments`, `createTeacher`, `updateTeacher`, `deleteTeacher`, `listLeaveRequests`, `applyLeave`, `reviewLeaveRequest`, `getTeacherProfile`, `getTeacherTimetable` | `teachers`, `leave_requests`, `courses`, `timetable_slots` |
| `courseService.ts` | `listCourses`, `getCourseById`, `createCourse`, `updateCourse`, `deleteCourse`, `addScheduleSlot`, `deleteScheduleSlot`, `getStudentCourses`, `getStudentCourseDetail`, `markLessonComplete`, `getStudentTimetable` | `courses`, `timetable_slots`, `enrollments` (RPC `mark_lesson_complete` recommended) |
| `assignmentService.ts` | `listAssignments`, `getAssignmentById`, `getAssignmentStats`, `submitAssignment`, `gradeAssignment` | `assignments` (+ storage bucket for uploads) |
| `feeService.ts` | `listInvoices`, `listPayments`, `getPaymentById`, `listFeeStructures`, `listExpenses`, `createExpense`, `getFinanceSummary`, `getStudentFees`, `payInvoice` | `fee_invoices`, `payments`, `fee_structures`, `expenses` (use an RPC/transaction for `payInvoice`) |
| `attendanceService.ts` | `getStudentAttendance` | `attendance_records` |
| `examService.ts` | `listExams`, `createExam`, `toggleExamResults`, `getStudentResults`, `getExamPerformance` | `exams`, `exam_results` |
| `noticeService.ts` | `listNotices`, `createNotice`, `toggleNoticePin`, `deleteNotice`, `getReadNoticeIds`, `markNoticeRead`, `markAllNoticesRead`, `listEvents`, `createEvent`, `deleteEvent`, `listActivities` | `notices`, `events`, `activities`, `notice_reads` |
| `libraryService.ts` | `listBooks`, `listCategories`, `listBorrows`, `issueBook`, `returnBook`, `addBook`, `deleteBook` | `books`, `borrow_records` (RPC for issue/return to keep copies in sync) |
| `transportService.ts` | `listRoutes`, `createRoute`, `updateRouteStatus`, `deleteRoute`, `listTransportAllocations`, `assignStudentToRoute`, `unassignTransportAllocation` | `bus_routes`, `transport_allocations` |
| `hostelService.ts` | `listHostelBlocks`, `listHostelAllocations`, `allocateRoom`, `vacateAllocation` | `hostel_blocks`, `hostel_allocations` |
| `dashboardService.ts` | `getAdminDashboard`, `getTeacherDashboard`, `getStudentWeeklyActivity` | Aggregate queries or Postgres views/RPCs |
| `discussionService.ts` | `listDiscussions`, `addDiscussion`, `addReply`, `toggleLike` | `discussion_posts` |
| `api.ts` | `simulate` (latency wrapper) | Remove or bypass once real calls are used |
| `mockDb.ts` | `getDb`, `persistDb`, `resetDb`, `createSeedDatabase` | Delete after migration (also remove the "Reset demo data" cards) |

**Suggested hardening when moving to Supabase:** enable Row Level Security on every table (students read own rows, teachers read their courses/students, admins full access), move fee payments and library issue/return into transactional RPCs, store real uploads in Supabase Storage buckets (`assignments`, `lesson-files`, `documents`) and replace the placeholder PDF generator (`downloadMockPdf`) with signed URLs.

---

## 🎨 Design System

- **Palette:** deep indigo `brand` (`#4338ca` family), saffron `saffron` accents, deep navy `navy` sidebar (`#070b18`–`#1e1b4b` range), emerald for success, amber for pending, rose for danger, plus a subtle tricolour bar in logo/footer accents.
- **Typography:** Plus Jakarta Sans (Google Fonts) with tabular numerals for marks and amounts.
- **Dark mode:** class-based (`dark` on `<html>`), persisted under `sahilms_theme`; follows the OS preference on first visit.
- **Language:** English and Hindi for navigation, topbar, landing and common labels, persisted under `sahilms_lang`.
- **Conventions:** `card` / `card-hover` helpers, `input-base`, `focus-ring`, `icon-tile`, `PageHeader` on every page, `PageSkeleton` during first load, `ErrorState` with retry, `EmptyState` with a next action, `toast()` on every mutation.
- **Exports:** CSV via `downloadTextFile()`; receipts and report summaries via `downloadMockPdf()` (opens a print-ready window).

---

## ⚠️ Known Demo Limitations

- Data lives in **this browser's `localStorage` only** and is not shared between devices or users.
- Authentication, file uploads, PDF generation and payments are **simulated** — no real money moves and no files leave the browser.
- Passwords are not really changed on the Profile pages; forms validate and show a demo toast.
- Changing your browser/device storage clears your demo changes back to the seed.

---

Built with ❤️ for Indian schools and colleges — **SAHI LMS · Learn · Build · Grow**.
