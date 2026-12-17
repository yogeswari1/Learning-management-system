# HRX Enterprise LMS — Phased Implementation Roadmap

- **Date:** 2026-12-16
- **Workspace:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin`
- **Portal Constraint:** Strictly **2 Portals** (`Super Admin Portal` + `Learner Portal`)
- **Status:** **Phase 2 Visual Comparison Complete — Awaiting User Design Approval & Learner Auth Choice Before Phase 3**

---

## Phase Overview (Matches Section 10 Strategy)

| Phase | Scope | Status / Gate |
|---|---|---|
| **Phase 1** | Repository Discovery & Complete Gap Analysis | **Completed** (`HRX_LMS_COMPLETE_FEATURE_GAP_REPORT.md` + `HRX_LMS_IMPLEMENTATION_ROADMAP.md`) — *No source files modified* |
| **Phase 2** | Vertex Learn & HRX Design Comparison | **Completed** (`HRX_VERTEX_LEARN_DESIGN_COMPARISON.md` updated from read-only inspection of `LMS PROTOTYPE\frontend`) — *Awaiting explicit user approval* |
| **Phase 3** | Approved Visual Design System & UI Component Consolidation | *Starts after Phase 2 approval* |
| **Phase 4** | Super Admin Missing Backend APIs & Full Frontend Integration | Backend Wave 1–3 + Assignments UI + `*-api.ts` clients replacing sample fallbacks cleanly |
| **Phase 5** | Learner Portal Pages, Auth Role Separation, Discovery & Player Workflows | Dual-portal auth, Learner Dashboard, Catalog, My Learning, Course Player, Progress, Attendance, Notifications, Profile, History |
| **Phase 6** | Assessments, Assignments, Payments & Certificates End-to-End | Quiz/Question engine, Assignment submit/grade flow, Gateway checkout -> Enrollment, PDF/verified Certificate generation |
| **Phase 7** | Audit Logging, Security Hardening & Compliance Reporting | `apps.audit` event hooks + Audit Logs page, live Reports + streaming CSV exports, Platform Settings persistence |
| **Phase 8** | Full Integration, Migration Verification & End-to-End Testing | Django `TestCase`/`APITestCase`, Vitest suites, lint, `tsc -b && vite build`, live PostgreSQL + multi-viewport browser E2E verification |

---

## Detailed Deliverables by Phase

### Phase 1: Repository Discovery & Gap Analysis *(Current — Read-Only)*
- Audit `enterprise-lms-admin` backend and frontend completely.
- Locate and inspect Vertex Learn reference folder (pending path from user).
- Deliver gap report, design comparison, and roadmap; pause for approval.

### Phase 2: Vertex Learn & HRX Design Comparison *(Needs Vertex Learn Path)*
- Read-only inspection of Vertex Learn's sidebar, topbar, dashboard layout, typography, colors, cards, tables, buttons, forms, spacing, and mobile/tablet layouts.
- Populate side-by-side mapping in `HRX_VERTEX_LEARN_DESIGN_COMPARISON.md`.
- Define final approved token set (`src/index.css`) and portal shell specs for both Super Admin and Learner portals.

### Phase 3: Approved Visual Design Improvements *(Frontend Foundation)*
- **Design System & Shell (`frontend/src/`):**
  - Apply approved Vertex Learn-inspired design tokens while keeping HRX LMS branding.
  - Upgrade `DashboardLayout` (`max-w-7xl`), collapsible/grouped `SidebarNav`, and route-aware breadcrumbs in `TopNavBar`.
  - Introduce reusable `PageHeader`, `FilterToolbar`, `DataTableShell`, `PaginationFooter`, `SlideOverDrawer`, `ConfirmModal`, `ProgressBar`, and `Switch`.
  - Unify `EnrollmentsListPage` and Dashboard KPIs/charts with the shared kit; remove redundant identity/sample badge clutter and unused `ModulePlaceholderPage.tsx`.
- **Verification:** `npm run lint`, `npm test`, `npm run build`, and responsive browser check (desktop/tablet/mobile).

### Phase 4: Super Admin Missing Backend APIs & Frontend Integration
- **Backend Core (`apps.core`, `config/settings/base.py`):**
  - Add `StandardPageNumberPagination` (`page_size=10`, `page_size_query_param="page_size"`, `max_page_size=100`).
  - Configure `MEDIA_URL`, `MEDIA_ROOT`, upload file validators, and JSON-numeric decimal formatting where Dashboard contracts require `number`.
- **Backend Domain Apps (preserving existing `/api/v1/auth/*` and `/api/v1/health/`):**
  - `categories` (`Category`, `GET/POST/PATCH/DELETE /api/v1/categories/` with `course_count` & `ProtectedError` guard)
  - `courses` (`Course`, `GET/POST/PATCH/DELETE /api/v1/courses/` supporting JSON + `FormData` thumbnail upload)
  - `modules` (`CourseModule`, `ModuleMediaItem`, `GET/POST/PATCH/DELETE /api/v1/modules/` with safe partial `order_index` updates)
  - `learners` (`Learner` linked cleanly to role-isolated `accounts.User` or directory + learner portal user record, `GET/POST/PATCH /api/v1/learners/`, `/:id/enrollments/`)
  - `enrollments` (`Enrollment`, `/api/v1/enrollments/`, `/enrollments/recent/`, conditional unique constraint)
  - `dashboard` (`/api/v1/dashboard/overview/`, `/api/v1/dashboard/trends/?range=7d|30d|90d`)
- **Frontend:** Add Delete Course, Edit Learner, and verify live PostgreSQL CRUD replaces HTTP 404 sample fallbacks cleanly across Modules 1–6.

### Phase 5: Learner Portal — Pages, APIs & Learning Workflows
- **Authentication & Portal Isolation:**
  - Extend `accounts` with clean `learner` role support (`POST /api/v1/learner/auth/register/` if enabled + `POST /api/v1/learner/auth/login/` or unified `/auth/login/` returning `role: "super_admin" | "learner"` while enforcing `IsSuperAdmin` on all admin endpoints and `IsLearner` on all `/api/v1/learner/*` endpoints).
  - Add frontend `RoleProtectedRoute` (`super_admin` -> `/`, `learner` -> `/learn`) and clean `LearnerLayout` matching the approved Vertex Learn design system.
- **Learner Backend & UI Pages:**
  - `LearnerDashboardPage` (`/learn`) & `GET /api/v1/learner/dashboard/`
  - `CourseCatalogPage` (`/learn/catalog`) & `LearnerCourseDetailPage` (`/learn/catalog/:courseId`) — published courses discovery, search, category filter, free enrollment / paid checkout trigger.
  - `MyLearningPage` (`/learn/my-courses`) & `CoursePlayerPage` (`/learn/courses/:courseId/player`) — curriculum modules, secure media playback (video/PDF/audio/link), `LessonProgress` completion tracking recalculating `Enrollment.progress_percent`.
  - `LearningActivityPage` (`/learn/activity`) — learning session/attendance logs.
  - `NotificationsPage` (`/learn/notifications`) + TopBar bell (`Notification` model).
  - `LearnerProfilePage` (`/learn/profile`) & `LearningHistoryPage` (`/learn/history`).

### Phase 6: Assessments, Assignments, Payments & Certificates (End-to-End)
- **Assessments & Question Bank (`apps.assessments`):**
  - Models: `Assessment`, `AssessmentQuestion`, `AssessmentAttempt`.
  - Super Admin CRUD + Question Bank builder (`AssessmentsPage` -> real API + creation/question management forms).
  - Learner quiz runner (`POST /api/v1/learner/assessments/:id/submit/`) with server-side grading, attempt limits, pass/fail evaluation, and score history.
- **Assignments & Evaluation (`apps.assignments`):**
  - Models: `Assignment`, `AssignmentSubmission` (with secure file/text upload & grading rubric/score/feedback).
  - Super Admin Assignment CRUD + Submission Review/Grading workspace (`/assignments` nav item added to Super Admin sidebar).
  - Learner Assignment submission & feedback view (`/learn/assignments`).
- **Orders & Payments (`apps.orders`):**
  - Models: `Order`, `PaymentTransaction`.
  - Server-verified checkout flow (`POST /api/v1/learner/orders/checkout/`, gateway webhook/confirmation endpoint) that atomically transitions `Order -> paid` and provisions `Enrollment`.
  - Connect Super Admin `OrdersPaymentsPage` + Dashboard `/api/v1/orders/recent/` + Refund action + Ledger CSV export.
- **Certificates (`apps.certificates`):**
  - Models: `CertificateTemplate`, `IssuedCertificate`.
  - Eligibility check (course completion + required assessment/assignment pass) -> unique `certificate_code` generation + downloadable certificate render/PDF.
  - Connect Super Admin `CertificatesPage` (Template CRUD, manual issue, revoke), Learner `CertificatesPage` (view & download), and verification endpoint (`GET /api/v1/certificates/verify/:code/`).

### Phase 7: Audit Logging, Security Hardening & Reporting
- **Audit Logs (`apps.audit`):**
  - Implement `AuditLog` model + structured logging helper for course/module/learner/enrollment/grade/payment/certificate/settings events.
  - Add Super Admin `/audit-logs` route & filterable table (`GET /api/v1/audit/logs/`).
- **Reports & Settings (`apps.reports`, `apps.settings`):**
  - Connect `ReportsPage` to live aggregated endpoints (`/api/v1/reports/*`) and working CSV streaming exports (`/api/v1/reports/export/`).
  - Implement singleton `PlatformSettings` model + `GET/PATCH /api/v1/settings/` wired to `SettingsPage`.
- **Security Pass:** Permission audit ensuring strict separation between Super Admin and Learner APIs, validated file uploads, and rate/pagination caps.

### Phase 8: Complete Integration & End-to-End Verification
- Run full Django backend checks & test suite against PostgreSQL (`manage.py check`, `makemigrations --check`, `manage.py test`).
- Run full frontend quality suite (`npm run lint`, `npm test`, `npm run build`).
- Execute live E2E browser workflows across desktop, tablet, and mobile viewports:
  1. Super Admin creates category -> course -> modules/media -> assessment -> assignment -> certificate template -> publishes course.
  2. Learner discovers course -> pays/enrolls -> completes lessons -> passes assessment -> submits assignment.
  3. Super Admin grades assignment -> verifies transaction & audit log -> learner receives & downloads certificate -> verifies certificate code.

---

## Immediate Prerequisites to Proceed
1. **Provide the Vertex Learn LMS folder path** so Phase 1/2 visual comparison can be completed accurately.
2. **Confirm approval** of this roadmap and confirm whether Learners should support self-signup (`/learn/register`) or Super Admin-provisioned accounts + invite/password setup (while Super Admin signup stays disabled).
