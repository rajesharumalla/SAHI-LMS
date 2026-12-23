# SAHILMS frontend audit

Phase 1 covers defects in the existing mock frontend. The baseline review included the route tree, shared components, mock services, a production build, and 36 routes in Chromium at 360 px. The table records observed defects in existing behavior. Full WCAG conformance remains part of Phase 5.

| Page | Baseline findings |
| --- | --- |
| Landing | The “Why SAHILMS” grid widened the page to 366 px. The decorative dashboard preview inherited reduced contrast, and the page lacked a main landmark. The animated preview used two competing transforms for centering and floating. |
| Sign-in and reset | “Remember me” had no effect. A protected deep link returned to the role homepage after sign-in. The reset confirmation implied that an email had been sent in the local demo. Ancillary text had low contrast. |
| Page not found | The standalone page lacked a main landmark. “Go back” could do nothing on direct entry or leave the app. |
| Shared portal | Mobile navigation lacked focus containment, Escape handling and scroll lock. The search input had almost no room for text at 360 px. Search used incompatible ARIA attributes, reopened after dismissal when a request finished, and could navigate to stale results. Student search returned courses outside the student's enrolments. The notice indicator was driven by the assignment count. The account menu routed the admin profile action to the dashboard. |
| Shared kit | Global CSS removed the default focus outline. Dialogs focused their close button before form fields and competing dialogs could handle the same Escape. Validation messages lacked a programmatic relationship to their fields. Multiple tables rendered blank action headers, and rows handled keyboard events from nested controls. Some chart slices lacked accessible names. |
| Student dashboard, activity and courses | The dashboard reached 561 px at a 360 px viewport. Secondary labels had low contrast. Course cards skipped a heading level. The course player also had low-contrast metadata. |
| Student assignments and submission | Low-contrast due-date and grade details. Four full-width summary cards pushed the board far down on mobile. The upload surface nested a button inside a button-like element and exposed an unlabeled input. Rounded file sizes could reject small valid uploads. Deadline status in the board was only refreshed after another fetch. |
| Student attendance and timetable | The attendance calendar rendered buttons as grid cells without row roles. The eligibility guidance counted past absences as future allowance. Timetable scroll areas lacked keyboard focus. The timetable service used a hard-coded class as a fallback. |
| Student fees, exams, library and notices | Low-contrast invoice, result, catalogue and notice labels. The fee action column had an empty header, and the payment display rounded away fractional rupees. Library cards stretched to 363 px and skipped a heading level in the catalogue. |
| Student and teacher profiles | Definition terms and descriptions were nested inside decorative layout containers. Both portals contained low-contrast labels, and the teacher profile overflowed at 360 px. |
| Teacher dashboard, classes, grading, timetable and leave | Low-contrast metadata, a skipped heading level in the class catalogue and an empty grading action header. Leave content stretched the page to 413 px. A teacher notification routed to the homepage with a toast instead of showing the notice body. |
| Admin dashboard, student register and profile | Low-contrast stats and profile labels, an empty action header and malformed definition groups. Student service accepted invalid and future birth dates despite UI validation. |
| Admin faculty register and profile | Empty action header, low-contrast details and malformed definition groups. Faculty profile content widened a 360 px page to 405 px. |
| Admin courses and timetable editing | Course cards skipped a heading level. The create and edit paths could bypass conflict checks used by the standalone schedule editor. Deleting a course left exams behind. |
| Admin finance, exams and reports | Low-contrast metrics, an empty exam action header and list items without a list in the reports view. The shared PDF exporter omitted lines beyond the first 42 and dropped the rupee symbol. |
| Admin notices, calendar, library, transport and hostel | Low-contrast labels across all five pages. Library cards skipped a heading level. Bus-route cards widened a 360 px page to 442 px. |
| Production bundle | All routes were eagerly bundled into one JavaScript chunk of 1,780 kB minified and 455 kB gzip. |

## Gaps for later phases

The existing route tree has no admissions board, parent portal, standalone online test, scholarship workspace or admin settings screen. Enrolment management, syllabus drag ordering, student assignment drag and drop between statuses, Hindi coverage, chart interactions and custom empty illustrations need additional work.

## Repairs and verification

- Protected links now return to the requested route after matching-role sign-in. The remember option switches between device and tab storage, and password reset acknowledges the simulated request.
- Search uses accessible controls, includes only courses the student can open, and filters the admin or teacher list when an item opens there. Notifications open the notice body. Mobile and desktop navigation, shared forms, tables, and dialogs have keyboard and layout repairs.
- Assignment uploads retain byte-level size accuracy, check ownership in the mock service, and refresh board status at the deadline. Course edits reject timetable conflicts before writing changes. Student birth dates are validated in both the form and service.
- Fee payment uses two-decimal arithmetic for invoice balances. Mock PDFs paginate and use the currency code INR with the built-in Helvetica font.
- The production build lazy-loads portal pages. The JavaScript entry and its preloaded React runtime total about 544 kB minified and 169 kB gzipped, compared with the baseline's 1,780 kB minified and 455 kB gzipped.
- The production build passed a 36-route Chromium sweep at 360 px in light mode and 1440 px in dark mode. The sweep checked horizontal overflow, console errors and automated axe rules on rendered default states.
- Browser workflow checks exercised role guards, password reset, persistent and tab-only sessions, logout, keyboard operation of the mobile drawer, desktop sidebar collapse, search, notices, mobile assignment views, small-file submission, teacher grading, scheduling conflicts, partial payment and receipt downloads. A 90-entry PDF fixture exported all entries across three pages.
