# HRX LMS — Separate Instructor Portal Architecture & Read-Only Audit

**Phase:** Phase 1 — Read-Only Architecture Audit  
**Workspace:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin`  
**Status:** Complete (no source files, database schemas, migrations, or `.env` files were modified)

---

## 1. Executive Summary

This audit inspects the existing **HRX LMS** frontend and backend to plan an **additive, backward-compatible** **Instructor Portal**, **Teach with HRX Onboarding**, **Super Admin Instructor Management**, and **Course Review & Publishing Workflow** alongside the existing **Learner Portal** and **Super Admin Portal**.

### Critical Baseline Finding
1. **Backend Scope Today:** Only `apps.accounts` (custom `User` model + SimpleJWT auth + `/api/v1/auth/*` and `/api/v1/learner/auth/*`) and `apps.core` (`/api/v1/health/` + abstract timestamped base classes) have database models, migrations, and active endpoints. `apps.audit` and `apps.organizations` are currently empty scaffold apps.
2. **Frontend LMS State Today:** All Super Admin and Learner domain workflows (Courses, Categories, Modules & Media, Learners, Enrollments, Assignments, Question Banks, Certificates, Audit Logs, Notifications, Wishlist) currently read/write typed contracts (`courses-api.ts`, `modules-api.ts`, etc.) with fallback/demo execution backed by the client-side centralized store in `frontend/src/data/demoPlatformStore.ts`. Backend persistence tables for Courses, Modules, Assessments, Assignments, Enrollments, Certificates, and Audit Logs **do not exist yet** in PostgreSQL (`enterprise_lms_admin`).
3. **Strict Dual-Role Auth Model Today:** `accounts.User` currently separates roles strictly into `has_portal_access` (`super_admin`) and `has_learner_access` (`learner`). Supporting **Learner <-> Instructor seamless switching without repeated login** requires an additive role model where a Learner account with an **Approved** instructor profile can operate in either `learner` or `instructor` portal context under verified backend authorization, while `super_admin` remains strictly isolated.

---

## 2. Existing Project Structure & Frontend Routing

### 2.1 Technology Stack Observed
- **Frontend (`frontend/package.json`):** React `19.3.1`, TypeScript `~7.0.2`, Vite `8.4.3`, Tailwind CSS `4.3.5`, `react-router-dom` `7.18.7`, `@base-ui/react`, `lucide-react`, `shadcn`, Vitest `5.1.2`, `oxlint`.
- **Backend (`backend/requirements.txt`):** Django `>=5.1,<6.0`, Django REST Framework `>=3.15,<4.0`, `djangorestframework-simplejwt >=5.4,<6.0`, `django-cors-headers`, `psycopg[binary]`, `python-dotenv`.
- **Database:** PostgreSQL (`enterprise_lms_admin` on `localhost:5433`).

### 2.2 Existing Frontend Routes (`frontend/src/App.tsx`)
1. **Authentication & Root Shell:**
   - `/login` → `LoginPage`
   - `/` → `HomeRouteShell`: redirects `learner` to `/learn`; renders `DashboardLayout` + `DashboardOverviewPage` for `super_admin`, or `PublicLayout` + `LandingPage` when unauthenticated.
2. **Public Storefront (`PublicLayout`):**
   - `/welcome`, `/explore`, `/learn/register`, `/about`, `/contact`, `/privacy`, `/terms`.
3. **Learner Portal (`ProtectedRoute allowedRole="learner"` → `LearnerLayout`):**
   - `/learn` (`LearnerDashboardPage`), `/learn/explore`, `/learn/courses/:courseId`, `/learn/courses/:courseId/play`, `/learn/my-learning`, `/learn/wishlist`, `/learn/assessments`, `/learn/assignments`, `/learn/progress`, `/learn/activity`, `/learn/certificates`, `/learn/orders`, `/learn/notifications`, `/learn/profile`, `/learn/settings`.
4. **Super Admin Portal (`ProtectedRoute allowedRole="super_admin"` → `DashboardLayout`):**
   - `/` (`DashboardOverviewPage`), `/courses` (+ `/new`, `/:courseId`, `/:courseId/edit`), `/categories` (+ `/new`, `/:categoryId/edit`), `/modules-media` (+ `/new`, `/:moduleId`, `/:moduleId/edit`), `/learners` (+ `/new`, `/:learnerId`), `/enrollments` (+ `/new`, `/:enrollmentId`), `/orders-payments`, `/assessments`, `/question-banks`, `/assignments`, `/certificates`, `/reports`, `/audit-logs`, `/settings`.
   - Catch-all `*` redirects to `/`.

---

## 3. Existing Authentication, User Model & Permissions

### 3.1 Backend Auth & Models (`backend/apps/accounts/`)
- **Custom User Model (`accounts/models.py` → table `accounts_user`):**
  - Inherits `UUIDTimeStampedModel`, `AbstractBaseUser`, `PermissionsMixin`.
  - Fields: `id` (UUID PK), `email` (unique), `full_name`, `is_active`, `is_staff`, `is_superuser`, `is_super_admin`, `last_login`, `created_at`, `updated_at`.
  - `has_portal_access`: `is_active and is_staff and is_superuser and is_super_admin`.
  - `has_learner_access`: `is_active and not is_super_admin and not is_staff and not is_superuser`.
- **JWT (`config/settings/base.py` & `accounts/serializers.py`):**
  - SimpleJWT `HS256`, `ROTATE_REFRESH_TOKENS=True`, `BLACKLIST_AFTER_ROTATION=True`, access lifetime `15m`, refresh lifetime `7d`.
  - `_issue_role_tokens(user, role)` stamps `role` claim (`"super_admin"` or `"learner"`) onto both access and refresh tokens.
  - `_BaseRoleTokenRefreshSerializer` validates user existence and role eligibility on every refresh.
- **Permissions (`accounts/permissions.py`):**
  - `REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"]` defaults to `["apps.accounts.permissions.IsSuperAdmin"]` (safe by default — new endpoints are Super Admin-only unless overridden).
  - `IsLearner` restricts learner endpoints strictly to `user.has_learner_access`.
- **URL Endpoints (`config/urls.py`, `accounts/urls.py`, `accounts/learner_urls.py`):**
  - Super Admin: `/api/v1/auth/{login,refresh,logout,me}/`
  - Learner: `/api/v1/learner/auth/{login,refresh,logout,me,register}/`

### 3.2 Frontend Auth State (`frontend/src/`)
- **`lib/auth-storage.ts`:** `PortalRole = "super_admin" | "learner"`, stored in `window.sessionStorage` (`lms_super_admin_access_token`, `lms_super_admin_refresh_token`, `lms_portal_role`).
- **`context/AuthContext.tsx` & `context/useAuth.ts`:** Initializes user profile on mount using `fetchCurrentPortalUser(storedRole)`, provides `login`, `loginLearner`, `logout`, `clearSessionNotice`, and exposes `portalRole`.
- **`components/ProtectedRoute.tsx`:** Guards routes by exact `portalRole === allowedRole` match, redirecting mismatches to `/learn` (if learner) or `/` (otherwise).
- **`lib/api.ts`:** Central `authenticatedFetch` automatically attaches `Bearer` token, refreshes via `refreshAccessToken()` on `401`, and triggers `logoutSuperAdmin()` against role-specific logout endpoint.

---

## 4. Database & Existing LMS Entities Audit

### 4.1 PostgreSQL Schema & Migrations Observed
- Applied tables in `enterprise_lms_admin` (`localhost:5433`):
  `accounts_user`, `accounts_user_groups`, `accounts_user_user_permissions`, `auth_group`, `auth_group_permissions`, `auth_permission`, `django_admin_log`, `django_content_type`, `django_migrations`, `django_session`, `token_blacklist_blacklistedtoken`, `token_blacklist_outstandingtoken`.
- Only `backend/apps/accounts/migrations/0001_initial.py` exists in local app migrations.
- `backend/config/settings/base.py` configures `STATIC_URL`/`STATIC_ROOT`, **not** `MEDIA_URL`/`MEDIA_ROOT` (needed for profile photos, resumes/portfolios, thumbnails, and course media assets if stored locally).

### 4.2 Existing Course, Module, Assessment, Assignment & Audit Log Contracts (Frontend)
| Domain Area | Existing API Client / Store | Current Status Model / Key Fields |
| :--- | :--- | :--- |
| **Courses** | `lib/courses-api.ts` (`COURSES_ENDPOINT = "/api/v1/courses/"`), `CourseStatusBadge.tsx`, `demoPlatformStore.ts` | `CourseStatus = "draft" \| "published" \| "archived"`. Record includes `id`, `title`, `description`, `category`, `category_id`, `thumbnail_url`, `price`, `currency`, `status`, `rating`, `reviews_count`, `duration_minutes`, `instructor_name`, `enrollments_count`, `is_trending`. |
| **Categories** | `lib/categories-api.ts` (`CATEGORIES_ENDPOINT = "/api/v1/categories/"`), `data/domainCategories.ts` | `CategoryRecord`: `id`, `name`, `slug`, `description`, `status` (`active \| inactive`), `course_count`. |
| **Modules & Media** | `lib/modules-api.ts` (`MODULES_ENDPOINT = "/api/v1/modules/"`), `demoPlatformStore.ts` | `CourseModuleRecord` (`course_id`, `title`, `description`, `order_index`, `status`: `draft \| published`, `media_items[]` with `video \| pdf \| document \| audio \| scorm \| link`, `url`, `duration_seconds`, `file_size_bytes`). |
| **Assessments & Question Banks** | `pages/assessments/AssessmentsPage.tsx`, `QuestionBanksPage.tsx`, `demoPlatformStore.ts` (`learnerAssessments`, `questionBanks`) | `SampleAssessmentRecord` (`draft \| published \| archived`), `DemoQuestionBank` (`active \| draft`, `courseId`, `questions[]` with `Beginner \| Intermediate \| Advanced` difficulty, `options[]`, `correctIndex`). |
| **Assignments & Submissions** | `pages/assignments/AssignmentsPage.tsx`, `pages/learner/LearnerAssignmentsPage.tsx`, `demoPlatformStore.ts` | `DemoAssignment` (`published \| draft \| closed`, `courseId`, `dueDate`, `maxMarks`) and `DemoAssignmentSubmission` (`pending_review \| graded`, `learnerEmail`, `submissionText`, `attachmentName`, `marks`, `feedback`). |
| **Certificates** | `pages/certificates/CertificatesPage.tsx`, `pages/learner/LearnerCertificatesPage.tsx`, `demoPlatformStore.ts` | `DemoUnifiedCertificate` (`issued \| revoked \| expired`, `course_id`, `certificate_id`, `score_pct`, `learner_email`). |
| **Audit Logs** | `pages/audit/AuditLogsPage.tsx`, `demoPlatformStore.ts` (`DemoAuditLogEntry`) | Currently client-side only: `id`, `timestamp`, `actor`, `portal` (`"Super Admin" \| "Learner"`), `action`, `resource`, `details`. |

---

## 5. Existing Navigation & Profile Dropdown Audit

### 5.1 Super Admin Navigation (`TopNavBar.tsx` & `config/navigation.ts`)
- Sticky horizontal top bar (`h-16`, `#FFFFFF`, `border-[#E2E8F0]`, `max-w-[1440px]`), **zero left sidebar**.
- **`ADMIN_PRIMARY_NAV_ITEMS` (7 items):** `Dashboard` (`/`), `Courses` (`/courses`), `Learners` (`/learners`), `Enrollments` (`/enrollments`), `Assignments` (`/assignments`), `Assessments` (`/assessments`), `Reports` (`/reports`). Note: items `idx >= 4` (`Assignments`, `Assessments`, `Reports`) move into `More` below `xl` (`<1280px`).
- **`ADMIN_MORE_NAV_ITEMS` (7 items):** `Categories` (`/categories`), `Modules & Media` (`/modules-media`), `Orders & Payments` (`/orders-payments`), `Certificates` (`/certificates`), `Question Banks` (`/question-banks`), `Audit Logs` (`/audit-logs`), `Settings` (`/settings`).
- **Right controls:** Global search (`/courses?search=...`), Notifications bell, Profile dropdown (`Audit Logs`, `Settings`), Sign Out, Mobile dropdown trigger (`lg:hidden`).
- **Integration Fit:** Adding **Instructor Management** (`/instructors`) inside `ADMIN_MORE_NAV_ITEMS` (and optionally surfacing pending instructor/course review badges cleanly) preserves the exact navbar height, primary link order, and visual layout without disturbing existing navigation.

### 5.2 Learner Navigation & Profile Dropdown (`LearnerTopBar.tsx` & `config/learnerNavigation.ts`)
- Two-row horizontal top bar (`max-w-[1440px]`), **zero left sidebar**:
  - Row 1: `BrandLogo` (`subtitle="Learner Portal"`), `ExploreMegaMenu`, centered pill search (`/learn/explore?search=...`), `LEARNER_PRIMARY_NAV_ITEMS` (`My Learning`, `Wishlist`), `More` dropdown (`LEARNER_MORE_NAV_ITEMS`), Notification bell, Profile dropdown, `Sign Out`, Mobile toggle.
  - Row 2: `DomainCategoryBar` (`exploreBasePath="/learn/explore"`).
- **Important Gap in Learner Profile Dropdown (`LearnerTopBar.tsx` lines 379–441):**
  - Currently renders: `Progress` (`/learn/progress`), `Attendance` (`/learn/activity`), `Purchase History` (`/learn/orders`), `Profile` (`/learn/profile`), `Settings` (`/learn/settings`).
  - Section 3 of the specification asks to **keep** `My Learning`, `My Courses`, `My Certificates`, `My Wishlist`, `Account Settings` and **add** `Teach with HRX` (plus `Switch to Instructor` for approved instructors only).
  - *Audit Note:* Existing links (`Progress`, `Attendance`, `Purchase History`, `Profile`, `Settings`) are covered by tests/navigation, so we should keep existing items intact while ensuring `My Learning` (`/learn/my-learning`), `My Courses` (`/learn/my-learning` or active tab), `My Certificates` (`/learn/certificates`), `My Wishlist` (`/learn/wishlist`), `Account Settings` (`/learn/settings`), and `Teach with HRX` (`/learn/teach` or `/teach`) + conditional `Switch to Instructor` fit cleanly without removing any existing working links or breaking existing tests (`domain-navigation.test.tsx`, `learner-portal.test.tsx`).

---

## 6. Reusable Components & Design Tokens

### 6.1 Visual Design Tokens (`frontend/src/index.css`)
- Primary Brand: `#6D28D9` (Deep Violet), Hover: `#5B21B6`, Active tint: `#F5F3FF`, Brand border: `#DDD6FE`.
- Background: `#F8FAFC`, Cards/Nav: `#FFFFFF`, Primary Text: `#171717`, Secondary Text: `#64748B`, Borders: `#E2E8F0`.
- Typography: `Inter` / `'Geist Variable'` sans-serif.

### 6.2 Reusable Shared UI Components (`frontend/src/components/shared/` & `ui/`)
- Layout & Headers: `PageHeader`, `KpiCardGrid` (`ui/kpi-card.tsx`), `BrandLogo`, `Badge`, `Button`, `Input`, `Textarea`, `Select`, `Label`, `Card`, `TableSkeleton`.
- Data & Modals: `DataTableShell`, `FilterToolbar`, `EmptyState`, `ConfirmDialog`, `Modal`, `SlideOverDrawer`, `Switch`, `ProgressBar`.
- Course Presentation: `CourseCard`, `CourseCarousel`, `CourseThumbnail`, `CourseStatusBadge`.
- API & Utilities: `authenticatedFetch`, `parseErrorMessage`, `ApiError`, `formatCount`, `formatRevenue`, `formatShortDate`.

---

## 7. Gap Analysis: Missing Functionality Needed for Instructor Portal

### 7.1 Missing Backend Functionality (PostgreSQL + DRF)
1. **Instructor Domain (`apps.instructors` — new additive Django app):**
   - `InstructorApplication` model: `id` (UUID), `applicant` (FK → `accounts.User`), `full_name`, `email`, `professional_experience`, `area_of_expertise`, `biography`, `teaching_experience`, `profile_photo` (File/ImageField or validated storage path), `resume_portfolio` (FileField or validated URL/document), `status` (`pending | approved | rejected`), `rejection_reason`, `reviewed_by` (FK → `accounts.User`, nullable), `reviewed_at`, `created_at`, `updated_at`. Plus partial unique constraint: **at most one `pending` application per `applicant`** (`UniqueConstraint(fields=["applicant"], condition=Q(status="pending"))`) to prevent duplicate pending applications at the DB level.
   - `InstructorProfile` model: `id` (UUID), `user` (OneToOne → `accounts.User`), `status` (`active | suspended | deactivated`), `headline` / `area_of_expertise`, `biography`, `professional_experience`, `teaching_experience`, `profile_photo`, `resume_portfolio`, `can_publish_directly` (Boolean, default `False`), `approved_by` (FK → `accounts.User`), `approved_at`, `suspended_reason`, `created_at`, `updated_at`.
2. **Core LMS Persistent Models (`apps.lms` — new additive Django app so instructors, learners, and super admins share one real PostgreSQL source of truth instead of isolated mock-only tables):**
   - `Category` (`name`, `slug`, `description`, `status`).
   - `Course` (`title`, `slug`, `description`, `category` FK, `instructor` FK → `accounts.User`, `thumbnail_url` / `thumbnail`, `level`, `price`, `currency`, `duration_minutes`, `status` (`draft | submitted | under_review | approved | published | rejected | archived`), `review_notes`, `reviewed_by` FK, `reviewed_at`, `published_at`).
   - `CourseModule` & `MediaAsset` (reused across Instructor Curriculum Builder, Media Library, Super Admin Modules & Media, and Learner Course Player).
   - `Enrollment` (`learner` FK, `course` FK, `status`, `progress_percent`, `enrolled_at`, `completed_at`).
   - `Assessment`, `QuestionBank`, `Question`, `AssessmentAttempt`.
   - `Assignment`, `AssignmentSubmission`.
   - `Certificate` (`certificate_code`, `learner` FK, `course` FK, `issued_by` FK, `status`, `issued_at`).
   - `CourseQuestion` / `CourseDiscussionReply` (for Instructor **Q&A / Discussions**).
   - `CourseAnnouncement` (for Instructor **Announcements**).
3. **Real Audit Logging (`apps.audit` — populate existing scaffold app):**
   - `AuditLog` model (`actor` FK, `portal` (`super_admin | instructor | learner`), `action`, `resource_type`, `resource_id`, `summary`, `metadata` JSONField, `created_at`) + `GET /api/v1/audit/logs/` for Super Admin (including instructor approvals, rejections, suspensions, course submissions/reviews).
4. **Auth & Seamless Portal Switching (`apps.accounts` additive extensions):**
   - Keep `User.has_portal_access` and `User.has_learner_access` untouched.
   - Add computed property `User.has_instructor_access`: `self.is_active and not self.is_super_admin and hasattr(self, "instructor_profile") and self.instructor_profile.status == "active"`.
   - Include `is_instructor: bool` and `instructor_status` (`none | pending | approved | rejected | suspended | deactivated`) in `PortalUserSerializer` so the Learner UI knows accurately whether to render **"Teach with HRX"** vs **"Switch to Instructor"**.
   - Add `IsApprovedInstructor` & `IsCourseInstructorOwner` permission classes in `apps/accounts/permissions.py`.
   - Add **Portal Switch endpoint** (`POST /api/v1/auth/switch-portal/` requiring authenticated JWT, validating `target_portal in {"learner", "instructor"}` against DB state, and minting fresh `role`-stamped JWT `access`/`refresh` tokens + rotating/blacklisting old refresh token when supplied — **zero repeated password login required**).
5. **Media Storage (`config/settings/base.py` & `config/urls.py`):**
   - Configure `MEDIA_URL = "media/"` and `MEDIA_ROOT = BASE_DIR / "media"` (with `dev.py` / `urls.py` static serving in development) + file extension/size validation (images/PDF/video metadata).

### 7.2 Missing Frontend Functionality
1. **Auth & Route Protection (`auth-storage.ts`, `useAuth.ts`, `AuthContext.tsx`, `ProtectedRoute.tsx`):**
   - Extend `PortalRole = "super_admin" | "learner" | "instructor"`.
   - Add `switchPortal(targetRole: "learner" | "instructor")` to `AuthContext` (calls backend switch endpoint, updates `sessionStorage` tokens + role, sets `user`, redirects cleanly).
   - Protect `/instructor/*` with `<ProtectedRoute allowedRole="instructor" />` verifying both `portalRole === "instructor"` AND `user?.is_instructor === true`.
2. **Teach with HRX Onboarding Page (`/learn/teach` inside Learner Portal + optional public preview awareness):**
   - Exact heading: `"Share Your Knowledge. Inspire Growth."`
   - Exact description: `"Become an HRX Instructor and help learners develop real-world skills through structured, engaging learning experiences."`
   - Benefits, course creation overview, video & document teaching, student engagement, learning analytics, and full application form (`Full Name`, `Email`, `Professional Experience`, `Area of Expertise`, `Short Biography`, `Profile Photo` file input, `Resume / Portfolio` file input, `Teaching Experience`), plus current status tracker (`Pending`, `Approved`, `Rejected` with reason & re-apply option).
3. **Learner Profile Dropdown Update (`LearnerTopBar.tsx`):**
   - Preserve existing links cleanly, ensure `My Learning`, `My Courses`, `My Certificates`, `My Wishlist`, `Account Settings`, add `Teach with HRX`, and conditionally show `Switch to Instructor` **only** when `user?.is_instructor === true`.
4. **Super Admin Instructor Management (`/instructors` & Course Review Queue):**
   - Applications queue (Pending / Approved / Rejected tabs, search, document & profile review drawer, Approve, Reject with mandatory reason), Approved Instructors directory (Active / Suspended / Deactivated, Suspend/Deactivate/Reactivate, activity summary, audit log trail), plus Course Review workflow (Under Review / Approve / Publish / Reject with notes) integrated into existing Super Admin Courses without breaking existing CRUD.
5. **Dedicated Instructor Portal (`/instructor/*`):**
   - Own shell (`InstructorLayout` + `InstructorTopBar` matching HRX Deep Violet horizontal design + **`Switch to Learner`** button), own breadcrumbs (`resolveInstructorBreadcrumbs`).
   - All **13 modules**:
     1. Dashboard (`/instructor`)
     2. My Courses (`/instructor/courses`)
     3. Create Course (`/instructor/courses/new` — 5-step wizard: Info → Curriculum → Assessments → Preview → Submit for Super Admin Review)
     4. Curriculum Builder (`/instructor/curriculum` or `/instructor/courses/:courseId/curriculum`)
     5. Media Library (`/instructor/media`)
     6. Assessments (`/instructor/assessments`)
     7. Assignments (`/instructor/assignments`)
     8. Learners (`/instructor/learners`)
     9. Q&A / Discussions (`/instructor/discussions`)
     10. Announcements (`/instructor/announcements`)
     11. Analytics (`/instructor/analytics`)
     12. Certificates (`/instructor/certificates`)
     13. Profile & Settings (`/instructor/settings`)

---

## 8. Proposed Additive Architecture

### 8.1 Security & Authorization Matrix
| Endpoint / Route Group | Required Identity & Permission | Denied Roles |
| :--- | :--- | :--- |
| `/api/v1/learner/auth/*`, `/learn/*` | Active non-Super-Admin user (`IsLearner`) | Super Admin (`403`) |
| `/api/v1/learner/instructor-application/` | Active Learner (`IsLearner`) | Super Admin (`403`), Anonymous (`401`) |
| `/api/v1/instructor/*`, `/instructor/*` | `IsApprovedInstructor` (valid `role="instructor"` JWT + active `InstructorProfile`) | Super Admin (`403`), non-instructor Learner (`403`), Pending/Rejected/Suspended applicant (`403`) |
| `/api/v1/instructor/courses/:id/*` | `IsApprovedInstructor` + `IsCourseInstructorOwner` (`course.instructor_id == request.user.id`) | Other Instructors (`403`), Learners (`403`) |
| Instructor Direct Publish (`status="published"`) | Blocked for instructors (`403`) unless `profile.can_publish_directly == True`; defaults to `submit-review` (`submitted` / `under_review`) | Standard Instructors |
| `/api/v1/admin/instructors/*`, `/api/v1/admin/courses/:id/review/`, `/instructors/*` | `IsSuperAdmin` (`role="super_admin"` JWT + `has_portal_access`) | Learners & Instructors (`403`) |
| `/api/v1/auth/switch-portal/` | Authenticated non-Super-Admin JWT (`IsLearner` or `IsApprovedInstructor`) | Super Admin (`403`), unapproved switch to `"instructor"` (`403`) |

### 8.2 Course Lifecycle State Machine
```text
Draft ──(Instructor submits)──> Submitted ──(Admin opens)──> Under Review
  ▲                                                              │
  │                                            ┌─────────────────┴─────────────────┐
  └────(Instructor revises & resubmits)──── Rejected                           Approved ──(Admin publishes)──> Published ──> Archived
```

---

## 9. Exact File Manifest (Planned for Approved Implementation Phases)

### 9.1 Backend Files to Create
- `backend/apps/instructors/` (`__init__.py`, `apps.py`, `models.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin_urls.py`, `admin.py`, `tests.py`, `migrations/0001_initial.py`)
- `backend/apps/lms/` (`__init__.py`, `apps.py`, `models.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin_urls.py`, `instructor_urls.py`, `learner_urls.py`, `public_urls.py`, `admin.py`, `tests.py`, `migrations/0001_initial.py`)
- `backend/apps/audit/models.py` (additive `AuditLog` model), `serializers.py`, `views.py`, `services.py` (`record_audit_event`), `migrations/0001_initial.py`

### 9.2 Backend Files to Modify (Strictly Additive)
- `backend/config/settings/base.py`: Register `apps.instructors`, `apps.lms` in `LOCAL_APPS`; configure `MEDIA_URL` / `MEDIA_ROOT` and file upload limits.
- `backend/config/urls.py`: Mount additive `/api/v1/instructor/`, `/api/v1/admin/instructors/`, `/api/v1/lms/`, and dev `static(MEDIA_URL, ...)`.
- `backend/apps/audit/urls.py`: Mount read-only `AuditLogListView` (`GET /api/v1/audit/`).
- `backend/apps/accounts/models.py`: Add non-column computed property `has_instructor_access` (no schema change to `accounts_user`).
- `backend/apps/accounts/permissions.py`: Add `IsApprovedInstructor`.
- `backend/apps/accounts/serializers.py`: Extend `PortalUserSerializer` with `is_instructor` & `instructor_application_status`; add `PortalSwitchSerializer`.
- `backend/apps/accounts/views.py` & `urls.py`: Add `PortalSwitchView` (`/api/v1/auth/switch-portal/`).
- `backend/apps/accounts/management/commands/seed_demo_accounts.py` (optional additive `--with-demo-instructor` or keep separate optional command `seed_demo_instructor.py` so existing `seed_demo_accounts` signature never breaks).

### 9.3 Frontend Files to Create
- `frontend/src/config/instructorNavigation.ts` (nav items + `resolveInstructorBreadcrumbs`)
- `frontend/src/components/layout/InstructorTopBar.tsx` & `InstructorLayout.tsx`
- `frontend/src/lib/instructors-api.ts` (application submit/status, Super Admin instructor management APIs, course review actions, portal switch API)
- `frontend/src/pages/learner/TeachWithHrxPage.tsx` (Instructor Onboarding + application form + live status)
- `frontend/src/pages/instructors/InstructorManagementPage.tsx` (Super Admin Instructor Management module + detail/review drawer + audit log view)
- `frontend/src/pages/instructor/`:
  - `InstructorDashboardPage.tsx`
  - `InstructorCoursesPage.tsx`
  - `InstructorCourseWizardPage.tsx` (5-step Course Creation & Submit for Review)
  - `InstructorCurriculumPage.tsx`
  - `InstructorMediaLibraryPage.tsx`
  - `InstructorAssessmentsPage.tsx`
  - `InstructorAssignmentsPage.tsx`
  - `InstructorLearnersPage.tsx`
  - `InstructorDiscussionsPage.tsx`
  - `InstructorAnnouncementsPage.tsx`
  - `InstructorAnalyticsPage.tsx`
  - `InstructorCertificatesPage.tsx`
  - `InstructorProfileSettingsPage.tsx`
- Dedicated Vitest suites (`instructor-onboarding.test.tsx`, `instructor-portal.test.tsx`, `admin-instructors.test.tsx`).

### 9.4 Frontend Files to Modify (Strictly Additive)
- `frontend/src/lib/auth-storage.ts`: Extend `PortalRole` with `"instructor"`.
- `frontend/src/lib/api.ts`: Add `switchPortalRole()`, update `SuperAdminUser` optional fields (`is_instructor`, `instructor_status`), preserve all existing functions & endpoints.
- `frontend/src/context/useAuth.ts` & `AuthContext.tsx`: Add `switchPortal` and `refreshUserProfile`.
- `frontend/src/components/ProtectedRoute.tsx`: Support `allowedRole="instructor"` + `user?.is_instructor` guard.
- `frontend/src/lib/courses-api.ts` & `components/courses/CourseStatusBadge.tsx`: Expand `CourseStatus` to include `"submitted" | "under_review" | "approved" | "rejected"` alongside `"draft" | "published" | "archived"`.
- `frontend/src/config/navigation.ts`: Add `Instructor Management` (`/instructors`) to `ADMIN_MORE_NAV_ITEMS`.
- `frontend/src/components/layout/LearnerTopBar.tsx`: Add `Teach with HRX` and conditional `Switch to Instructor` (plus reconcile requested dropdown links without removing existing working links).
- `frontend/src/pages/courses/CoursesListPage.tsx` & `CourseDetailsPage.tsx`: Add Super Admin review actions (`Approve`, `Publish`, `Reject with Reason`) for instructor-submitted courses while keeping existing CRUD unchanged.
- `frontend/src/App.tsx`: Mount `/learn/teach`, `/instructors` (Super Admin), and `/instructor/*` (Instructor Portal) routes cleanly.

---

## 10. Migration, Backward-Compatibility & Regression Risks

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **1. Widening `CourseStatus` enum** | Existing tests (`courses.test.tsx`, `CoursesListPage.tsx`) expect `draft \| published \| archived` tabs and badges. | Keep `"all" \| "draft" \| "published" \| "archived"` intact and add `"submitted"`, `"under_review"`, `"approved"`, `"rejected"` additively with fallback styling in `CourseStatusBadge.tsx`. |
| **2. Learner Top Bar & Profile Dropdown regressions** | Existing tests (`domain-navigation.test.tsx`, `learner-portal.test.tsx`) query LearnerTopBar labels/menus. | Keep `LearnerTopBar.tsx` primary nav row, `DomainCategoryBar`, and existing dropdown items working; place `Teach with HRX` and conditional `Switch to Instructor` cleanly inside the profile menu. |
| **3. JWT Portal Switch vs Refresh Blacklisting** | `BLACKLIST_AFTER_ROTATION=True` blacklists old refresh tokens when rotated. Switching Learner ↔ Instructor must not strand `sessionStorage` with an invalidated token. | `/api/v1/auth/switch-portal/` will mint a new `role`-claimed `access` + `refresh` pair and blacklist the previous `refresh` token atomically only after returning the new pair to the client. |
| **4. Demo Store vs Real PostgreSQL Split** | Super Admin pages currently fall back to `demoPlatformStore` when backend endpoints return `404`. If Instructor Portal mixes fake store data with PostgreSQL applications, approvals won't persist across sessions/portals. | Implement real PostgreSQL models and DRF endpoints for Instructor Applications, Instructor Profiles, Courses/Modules/Assessments/Assignments/Enrollments/AuditLogs first, and remove reliance on mock data for all new instructor & review workflows while preserving graceful existing Super Admin backward compatibility. |
| **5. Existing `accounts_user` Migration Compatibility** | Modifying `accounts.User` columns risks migration friction or breaking existing seeded accounts (`divyabongu09@gmail.com`, `demo.superadmin@hrxlms.com`, `demo.learner@hrxlms.com`). | **Do not alter `accounts_user` table columns at all.** Store all instructor onboarding and profile columns in new `apps.instructors` tables via `OneToOneField`/`ForeignKey` to `accounts.User`. |
| **6. Duplicate Pending Applications & File Uploads** | Concurrent submissions or invalid files (`.exe`, oversized PDFs/images) could break onboarding. | Enforce DB partial unique constraint on `status="pending"` per `applicant`, plus server-side MIME/extension/size validation (`<= 5 MB` photo, `<= 10 MB` resume/PDF). |

---

## 11. Recommended Phased Execution Plan (Awaiting Approval)

1. **Phase 2 — Backend Foundations & Models:** Add `apps.audit` `AuditLog`, `apps.instructors` (`InstructorApplication`, `InstructorProfile`), `apps.lms` shared LMS models (`Category`, `Course`, `CourseModule`, `MediaAsset`, `Enrollment`, `Assessment`, `QuestionBank`, `Assignment`, `AssignmentSubmission`, `Certificate`, `CourseQuestion`, `CourseAnnouncement`), media config, and additive migrations.
2. **Phase 3 — Backend Auth, Portal Switch & APIs:** Add `IsApprovedInstructor`, `IsCourseInstructorOwner`, `/api/v1/auth/switch-portal/`, Learner onboarding endpoints, Super Admin Instructor & Course Review APIs, and Instructor Portal CRUD/Analytics APIs with comprehensive DRF `APITestCase` coverage.
3. **Phase 4 — Frontend Auth Switch, Learner Onboarding & Super Admin Module:** Extend `AuthContext`, `ProtectedRoute`, `LearnerTopBar` (`Teach with HRX` + conditional `Switch to Instructor`), build `TeachWithHrxPage`, and add Super Admin `InstructorManagementPage` + Course Review UI.
4. **Phase 5 — Frontend Separate Instructor Portal (13 Modules + 5-Step Course Wizard):** Implement `InstructorLayout`, `InstructorTopBar` (`Switch to Learner`), all 13 modules, and 5-step Course Creation & Submission workflow.
5. **Phase 6 — End-to-End Verification:** Run Django `check` + `test` against PostgreSQL, Vitest + lint + `vite build`, and live Chromium verification across Learner Onboarding → Super Admin Approval → Portal Switching → Course Submission → Admin Publish → Security 403 boundary checks.
