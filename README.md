<div align="center">
  <img src="public/favicon.svg" alt="" width="64" height="64">
  <h1>SAHI LMS</h1>
  <p><strong>Learn Today. Build Tomorrow.</strong></p>
  <p>A learning management system demo for Indian schools and colleges.</p>
  <p><a href="https://sahi-lms.vercel.app/"><strong>Open the live demo</strong></a> · <a href="#explore-the-portals">Explore the portals</a> · <a href="#run-locally">Run locally</a></p>
</div>

[![SAHI LMS home page with a floating student dashboard preview](docs/screenshots/home.jpg)](https://sahi-lms.vercel.app/)

## Explore the portals

On the [demo sign-in page](https://sahi-lms.vercel.app/login), select **Administrator**, **Teacher** or **Student**, then choose **Open the demo account**. The demo starts with **64 fictional students, 20 faculty members and 25 courses**.

| Administrator | Teacher | Student |
| --- | --- | --- |
| [![Administrator dashboard showing attendance and fee totals](docs/screenshots/administrator.jpg)](docs/screenshots/administrator.jpg) | [![Teacher assignment queue with filters and grading actions](docs/screenshots/teacher-grading.jpg)](docs/screenshots/teacher-grading.jpg) | [![Student course player with lesson modules and progress](docs/screenshots/student-course.jpg)](docs/screenshots/student-course.jpg) |
| Review attendance and fee collection. Manage students, faculty, exams, notices, library, transport and hostel allocations. | Review submissions, record marks and feedback, check teaching schedules and request leave. | Work through lesson modules, track progress, submit assignments and check attendance, results and fee balances. |

**Try a workflow.** Sign in as **Teacher**, open **Assignments**, and grade a sample submission with marks and feedback. In the **Student** portal, open **Enrolled Courses** and mark a lesson complete. Both workflows use fictional records.

The interface includes responsive layouts, light and dark themes, and English and Hindi navigation. The demo uses rupee formatting, day-first dates and an April-to-March academic year.

## Built with

| Layer | Tools |
| --- | --- |
| Frontend | React, TypeScript, React Router |
| Design and interaction | Tailwind CSS, Framer Motion, Lucide React |
| Dashboards | Recharts |
| Local development and builds | Vite, npm |
| Demo persistence and hosting | Supabase Postgres, Supabase Auth, Vercel |

Development was supported by OpenCode with DeepSeek V4 Flash and OpenAI Codex.

## Run locally

Use **Node.js 22 or later** and **npm**.

```bash
git clone https://github.com/rajesharumalla/SAHI-LMS.git
cd SAHI-LMS
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). With the default configuration, the app seeds fictional records and saves changes in browser storage. You can start the local demo immediately after installing the dependencies.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check TypeScript |
| `npm run build` | Build for production into `dist/` |
| `npm run preview` | Preview the production build locally |

## Deploy with Supabase and Vercel

1. Apply the [demo workspace migration](supabase/migrations/20261223000000_create_demo_workspaces.sql) to your Supabase project and enable anonymous sign-ins in Supabase Auth.
2. Import the GitHub repository into Vercel. Use the **Vite** preset, `npm run build` as the build command and `dist` as the output directory.
3. Set these variables in Vercel for **Production** and deploy. For a local connection to the hosted database, copy [the environment template](.env.example) to `.env.local` and fill in the same values.

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-key
VITE_USE_MOCK_API=false
```

`VITE_USE_MOCK_API` is optional. Set it to `true` for browser-local storage. Use the Supabase **publishable key** or legacy **anon key** for the frontend. Keep privileged keys on the server. The [Vercel configuration](vercel.json) routes direct links such as `/login` back to the React app.

In the live demo, Supabase Auth assigns the browser an anonymous session. PostgreSQL saves changes in a demo workspace owned by that session, and row-level security restricts access to the owner. Changes carry across reloads in the same browser. Portal accounts, payments and file uploads are simulated for the fictional dataset.

## Connect an existing school backend

The UI calls typed functions in [src/services](src/services). Use those functions to connect the screens to a school's existing API while keeping its database and account system in place.

1. **Confirm the API contract.** Gather endpoint documentation, authentication requirements, a test environment and test accounts for each role.
2. **Map the data to the UI.** Start with student records, attendance, fee balances, assignment grades and course modules. Match the API responses to the [frontend types](src/types/index.ts).
3. **Verify each role.** Test reads, updates, loading states and errors with sample records. Enforce access permissions in the school backend.

| Repository path | What it contains |
| --- | --- |
| [src/pages](src/pages) | Home, sign-in and the three role portals |
| [src/components](src/components) | Shared layout, navigation and UI components |
| [src/services](src/services) | Data access, demo workflows and Supabase persistence |
| [supabase/migrations](supabase/migrations) | Database schema and access policy for demo workspaces |
