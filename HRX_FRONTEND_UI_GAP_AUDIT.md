# HRX LMS — Frontend UI & UX Gap Audit

**Audit Date:** 2026-12-16  
**Scope:** Strictly read-only UI/UX inspection of all **11 Super Admin pages** and shared layout/theme components under `frontend/src/`. No source files, routes, APIs, authentication, or backend configurations were modified.  
**Design System Preserved:** HRX LMS branding, Midnight Navy (`#14243A`) sidebar, Cloud White (`#F2F5F8`) canvas, White (`#FFFFFF`) cards, Teal (`#159A91`) primary accent, Semantic (`Success #16A36A`, `Warning #E5A33D`, `Error #D9534F`), `Geist Variable` typography (`src/index.css`).

---

## 1. Executive Summary & Coverage Matrix

Out of the **11 Super Admin pages**, **6** have functional API-backed interfaces (**Dashboard**, **Courses**, **Categories**, **Modules & Media**, **Learners**, **Enrollments**), while **5** currently render only the generic Phase 1 `ModulePlaceholderPage` (**Orders & Payments**, **Assessments**, **Certificates**, **Reports**, **Settings**).

| # | Module / Route | Current UI Status | Summary Cards | Data Table | Search & Filters | Charts / Analytics | Status Badges | Detail Panel / Page | Empty & Skeletons | Visual Hierarchy |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Dashboard** (`/`) | Implemented Overview + Analytics | Yes (4 KPI cards) | Yes (2 recent tables) | Date range (`7d`/`30d`/`90d`) | Yes (2 SVG charts) | Yes | Session & Diagnostics cards | Empty OK; text loading (no skeletons) | **Needs cleanup** (stale "Phase 1 Shell" grid) |
| 2 | **Courses** (`/courses`) | Implemented CRUD Workspace | **Missing** | Yes (6 columns) | Search + Status tabs (**no category filter**) | **Missing** | Yes | Yes (`/courses/:id`) — **no curriculum/stats panel** | Empty OK; plain text loading (no skeletons) | Good; minor hierarchy tweaks |
| 3 | **Categories** (`/categories`) | Implemented List/Create/Edit/Delete | **Missing** | Yes (5–6 columns) | Search + Status tabs | **Missing** | Yes | **Missing** (`/categories/:id` detail view) | Empty OK; plain text loading (no skeletons) | Good |
| 4 | **Modules & Media** (`/modules-media`) | Implemented Grouped CRUD | **Missing** | Yes (grouped by course) | Search + Course select + Status tabs | **Missing** | Yes (status + media type) | Yes (`/modules-media/:id`) | Empty OK; plain text loading (no skeletons) | Strong grouped cards |
| 5 | **Learners** (`/learners`) | Implemented Directory + Profile | **Missing** | Yes (5 columns) | Search + Status tabs (**no org/course filter**) | **Missing** | Yes | Yes (`/learners/:id` + enrollment progress table) | Empty OK; plain text loading (no skeletons) | Strong |
| 6 | **Enrollments** (`/enrollments`) | Implemented List + Manual Enroll + Detail | **Missing** | Yes (6 columns) | Search + Status tabs + Course select | **Missing** | Yes + Progress bar | Yes (`/enrollments/:id`) | Empty OK + **Pulse skeletons** | **Minor inconsistency** (missing Refresh btn & alert tint mismatch) |
| 7 | **Orders & Payments** (`/orders-payments`) | **Basic Placeholder Shell Only** | Missing | Missing | Missing | Missing | Placeholder badge only | Missing | Missing | Placeholder card only |
| 8 | **Assessments** (`/assessments`) | **Basic Placeholder Shell Only** | Missing | Missing | Missing | Missing | Placeholder badge only | Missing | Missing | Placeholder card only |
| 9 | **Certificates** (`/certificates`) | **Basic Placeholder Shell Only** | Missing | Missing | Missing | Missing | Placeholder badge only | Missing | Missing | Placeholder card only |
| 10 | **Reports** (`/reports`) | **Basic Placeholder Shell Only** | Missing | Missing | Missing | Missing | Placeholder badge only | Missing | Missing | Placeholder card only |
| 11 | **Settings** (`/settings`) | **Basic Placeholder Shell Only** | Missing | Missing (section cards/forms) | Missing (section tabs) | N/A | Placeholder badge only | Missing | Missing | Placeholder card only |

---

## 2. Cross-Cutting UI & Design System Findings

1. **Shared Shell (`DashboardLayout`, `SidebarNav`, `TopNavBar`):**
   - Desktop fixed sidebar (`w-64`), mobile slide-over drawer with `Escape` key & backdrop dismissal, sticky `TopNavBar` (`h-16`) with breadcrumbs (`HRX LMS > Super Admin > {Module}`), and user identity badge are cohesive and responsive across viewports.
   - **Breadcrumbs Gap:** Deep routes (`/courses/:id`, `/courses/:id/edit`, `/learners/:id`, `/enrollments/:id`) rely on `getNavItemByPath(pathname)` in `src/config/navigation.ts`, so the breadcrumb stops at the module name (e.g., `Course Management`) rather than showing `Course Management > Course Details` or `Edit`.
2. **Missing Loading Skeleton Primitives:**
   - Only `EnrollmentsListPage` and `EnrollmentDetailsPage` render `animate-pulse` skeleton rows/cards.
   - `CoursesListPage`, `CategoriesListPage`, `ModulesListPage`, `LearnersListPage`, their detail pages, `DashboardOverviewPage` KPIs (`"Loading..."`), `AnalyticsTrendCharts`, and `RecentActivityTables` all display plain centered loading text instead of structured skeletons (`Skeleton` component in `components/ui/skeleton.tsx`).
3. **Lack of Module-Level Summary / Stat Strips on Management Pages:**
   - None of the operational workspaces (`Courses`, `Categories`, `Modules & Media`, `Learners`, `Enrollments`) display top KPI/stat cards (for example: active vs. draft/suspended/completed counts). Adding compact 3–4 card stat bars backed by API aggregates would elevate scannability without adding fake numbers.
4. **Inconsistent Card/Alert & Header Action Patterns (`Enrollments` vs. Phases 3–6):**
   - Phases 3–6 place a `Refresh` button next to the primary CTA in the page header and style unavailable/error cards using `bg-warning-muted/70 text-warning-foreground` and `bg-error-muted text-error-foreground`.
   - `EnrollmentsListPage` omits the header `Refresh` button, uses `bg-secondary/45` on table headers instead of `bg-background`, and renders `404`/`error` cards with plain card backgrounds rather than the shared tinted semantic containers.
5. **Interactive Chart Limitations (`AnalyticsTrendCharts`):**
   - Revenue & Enrollment SVG charts have clean Teal/Soft-Teal styling and native `<title>` tooltips, but lack Y-axis tick value labels, hover highlight crosshairs/cards, and responsive label truncation when `90d` returns dense points.

---

## 3. Page-by-Page UI Audit & Improvement Plan

### 1. Dashboard (`/` — `DashboardOverviewPage.tsx`)
- **Current Implementation:** Most complete page in the portal. Renders page header + `Refresh Overview`, 4 KPI cards (`Total Courses`, `Total Learners`, `Total Enrollments`, `Total Revenue`), date range filter (`7 days`, `30 days`, `90 days`), `AnalyticsTrendCharts` (`Monthly Revenue` bar SVG + `Enrollment Trends` line/area SVG), `RecentActivityTables` (`Recent Enrollments` + `Recent Transactions`), Authenticated Super Admin session card, Backend API & PostgreSQL diagnostic cards, and a 10-card `Portal Navigation Modules` directory.
- **Audit Gaps:**
  - **Visual Hierarchy (Stale Module Grid):** The `Portal Navigation Modules` card at lines 787–836 labels **all 10 modules**—including already-built modules (`Course Management`, `Categories`, `Modules & Media`, `Learners`, `Enrollments`)—with `<Badge variant="teal"><Clock3 />Shell</Badge>` and `"Open shell"`, describing them as *"scheduled beyond the Phase 1 foundation shell"*. This contradicts the portal's actual state.
  - **Loading Skeletons:** KPI cards display literal `"Loading..."` strings; chart and table panels show centered loading text (`flex min-h-[210px]`) instead of `animate-pulse` bar/line/table skeletons.
  - **Charts & Analytics:** SVG charts lack Y-axis scale ticks (`$0`, midpoint, max), interactive hover tooltips (relying only on SVG `<title>`), and label-overlap handling for dense time series (`90d`).
  - **Table Actions:** `Recent Enrollments` rows do not link to `/enrollments/:id` or `/learners/:id`.
- **Recommended Components & Layout:**
  - Update `Portal Navigation Modules` (or replace with **Quick Workspace Shortcuts + Upcoming Roadmap**) reflecting live implemented status (`Active` vs. `Planned`).
  - Add reusable `Skeleton` bars inside KPI cards, `AnalyticsTrendCharts`, and `RecentActivityTables`.
  - Add Y-axis reference labels + interactive tooltip overlay (`onMouseEnter`) to both SVG charts, and clickable links in `RecentActivityTables`.

---

### 2. Courses (`/courses`, `/courses/new`, `/courses/:courseId`, `/courses/:courseId/edit`)
- **Current Implementation:** Full listing table (`Course` with thumbnail + description snippet, `Category`, `Price`, `Status`, `Updated`, `View`/`Edit` actions), search input, status tabs (`All`, `Draft`, `Published`, `Archived`), pagination footer, `CourseForm` (JSON + multipart thumbnail upload), and `CourseDetailsPage` (8/4 grid with description, metadata bar, and thumbnail card).
- **Audit Gaps:**
  - **Summary/Stat Cards:** Missing top KPI strip (e.g., `Total Courses`, `Published`, `Draft`, `Archived` from backend summary counts).
  - **Search & Filter Toolbar:** Missing **Category filter dropdown** and **Sort selector** (e.g., newest, price, title), even though category data is already fetched by `CourseForm`.
  - **Data Table Columns & Actions:** Missing `Enrollments Count` / `Modules Count` column and `Delete` / `Archive` action confirmation dialog (unlike Categories and Modules, which have delete modals).
  - **Detail Panel (`CourseDetailsPage`):** Shows basic metadata + thumbnail only; **missing an embedded Course Curriculum / Modules summary card** (linking to `/modules-media/new?courseId=...` and existing modules) and **Course Enrollment Summary card**.
  - **Loading Skeletons:** Uses plain text `"Loading courses from backend API..."` instead of table row skeletons.
- **Recommended Components & Layout:**
  - Add `CourseStatsStrip` (4 compact KPI cards above the filter card).
  - Extend toolbar with `<Select>` Category filter + sort dropdown.
  - Add `ModulesSummaryCard` and `EnrollmentStatsCard` inside `CourseDetailsPage`, plus `CourseTableSkeleton` (`h-14 animate-pulse` rows) and optional `ArchiveCourseDialog`.

---

### 3. Categories (`/categories`, `/categories/new`, `/categories/:categoryId/edit`)
- **Current Implementation:** Listing table (`Category` + description, `Slug` code pill, conditional `Courses` count, `Status` badge, `Last Updated`, `Edit`/`Delete` actions), search input, status tabs (`All`, `Active`, `Inactive`), pagination footer, `CategoryForm` with auto-slug generation, and `DeleteCategoryDialog`.
- **Audit Gaps:**
  - **Summary/Stat Cards:** Missing top stat strip (`Total Categories`, `Active Categories`, `Inactive Categories`, `Unassigned / Linked Courses`).
  - **Detail Panel:** **No Category Details page or side drawer** exists (`/categories/:categoryId` is missing); clicking a category row or name does nothing—admins can only jump straight to Edit or Delete.
  - **Loading Skeletons:** Plain centered `"Loading categories from backend API..."` text instead of table skeleton rows.
  - **Visual Hierarchy:** `course_count` column disappears completely unless the API returns numeric `course_count`, leaving layout shift between API states.
- **Recommended Components & Layout:**
  - Add `CategoryDetailsDrawer` or `/categories/:categoryId` page showing category metadata, slug, timestamps, and an embedded table of assigned courses.
  - Add `CategoryStatsRow` and `TableSkeleton` loading placeholder.

---

### 4. Modules & Media (`/modules-media`, `/modules-media/new`, `/modules-media/:moduleId`, `/modules-media/:moduleId/edit`)
- **Current Implementation:** Course-grouped card sections displaying module `Order` (`#n` + up/down reorder buttons), `Module` title/description link, `Primary Media` (`MediaTypeBadge` + `+N more`), `Duration / Size`, `Status` (`Draft`/`Published`), and `View`/`Edit`/`Delete` actions. Includes search, course `<Select>`, status tabs, pagination bar, `ModuleForm` supporting multiple media items, `ModuleDetailsPage` with attached media table, and `DeleteModuleDialog`.
- **Audit Gaps:**
  - **Summary/Stat Cards:** Missing top stats strip (`Total Modules`, `Published`, `Draft`, `Total Media Assets` / media breakdown).
  - **Search & Filter Toolbar:** Missing **Media Type filter** (`All`, `Video`, `PDF`, `Document`, `Audio`, `SCORM`, `Link`).
  - **Detail Panel (`ModuleDetailsPage`):** Displays attached media table cleanly, but lacks an inline media preview / URL validation status indicator card or quick `Publish / Unpublish` toggle button without entering the full Edit page.
  - **Loading Skeletons:** Uses plain text `"Loading modules and media from backend API..."` rather than grouped card + row skeletons.
- **Recommended Components & Layout:**
  - Add `MediaTypeFilter` `<Select>` to the toolbar and a 4-card `ModulesSummaryBar`.
  - Replace loading text with 2 grouped card skeletons (`ModuleGroupSkeleton`).
  - Add a quick `Publish / Revert to Draft` button in `ModuleDetailsPage` header alongside `Edit Module`.

---

### 5. Learners (`/learners`, `/learners/new`, `/learners/:learnerId`)
- **Current Implementation:** Directory table (`Learner` with avatar initials + organization, `Email`, `Registration Date`, `Account Status` badge, `View`/`Activate`/`Deactivate`/`Suspend` actions with `LearnerStatusConfirmDialog`), search input, status tabs (`All`, `Active`, `Inactive`, `Suspended`), pagination, `LearnerCreatePage`, and `LearnerDetailsPage` (4-column profile strip + `Enrollment History & Course Progress` table with progress bars).
- **Audit Gaps:**
  - **Summary/Stat Cards:** Missing top stat strip (`Total Learners`, `Active`, `Inactive`, `Suspended`).
  - **Search & Filter Toolbar:** Missing `Organization` or `Enrollment Status` filter, and the table lacks a column showing **Enrolled Courses Count** (even though `learners-api.ts` already parses `enrollments_count`!).
  - **Charts & Analytics:** No learner registration / active-status summary bar or breakdown card.
  - **Detail Panel (`LearnerDetailsPage`):** Very strong profile + enrollment progress table, though missing a direct **"Enroll in Course"** shortcut button (`/enrollments/new`) and **Assessments / Certificates** history tabs for future phases.
  - **Loading Skeletons:** Both `LearnersListPage` and `LearnerDetailsPage` (including enrollment history sub-panel) show plain centered text during loading instead of structured skeletons.
- **Recommended Components & Layout:**
  - Surface `enrollments_count` as a column in `LearnersListPage`.
  - Add `LearnerStatsCards`, `LearnersTableSkeleton`, and a direct `"Enroll Learner"` action in `LearnerDetailsPage`.

---

### 6. Enrollments (`/enrollments`, `/enrollments/new`, `/enrollments/:enrollmentId`)
- **Current Implementation:** Table (`Learner` + email, `Course` + category, `Enrolled` date, `Progress` bar + `%`, `Status` badge, `Details`/`Cancel` actions), search input, status tabs (`All`, `Active`, `Completed`, `Cancelled`), course filter `<Select>`, pagination, `ManualEnrollmentForm` (with directory dropdowns + manual ID fallback on `404`), `CancelEnrollmentDialog` with optional reason, and `EnrollmentDetailsPage` (Learner Profile Summary, Course Information, Progress & Completion Details).
- **Audit Gaps:**
  - **Summary/Stat Cards:** Missing top stat strip (`Total Enrollments`, `Active`, `Completed`, `Cancelled` + average completion rate).
  - **Header & Visual Consistency vs. Phases 3–6:**
    - Missing `Refresh` button in the `EnrollmentsListPage` header (present on Courses, Categories, Modules, Learners).
    - Table `<thead>` uses `bg-secondary/45` instead of `bg-background`, and row hover uses `hover:bg-secondary/25` instead of `hover:bg-background/70`.
    - `404` and `error` cards lack the `bg-warning-muted/70 text-warning-foreground` and `bg-error-muted text-error-foreground` fills used across all other modules, and `EnrollmentsListPage` lacks the table card header bar (`CardHeader` showing count + `Live API` badge).
    - `EnrollmentDetailsPage` cards lack the subtle `h-1 w-full bg-teal` top accent bar used on `CourseDetailsPage`, `ModuleDetailsPage`, and `LearnerDetailsPage`.
  - **Empty State Actions & Filters:** Missing date-range filter (`All time`, `7d`, `30d`, `90d`) or quick `Update Progress` / `Mark Completed` action on `EnrollmentDetailsPage`.
- **Recommended Components & Layout:**
  - Add `EnrollmentStatsBar` (4 cards) above the filter bar.
  - Align header `Refresh` button, table card header, `bg-background` table header fill, `h-1 bg-teal` detail accent bar, and `bg-warning-muted`/`bg-error-muted` alert styling with Phases 3–6 for complete portal uniformity.

---

### 7. Orders & Payments (`/orders-payments` — Placeholder Shell)
- **Current Implementation:** Renders generic `ModulePlaceholderPage` (`HRX LMS · Module Shell`, `Phase 1 Shell · Scheduled` badge, single explanatory card, `Back to Dashboard` button). Meanwhile, `DashboardOverviewPage` already requests `GET /api/v1/orders/recent/` for the `Recent Transactions` widget.
- **Audit Gaps (Missing Everything Beyond Shell):**
  - **Summary/Stat Cards:** Missing `Gross Revenue`, `Completed Orders`, `Pending / Processing`, `Refunded Amount`.
  - **Data Table & Columns:** Missing `Order #`, `Learner` (name + email), `Course`, `Amount + Currency`, `Payment Method / Gateway`, `Status`, `Transaction Date`, and `Actions` (`View Invoice`, `Refund`).
  - **Search & Filter Toolbar:** Missing search (`order_number`, learner email/name), status filter (`All`, `Paid`, `Pending`, `Failed`, `Refunded`), and date range selector.
  - **Charts & Analytics:** Missing revenue-by-status / daily settlement chart card.
  - **Status Badges:** Missing `OrderStatusBadge` (`paid` -> `success`, `pending`/`processing` -> `warning`, `failed`/`refunded` -> `error`).
  - **Detail Panel:** Missing `/orders-payments/:orderId` view (invoice breakdown, learner & course links, payment gateway transaction logs, refund confirmation dialog).
  - **Empty States & Loading Skeletons:** Completely absent.
- **Recommended Components & Layout:**
  - `OrdersListPage` + `OrderDetailsPage` + `RefundOrderDialog` + `OrderStatusBadge` following the exact `Courses` / `Enrollments` Midnight Navy + Teal card/table/pagination structure.

---

### 8. Assessments (`/assessments` — Placeholder Shell)
- **Current Implementation:** Renders generic `ModulePlaceholderPage` (`Phase 1 Shell · Scheduled`).
- **Audit Gaps (Missing Everything Beyond Shell):**
  - **Summary/Stat Cards:** Missing `Total Assessments`, `Published`, `Average Pass Rate`, `Total Attempts`.
  - **Data Table & Columns:** Missing `Assessment Title`, `Course / Module`, `Questions Count`, `Passing Score (%)`, `Time Limit`, `Status` (`Draft`, `Published`, `Archived`), and `Actions` (`View`, `Edit`, `Attempts`, `Delete`).
  - **Search & Filter Toolbar:** Missing search by title, `Course` filter `<Select>`, and `Status` tabs.
  - **Charts & Analytics:** Missing pass/fail distribution or average score summary panel per assessment.
  - **Status Badges:** Missing `AssessmentStatusBadge` (`draft` -> `warning`, `published` -> `success`, `archived` -> `outline`) and `AttemptResultBadge` (`Passed` / `Failed`).
  - **Detail Panel:** Missing `/assessments/:assessmentId` (overview metadata, question bank editor/viewer, and learner attempts table) and `/assessments/new` + `/assessments/:assessmentId/edit`.
  - **Empty States & Loading Skeletons:** Completely absent.
- **Recommended Components & Layout:**
  - `AssessmentsListPage`, `AssessmentCreatePage`, `AssessmentEditPage`, `AssessmentDetailsPage` (with tabbed **Questions** and **Learner Attempts** sub-tables), `AssessmentForm`, and `AssessmentStatusBadge`.

---

### 9. Certificates (`/certificates` — Placeholder Shell)
- **Current Implementation:** Renders generic `ModulePlaceholderPage` (`Phase 1 Shell · Scheduled`).
- **Audit Gaps (Missing Everything Beyond Shell):**
  - **Summary/Stat Cards:** Missing `Total Issued`, `Active Credentials`, `Revoked`, `Templates Configured`.
  - **Data Table & Columns:** Missing `Certificate Code`, `Learner` (name + email), `Course`, `Issued Date`, `Expiry Date`, `Status` (`Issued`, `Revoked`, `Expired`), and `Actions` (`View Credential`, `Download PDF`, `Revoke`).
  - **Search & Filter Toolbar:** Missing search (`certificate_code`, learner name/email), `Course` filter `<Select>`, and `Status` tabs, plus a tab/toggle between **Issued Certificates** and **Certificate Templates**.
  - **Charts & Analytics:** Optional issuance trend indicator on summary strip.
  - **Status Badges:** Missing `CertificateStatusBadge` (`issued` -> `success`, `revoked` -> `error`, `expired` -> `warning`).
  - **Detail Panel:** Missing `/certificates/:certificateId` credential preview card (template layout preview, verification code, signatory, learner/course metadata, revocation reason/dialog) + `/certificates/templates` management.
  - **Empty States & Loading Skeletons:** Completely absent.
- **Recommended Components & Layout:**
  - `CertificatesListPage` (with **Issued Certificates** & **Templates** view switch), `CertificateDetailsPage`, `IssueCertificatePage`, `RevokeCertificateDialog`, and `CertificateStatusBadge`.

---

### 10. Reports (`/reports` — Placeholder Shell)
- **Current Implementation:** Renders generic `ModulePlaceholderPage` (`Phase 1 Shell · Scheduled`).
- **Audit Gaps (Missing Everything Beyond Shell):**
  - **Summary/Stat Cards:** Missing cross-module report KPIs (`Completion Rate`, `Active Learners`, `Total Revenue`, `Audit Events` in selected window).
  - **Report Category Tabs / Toolbar:** Missing report domain switcher (`Enrollments Report`, `Course Completions`, `Revenue & Billing`, `Learner Progress`, `Admin Audit Log`) paired with date-range controls (`7d`, `30d`, `90d`, custom `from`/`to`), `Course` filter, and `Export CSV` button.
  - **Charts & Analytics:** Missing report-specific visual breakdowns (e.g., completion funnel bar chart, category enrollment distribution chart using `--chart-1..5`).
  - **Data Table & Columns:** Missing tabular preview matching the selected report type and export columns, plus pagination.
  - **Status Badges & Empty/Loading Skeletons:** Completely absent.
- **Recommended Components & Layout:**
  - `ReportsWorkspacePage` featuring report type tabs, unified date + course filter toolbar with `Export CSV` action, 4 summary stat cards, 1–2 chart cards (`var(--chart-1..3)`), a paginated preview table, and dedicated `AuditLog` tab consuming `/api/v1/audit/logs/`.

---

### 11. Settings (`/settings` — Placeholder Shell)
- **Current Implementation:** Renders generic `ModulePlaceholderPage` (`Phase 1 Shell · Scheduled`).
- **Audit Gaps (Missing Everything Beyond Shell):**
  - **Section Navigation & Visual Hierarchy:** Missing categorized configuration tabs/sections: **General Portal (`HRX LMS` name, support email, timezone, currency)**, **Authentication & Security (JWT session summary, Super Admin account card, password update)**, **Catalog & Enrollment Rules (default page size, manual enrollment policy, auto-certificate rules)**, and **System & Environment Status** (read-only diagnostics surfaced cleanly).
  - **Forms & Validation Feedback:** Missing controlled settings forms with unsaved-changes banner, inline field errors, save confirmation toast/banner, and `404` unavailable API notice (`GET / PATCH /api/v1/settings/`).
  - **Status Badges & Loading Skeletons:** Missing configuration state badges (`Configured`, `Read-Only Env`, `API Unavailable`) and form card skeletons.
- **Recommended Components & Layout:**
  - `SettingsPage` using a responsive left vertical section nav (or horizontal tabs on mobile) + structured `Card` form sections with `Save Changes` footer, `Unsaved Changes` warning badge, and live `404` endpoint documentation banner until backend `/api/v1/settings/` is implemented.

---

## 4. Prioritized UI Improvement Roadmap

1. **Quick Wins Across Existing Pages (No New Backend Endpoints Required):**
   - Introduce a shared `<TableSkeleton />` and `<StatCardSkeleton />` primitive in `src/components/ui/` to replace plain text `"Loading..."` blocks across Dashboard KPIs, Charts, Tables, Courses, Categories, Modules, and Learners.
   - Replace the stale `Portal Navigation Modules` `"Shell"` labels on `DashboardOverviewPage` with accurate module status indicators.
   - Normalize `EnrollmentsListPage` and `EnrollmentDetailsPage` styling (`Refresh` button, `CardHeader` count bar, `bg-background` `<thead>`, `h-1 bg-teal` detail accent bar, and `bg-warning-muted` / `bg-error-muted` alerts) to match Phases 3–6.
   - Enhance `src/config/navigation.ts` / `TopNavBar` breadcrumbs to display nested page context (e.g., `Course Management > Course Details`).
2. **Existing Module Depth Upgrades:**
   - Add **Category Details** (`/categories/:categoryId`), **Course Curriculum/Stats** panel on `CourseDetailsPage`, **Category filter** on `CoursesListPage`, **Media Type filter** on `ModulesListPage`, and **Enrolled Count** column on `LearnersListPage`.
   - Add top **Summary Stat Cards** (`3–4` KPI cards) to Courses, Categories, Modules & Media, Learners, and Enrollments once summary counts are returned by the backend.
3. **Full Workspace Implementations for Modules 7–11 (Paired with Backend Phases):**
   - **Orders & Payments** (`/orders-payments` + detail/refund view) -> **Assessments** -> **Certificates** -> **Reports & Audit Log** -> **Settings**.
