# HRX Enterprise LMS — Complete Feature, Backend & Workflow Gap Report

- **Date:** 2026-12-16
- **Workspace Inspected:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin` (`backend/` + `frontend/`)
- **Mode:** Strictly Read-Only Inspection (no code, migrations, database records, or routes modified)
- **Target Scope:** Exactly **Two Portals** (**Super Admin Portal** + **Learner Portal**)

---

## 1. Executive Summary

| Area | Implemented Today | Key Gap |
|---|---|---|
| **Architecture & Auth** | Django 5 + DRF + SimpleJWT + PostgreSQL (`5433`) + React 19 + TS + Tailwind v4 + shadcn/ui | `accounts.User` enforces `has_portal_access` (`is_super_admin=True`); **Learner role, registration/auth, and Learner portal do not exist** |
| **Backend Domain APIs** | **5 endpoints only:** `health/`, `auth/login/`, `auth/refresh/`, `auth/logout/`, `auth/me/` | Zero backend models, migrations, serializers, views, or URLs exist for Courses, Categories, Modules, Learners, Enrollments, Orders/Payments, Assessments, Assignments, Certificates, Attendance, Notifications, Reports, Audit Logs, or Settings (`apps.organizations` and `apps.audit` are empty stubs) |
| **Super Admin Frontend** | **11 sidebar modules (23 protected routes + `/login`):** Phase 1–7 CRUD UIs wired for APIs with `404` -> labeled `src/data/sampleData/` fallback | Backend APIs all return `404`; **Assignments** & **Audit Logs** do not exist in UI or API; **Orders, Assessments, Certificates, Reports, Settings** are sample-data UIs with zero API clients (`src/lib/*-api.ts`) |
| **Learner Frontend** | **0 routes / 0 pages / 0 components** | All **13 required Learner Portal features** are completely unimplemented |
| **End-to-End Workflows** | Only Super Admin JWT login/refresh/logout works against PostgreSQL | All 5 required LMS workflows (Course, Assessment, Assignment, Certificate, Payment) break at missing backend APIs and missing Learner Portal |

---

## 2. Two-Portal Architecture Compliance Audit

| Portal / Role Requirement | Current Status | Findings & Required Changes |
|---|---|---|
| **1. Super Admin Portal** | **Partially Implemented** | Frontend shell + 11 modules exist; backend only authenticates Super Admin (`IsSuperAdmin`). |
| **2. Learner Portal** | **Missing** | No learner role in `accounts.User`, no learner login/registration or credential provisioning flow, no `/learn/*` routes, no learner permission class (`IsLearner`). |
| **No Other Portals** | **Compliant** | No Instructor, Teacher, or Organization Admin portals exist. (`apps.organizations` is registered in `INSTALLED_APPS` & `/api/v1/organizations/` as an empty stub—should remain purely data/optional organization metadata or be removed from portal routing; do **not** add an Org Admin portal.) |

---

## 3. Super Admin Portal — Gap Matrix (14 Required Capabilities)

| # | Required Feature | Frontend Status | Backend Status | Classification | Exact Gaps & Broken/Incomplete Parts |
|---|---|---|---|---|---|
| 1 | Dashboard & platform analytics | Calls `/api/v1/dashboard/overview/`, `/trends/`, `/enrollments/recent/`, `/orders/recent/`, `/health/`; falls back to `SampleData` on 404 | Only `GET /api/v1/health/` exists | **Partially Implemented** | Missing 4 analytics APIs; frontend requires strict JSON `number` (`total_revenue`, `monthly_revenue`, `amount`) while DRF defaults decimals to strings. |
| 2 | Course management (create, edit, publish, archive, delete) | List, Create, Edit, Details pages + `courses-api.ts`; **Delete course UI & API call missing** | No `courses` app/model/API | **Partially Implemented** | Missing Django `Course` model + `/api/v1/courses/` CRUD; `DELETE /api/v1/courses/:id/` + delete confirmation missing on frontend; `MEDIA_URL`/`MEDIA_ROOT` not configured for `FormData` thumbnail uploads. |
| 3 | Category management | List, Create, Edit, Delete dialog + `categories-api.ts` | No `categories` app/model/API | **Partially Implemented** | Missing Django `Category` model + `/api/v1/categories/`; `CourseForm` calls `fetchCourseCategories()` without `page_size` (would clip at DRF default 25). |
| 4 | Course modules & media management | Grouped list, inline reorder arrows, Create, Edit, Details, Delete + `modules-api.ts` | No `modules` app/model/API | **Partially Implemented** | Missing `CourseModule` & `ModuleMediaItem` models + `/api/v1/modules/`; sequential swap `PATCH { order_index }` requires deferrable/non-unique index; secure media upload/streaming endpoint missing (currently URL/metadata only). |
| 5 | Learner management (view, edit, activate, suspend) | List, Create, Details, Activate/Deactivate/Suspend dialog + `learners-api.ts`; **Edit Learner profile missing** | No `Learner` model/API (`accounts_user` is Super Admin only) | **Partially Implemented** | Missing `Learner` model (or role-isolated User profile) + `/api/v1/learners/` & `/:id/enrollments/`; frontend lacks `Edit Learner` page/form for profile fields. |
| 6 | Enrollment management (manual, cancel, progress) | List, Manual Enrollment, Details, Cancel dialog + `enrollments-api.ts` | No `Enrollment` model/API | **Partially Implemented** | Missing `Enrollment` model + `/api/v1/enrollments/`; `progress_percent` has no backend lesson-completion engine feeding it. |
| 7 | Orders & payment management | Sample-data-only `OrdersPaymentsPage.tsx`; `Export Ledger` disabled | No `orders`/`payments` app or gateway | **Partially Implemented (UI Stub)** | No `orders-api.ts`; no `Order`, `PaymentTransaction`, payment gateway webhook/checkout verification, refund action, or CSV ledger export. |
| 8 | Assessments & question bank management | Sample-data-only `AssessmentsPage.tsx`; `Create Assessment` disabled | No `assessments` app/model/API | **Partially Implemented (UI Stub)** | No `assessments-api.ts`; no CRUD forms for Assessment, Question Bank (`mcq`/`multi_select`/`true_false`/`short_answer`), attempt viewer, or grading engine. |
| 9 | Assignment management & evaluation | **Missing** (no route, nav item, or component) | **Missing** | **Missing** | Need full Assignment creation, attachment/rubric config, learner submission list, and Super Admin grading/feedback UI & backend API. |
| 10 | Certificate generation, issuing, revocation & verification | Sample-data-only `CertificatesPage.tsx`; buttons disabled | No `certificates` app/model/API | **Partially Implemented (UI Stub)** | No `certificates-api.ts`; no template CRUD, manual/auto issuance, revocation action, downloadable PDF/SVG generator, or verification endpoint. |
| 11 | Reports & analytics | Sample-data-only `ReportsPage.tsx`; `Export CSV` disabled | No `reports` API | **Partially Implemented (UI Stub)** | Need `/api/v1/reports/{enrollments,completions,revenue,learners}/` + real streaming CSV export. |
| 12 | Audit logs | Only a sample `"Audit Trail"` tab inside `ReportsPage` | Empty stub app `apps.audit` (`urls = []`, `models.py` empty) | **Partially Implemented (Stub)** | Need `AuditLog` model, middleware/service hooks logging Super Admin & Learner mutations, dedicated Audit Logs page/API `/api/v1/audit/logs/`. |
| 13 | Admin settings & platform configuration | Sample-data-only `SettingsPage.tsx` + live JWT read-only summary | No `PlatformSettings` model/API | **Partially Implemented (UI Stub)** | Need singleton `PlatformSettings` model + `GET/PATCH /api/v1/settings/` persisted to PostgreSQL (payment keys/currency, certificate rules, enrollment defaults). |
| 14 | Search, filters, sorting, pagination & exports | Search, status/course/date filters & pagination exist across pages; **column sorting & live exports missing** | DRF `PAGE_SIZE = 25` ignores `page_size=10`/`100` | **Partially Implemented** | Missing custom DRF pagination (`page_size_query_param="page_size"`), backend ordering (`OrderingFilter`), and CSV export endpoints. |

---

## 4. Learner Portal — Gap Matrix (13 Required Capabilities)

**Current Status of All 13 Learner Features:** **MISSING (0 / 13 implemented)**

| # | Required Learner Feature | Backend Dependencies Needed | Frontend Pages / Routes Needed |
|---|---|---|---|
| 1 | Learner dashboard | `GET /api/v1/learner/dashboard/` (active courses, streak/hours, upcoming deadlines, recent activity) | `/learn` (`LearnerDashboardPage`) |
| 2 | Course discovery & search | `GET /api/v1/learner/catalog/?search=&category=&page=` (published courses only) | `/learn/catalog` (`CourseCatalogPage`) |
| 3 | Course details & enrollment | `GET /api/v1/learner/catalog/:id/`, `POST /api/v1/learner/courses/:id/enroll/` (free instant enroll; paid redirects to checkout) | `/learn/catalog/:courseId` (`LearnerCourseDetailPage`) |
| 4 | My Learning / My Courses | `GET /api/v1/learner/enrollments/` (active & completed courses with progress) | `/learn/my-courses` (`MyLearningPage`) |
| 5 | Video lessons & learning modules | `GET /api/v1/learner/courses/:id/curriculum/`, secure media delivery endpoint | `/learn/courses/:courseId/player` (`CoursePlayerPage`) |
| 6 | Lesson completion & progress tracking | `POST /api/v1/learner/lessons/:mediaId/complete/` -> recalculates `Enrollment.progress_percent` & `completed_at` | Integrated inside `CoursePlayerPage` curriculum sidebar & lesson viewer |
| 7 | Quizzes & assessments | `GET /api/v1/learner/assessments/:id/`, `POST /api/v1/learner/assessments/:id/submit/`, attempts history | `/learn/assessments/:assessmentId` + course player quiz view |
| 8 | Assignments & submissions | `GET /api/v1/learner/assignments/`, `POST /api/v1/learner/assignments/:id/submit/` (text + file upload), grade/feedback view | `/learn/assignments`, `/learn/assignments/:assignmentId` |
| 9 | Attendance & learning activity | `LearningActivityLog` / session ping or lesson activity events + `GET /api/v1/learner/activity/` | `/learn/activity` (`LearningActivityPage`) |
| 10 | Certificates & downloads | `GET /api/v1/learner/certificates/`, PDF/credential download + `/certificates/verify/:code` | `/learn/certificates` + public/shared verification view |
| 11 | Notifications | `Notification` model + `GET /api/v1/learner/notifications/`, `PATCH .../read/` | `/learn/notifications` + TopBar notification bell |
| 12 | Profile & account settings | `GET/PATCH /api/v1/learner/profile/`, `POST /api/v1/auth/change-password/` | `/learn/profile` (`LearnerProfilePage`) |
| 13 | Learning history | `GET /api/v1/learner/history/` (chronological completions, assessment scores, assignment submissions, orders) | `/learn/history` (`LearningHistoryPage`) |

---

## 5. End-to-End Workflows — Broken / Missing Links

1. **Course Workflow:**
   - *Implemented:* Super Admin frontend forms (`Courses`, `Modules & Media`) and navigation.
   - *Broken:* Saving writes to missing `404` endpoints; no published-course visibility filter for learners; no learner catalog, player, or lesson-completion recalculation (`ModuleProgress` -> `Enrollment.progress_percent`).
2. **Assessment Workflow:**
   - *Implemented:* Super Admin read-only sample table (`AssessmentsPage`).
   - *Broken:* Cannot create assessments/questions; learners have no assessment attempt runner; no backend auto-grading scorer storing `AssessmentAttempt`.
3. **Assignment Workflow:**
   - *Broken (Entirely Missing):* Neither Super Admin Assignment builder/grader nor Learner submission/file-upload exists in frontend or backend.
4. **Certificate Workflow:**
   - *Implemented:* Sample credential list/preview UI (`CertificatesPage`).
   - *Broken:* No eligibility rule check (`Enrollment.progress_percent == 100` + required assessments/assignments passed), no automatic/manual backend generation, no downloadable PDF/image artifact, and no real verification endpoint.
5. **Payment Workflow:**
   - *Implemented:* Sample transaction table (`OrdersPaymentsPage`) + Dashboard recent transactions consumer (`GET /api/v1/orders/recent/`).
   - *Broken:* No paid course checkout session API, gateway verification/webhook handler (supporting test/sandbox gateway + server-verified confirmation), atomic `Order` -> `Enrollment` provisioning, or refund workflow.

---

## 6. Technical & Security Risks Identified in Existing Code

1. **Auth & Role Separation (`apps/accounts/models.py`, `serializers.py`, `permissions.py`):**
   - `UserManager.create_user()` already defaults `is_super_admin=False`. To add the Learner Portal cleanly without breaking Super Admin login, we should add a role-explicit `role` or `is_learner` attribute + dedicated Learner login/registration (if enabled for learners only, while keeping **Super Admin public registration strictly disabled**) and `IsLearner` vs `IsSuperAdmin` permissions + route guards so learner tokens can **never** access `/api/v1/admin/*` or `/courses` admin routes, and Super Admin tokens enforce strict admin separation.
2. **Pagination & Decimal Serialization (`base.py` vs `frontend/src/lib/api.ts`):**
   - Must add `StandardPageNumberPagination` (`page_size_query_param="page_size"`, `max_page_size=100`) and return numeric `float` / `COERCE_DECIMAL_TO_STRING=False` on Dashboard aggregate fields (`total_revenue`, `monthly_revenue[].revenue`, `amount`).
3. **Media Security (`base.py`):**
   - `MEDIA_URL` and `MEDIA_ROOT` are missing; uploaded thumbnails, video/PDF resources, assignment submissions, and generated certificates need size/MIME validation and authorized serving (not raw unauthenticated exposure for private submissions/certificates).
4. **Proposed UI & Quality Improvements:**
   - Fix visual drift audited earlier (`EnrollmentsListPage` vs rest of list pages, inline detail cards -> slide-over drawers, consolidated `DataTableShell` / `FilterToolbar` / `PageHeader`, `max-w-7xl` layout, remove `ModulePlaceholderPage.tsx`).
