# HRX LMS – Complete Frontend Functionality Gap Audit

**Audit Date:** December 17, 2026  
**Project Path:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin\frontend`  
**Audit Mode:** Strict Read-Only Code & Route Inspection (Zero code, backend, database, or migration changes made)  
**Scope:** Public Marketplace, Learner Portal (`/learn/*`), and Super Admin Portal (`/*`)

---

## 1. Executive Summary

The HRX LMS frontend already has a polished Deep Violet UI shell, horizontal top navigation across both portals, working JWT login/logout/refresh flows, 16 public/learner demo courses, and cross-portal assignment/question-bank state inside `demoPlatformStore.ts`. However, **before starting backend business implementation, significant frontend-only and demo-mode functionality gaps remain**.

Specifically:
1. **Fragmented Demo State (5 Separate Data Layers):** `SAMPLE_COURSES` (6 Super Admin courses), `DEMO_PUBLIC_COURSES` (16 Public/Learner courses), `SAMPLE_LEARNERS` (10 sample learners), `LearnerDemoContext` (isolated React state), `demoPlatformStore` (`useSyncExternalStore`), and component-local `useState` overrides (`CoursesListPage`, `LearnersListPage`, `CertificatesPage`, `SettingsPage`) are disconnected. Changes made by Super Admin do not persist across route switches or reflect in the Learner Portal.
2. **Dead-End Create/Edit Forms in Demo Mode:** All five standalone Admin creation/edit routes (`/courses/new`, `/courses/:id/edit`, `/categories/new`, `/categories/:id/edit`, `/modules-media/new`, `/modules-media/:id/edit`, `/learners/new`, `/enrollments/new`) call `404` backend endpoints with **no Demo Mode fallback**, blocking end-to-end admin CRUD when the business APIs are absent.
3. **Missing Commerce & Auth Recovery Flows:** Cart (`/learn/cart`), Checkout (`/learn/checkout`), coupon/promo code validation, Wishlist-to-Cart migration, Forgot Password (`/forgot-password`), Reset Password (`/reset-password`), Email Verification (`/verify-email`), Change Password, and dedicated Public Course Details (`/courses/:courseId` public equivalent) are completely absent.
4. **Hard-Disabled Admin Controls & Simulated Learner Actions:** Three core Super Admin toolbar actions (`Create Assessment`, `Export Ledger`, `Export CSV`) and all sample-mode module/category/enrollment edits (`Edit`, `Delete`, `Move Up/Down`, `Cancel`) are permanently disabled or hidden. In the Learner Portal, video playback is static text, `playbackSpeed`/`autoplayNextLesson` settings are ignored by the player, quiz `durationMinutes` is never enforced, assignments accept only plain-text filenames, and certificates download `.txt` stubs instead of printable/PDF output.

---

## 2. Summary Scorecard by Portal

| Area | Existing Routes | Functional Status in Current Demo Mode | Primary Blocking Gaps |
| :--- | :--- | :--- | :--- |
| **Public Marketplace** | `/welcome`, `/explore`, `/about`, `/contact`, `/privacy`, `/terms`, `/login`, `/learn/register` | **Partial** | `ExploreCoursesPage` ignores query param changes while mounted; no standalone public course detail page; Contact page has no inquiry form; Login lacks Forgot/Reset Password; Register falsely claims verification email was sent. |
| **Super Admin Portal** | `/`, `/courses/*`, `/categories/*`, `/modules-media/*`, `/learners/*`, `/enrollments/*`, `/orders-payments`, `/assessments`, `/question-banks`, `/assignments`, `/certificates`, `/reports`, `/audit-logs`, `/settings` | **Partial** | Standalone `/new` & `/edit` forms fail (`404`); `Create Assessment`, `Export Ledger`, `Export CSV`, and Module reorder/edit are disabled; TopNavBar notifications say `"Real-time Pending"`; Question Banks not linked to Assessments; residual `text-teal` tokens & wide tables in Admin detail/form pages. |
| **Learner Portal** | `/learn`, `/learn/explore`, `/learn/my-learning`, `/learn/wishlist`, `/learn/courses/:courseId`, `/learn/courses/:courseId/play`, `/learn/assignments`, `/learn/assessments`, `/learn/certificates`, `/learn/progress`, `/learn/activity`, `/learn/orders`, `/learn/notifications`, `/learn/profile`, `/learn/settings` | **Partial** | No Cart or Checkout (`Enroll Now` inserts immediate `"Paid"` order); Course Player video is simulated text and ignores saved settings; Quizzes lack countdown timer; Assignments lack `<input type="file">`; Certificates download `.txt`; Demo state resets on browser reload/login switch. |

---

## 3. Detailed Findings Across the 10 Audit Categories

### 3.1 Missing Frontend Pages and Features

| Priority | Missing Page / Feature | Expected Route / Location | Impact | Classification |
| :--- | :--- | :--- | :--- | :--- |
| **Critical** | **Shopping Cart & Checkout Flow** (`Cart`, `Checkout`, order summary, simulated demo payment confirmation) | `/learn/cart`, `/learn/checkout` (`LearnerTopBar.tsx`, `LearnerCourseDetailsPage.tsx`, `LearnerWishlistPage.tsx`) | Verified zero matches for `cart`, `checkout`, `coupon`, `promo` in `frontend/src/`. `Enroll Now` bypasses checkout and immediately writes a `"Paid"` `"Demo Corporate Wallet"` entry (`LearnerDemoContext.tsx:81-100`). | Frontend UI + Demo Checkout (Backend Payment Gateway later) |
| **Critical** | **Password Recovery & Account Verification Pages** (`Forgot Password`, `Reset Password`, `Verify Email`, `Change Password`) | `/forgot-password`, `/reset-password`, `/verify-email`, inside `/learn/profile` & `/learn/settings` | `LoginPage.tsx` has no "Forgot password?" recovery flow; learners cannot verify email despite `LearnerRegisterPage.tsx:93-95` instructing them to check their inbox; signed-in users cannot change password in UI. | Frontend UI + Backend Auth Endpoints |
| **High** | **Dedicated Public Course Details Page** | `/course/:courseId` or `/explore/:courseId` (`ExploreCoursesPage.tsx`, `LandingPage.tsx`) | Public visitors only get a `max-w-md` `SlideOverDrawer` (`ExploreCoursesPage.tsx:373`) with no syllabus breakdown, curriculum preview, or shareable URL route. | Frontend-Only (consumes public course API / `DEMO_PUBLIC_COURSES`) |
| **High** | **Assessment Builder & Question-Bank Wiring** | `/assessments` (`AssessmentsPage.tsx`) | Super Admin can build question banks in `QuestionBanksPage.tsx` (`demoPlatformStore`), but cannot create/edit assessments or attach question bank items to `AssessmentsPage.tsx` or `LearnerAssessmentsPage.tsx`. | Frontend Demo Mode + Backend Assessment API |
| **High** | **Rich Certificate Preview & PDF / Print Download** | `/learn/certificates` (`LearnerCertificatesPage.tsx`) & `/certificates` | Certificates download as raw `.txt` files (`LearnerCertificatesPage.tsx:48-54`) rather than a styled SVG/HTML printable certificate view or client-side print/PDF modal. | Frontend-Only (Demo PDF/Print) + Backend PDF Endpoint |
| **Medium** | **Contact / Enterprise Inquiry Form** | `/contact` (`frontend/src/pages/public/InfoPages.tsx:72-103`) | Renders only two static information cards (`Platform Support`, `Admin Provisioning`); visitors have no inquiry form, topic selector, or submission feedback. | Frontend-Only Demo Form + Optional Backend Ticket Endpoint |
| **Medium** | **Not Found (404) Page** | `*` fallback in `frontend/src/App.tsx:178` | Unknown URLs silently hit `<Route path="*" element={<Navigate to="/" replace />} />`, pushing unauthenticated visitors to `/login` instead of a clean 404 page with navigation back to `/welcome`. | Frontend-Only |
| **Medium** | **In-App Course Player Q&A / Lesson Notes / Subtitles** | `/learn/courses/:courseId/play` (`LearnerCoursePlayerPage.tsx`) | Player shows only lesson description text, completion button, and prev/next buttons; lacks lesson notes/bookmarks or downloadable resources attachment panel. | Frontend-Only (Demo) + Backend Notes API |

---

### 3.2 Disabled, Non-Functional & Placeholder Buttons

Every button below was verified directly in source code to be permanently `disabled`, conditionally hidden when in Sample/Demo mode, or bound to placeholder/no-op behavior:

1. **`Create Assessment` Button — Permanently Disabled**
   - **File & Line:** `frontend/src/pages/assessments/AssessmentsPage.tsx:135-144`
   - **Route:** `/assessments`
   - **Behavior:** `<Button size="sm" disabled title="Backend assessments API pending">`. Cannot create quizzes, configure pass thresholds, or publish assessments to `LearnerAssessmentsPage`.
   - **Recommended Fix:** Enable in Demo Mode backed by `demoPlatformStore` so created assessments include title, course, passing score, duration, and questions from `questionBanks`.

2. **`Export Ledger` Button — Permanently Disabled**
   - **File & Line:** `frontend/src/pages/orders/OrdersPaymentsPage.tsx:139-147`
   - **Route:** `/orders-payments`
   - **Behavior:** `<Button size="sm" variant="outline" disabled title="Backend export API pending">`.
   - **Recommended Fix:** Enable client-side RFC-4180 CSV download of the filtered transaction ledger (`orders`) with clear `"Sample Data Export"` filename prefix when `isSampleMode` is active.

3. **`Export CSV` Button — Permanently Disabled**
   - **File & Line:** `frontend/src/pages/reports/ReportsPage.tsx:212-220`
   - **Route:** `/reports`
   - **Behavior:** `<Button size="sm" variant="outline" disabled title="Backend export API pending">`.
   - **Recommended Fix:** Generate client-side CSV export matching the active `reportCategory` (`revenue`, `enrollments`, `courses`, `learners`) and `dateRange` (`7d`, `30d`, `90d`).

4. **Modules Reorder (`Move Up` / `Move Down`) & `Edit` / `Delete` Hidden in Sample Mode**
   - **File & Lines:** `frontend/src/pages/modules/ModulesListPage.tsx:742-765` and `:861`
   - **Route:** `/modules-media`
   - **Behavior:** Move Up/Down buttons pass `disabled={isSampleMode || ...}` and row `Edit`/`Delete` controls render `{!isSampleMode && ...}`. Administrators cannot reorder, edit, or remove modules in Demo Mode.
   - **Recommended Fix:** Route Demo Mode reorder/edit/delete mutations into `demoPlatformStore` so changes immediately update `LearnerCourseDetailsPage` and `LearnerCoursePlayerPage`.

5. **Categories `Edit` & `Delete` Replaced with Static Text `"Demo record"`**
   - **File & Lines:** `frontend/src/pages/categories/CategoriesListPage.tsx:599-600`
   - **Route:** `/categories`
   - **Behavior:** Renders muted text `"Demo record"` instead of functional Edit/Delete controls when `isSampleMode` is true.
   - **Recommended Fix:** Support Demo Mode category create/edit/delete in `demoPlatformStore`, updating course category dropdowns and `PublicLayout` / `ExploreMegaMenu` counts cleanly.

6. **Enrollments `Cancel` Action Hidden in Sample Mode**
   - **File & Line:** `frontend/src/pages/enrollments/EnrollmentsListPage.tsx:695`
   - **Route:** `/enrollments`
   - **Behavior:** Renders cancel action only when `!isSampleMode && enrollment.status !== "cancelled"`.
   - **Recommended Fix:** Support Demo Mode cancellation + status badge updates (`cancelled`) via `ConfirmDialog` synced with `demoPlatformStore` and audit logs.

7. **Super Admin Notifications Bell — Static Placeholder Popover**
   - **File & Lines:** `frontend/src/components/layout/TopNavBar.tsx:262-286`
   - **Route:** All Super Admin pages (`DashboardLayout`)
   - **Behavior:** Clicking the bell icon displays static badge `"Real-time Pending"` and `"No active platform alerts"`. Does not surface pending ungraded assignment submissions from `demoPlatformStore`, newly enrolled learners, or failed payments.
   - **Recommended Fix:** Compute live demo notifications from `demoPlatformStore.submissions` (submitted, ungraded) and `demoPlatformStore.auditLogs` with read/unread state and direct links to `/assignments` and `/audit-logs`.

---

### 3.3 Forms Validation, Submission & Save Behavior Gaps

1. **All 5 Standalone Admin Create/Edit Routes Dead-End on Missing `404` APIs**
   - **Files & Routes:**
     - `frontend/src/pages/courses/CourseCreatePage.tsx` (`/courses/new`) & `CourseEditPage.tsx` (`/courses/:courseId/edit`) -> `CourseForm.tsx`
     - `frontend/src/pages/categories/CategoryCreatePage.tsx` (`/categories/new`) & `CategoryEditPage.tsx` (`/categories/:categoryId/edit`) -> `CategoryForm.tsx`
     - `frontend/src/pages/modules/ModuleCreatePage.tsx` (`/modules-media/new`) & `ModuleEditPage.tsx` (`/modules-media/:moduleId/edit`) -> `ModuleForm.tsx`
     - `frontend/src/pages/learners/LearnerCreatePage.tsx` (`/learners/new`) -> `LearnerCreateForm.tsx`
     - `frontend/src/pages/enrollments/EnrollmentCreatePage.tsx` (`/enrollments/new`) -> `ManualEnrollmentForm.tsx`
   - **Issue:** Clicking `+ Add New Course` on `DashboardOverviewPage.tsx:559` or `CoursesListPage.tsx`, `+ Add Category`, `+ Add Module`, `+ Add Learner`, or `+ Enroll Learner` opens a form that strictly submits `POST`/`PATCH` requests to missing backend endpoints (`/api/v1/courses/`, `/api/v1/categories/`, etc.) and displays an API failure banner without saving to Demo Mode state.
   - **Fix:** Add explicit Demo Mode fallback persistence (when API returns `404` / unavailable) inside `create*` / `update*` wrappers or form handlers writing to `demoPlatformStore` with a clear `"Saved in Demo Mode"` notice.

2. **Ephemeral Component-Local Mutations Lost on Navigation**
   - **Files:**
     - `CoursesListPage.tsx` (Publish/Unpublish/Archive/Edit/Delete stored in local component `useState`)
     - `LearnersListPage.tsx` (Activate/Suspend stored in local component `useState`; missing `Deactivate`)
     - `CertificatesPage.tsx:67-70` (`extraIssued` & `statusOverrides` in local `useState`)
     - `SettingsPage.tsx:297-303` (`"Local preview edits only"`, resets every time admin navigates away from `/settings`)
   - **Issue:** Navigating to another tab or refreshing loses all changes, and `CourseDetailsPage` (`/courses/:id`) or `LearnerDetailsPage` (`/learners/:id`) never reflects edits made in the list view.
   - **Fix:** Lift all Demo Mode overrides/creations into `demoPlatformStore` (persisted optionally to `sessionStorage`/`localStorage` with a safe `"Reset Demo Workspace"` action).

3. **Learner Registration Misleads Users About Email Verification**
   - **File & Lines:** `frontend/src/pages/public/LearnerRegisterPage.tsx:93-95`
   - **Route:** `/learn/register`
   - **Issue:** On registration response, UI displays `"Please check your inbox for email verification before signing in"` even though no verification email workflow or `/verify-email` route exists.
   - **Fix:** Align the confirmation message with actual backend verification behavior, or implement `/verify-email` once backend token verification is added.

4. **Learner Assignment Submission Uses Plain Text Field Instead of Real File Upload**
   - **File & Lines:** `frontend/src/pages/learner/LearnerAssignmentsPage.tsx:62` & `:179-196`
   - **Route:** `/learn/assignments`
   - **Issue:** `attachmentName` is an editable text input defaulting to `"solution_notes.pdf"` rather than an `<input type="file">` with file size, MIME-type extension validation (`.pdf`, `.zip`, `.docx`), and clear file selection UI.
   - **Fix:** Replace or pair with an `<input type="file">` picker displaying selected filename and byte size (stored as safe client-side metadata in Demo Mode until multipart backend upload exists).

5. **Learner Profile Edits Cannot Update Name / Account Identity**
   - **File & Lines:** `frontend/src/pages/learner/LearnerProfilePage.tsx:120-166`
   - **Route:** `/learn/profile`
   - **Issue:** Full name, email, and role come read-only from `AuthContext.user`, while `headline`, `location`, `primaryTrack`, and `bio` live only in `LearnerDemoContext` and are discarded on reload or logout. Form also lacks client-side length/required validation (`headline` and `location` can be saved empty).

6. **Settings Validation Gaps (`SettingsPage.tsx` & `LearnerSettingsPage.tsx`)**
   - **Files:** `frontend/src/pages/settings/SettingsPage.tsx:245-303`, `frontend/src/pages/learner/LearnerSettingsPage.tsx:120-194`
   - **Issue:** `supportEmail` accepts invalid email syntax without error; `dailyGoalMinutes` and `weeklyHoursTarget` lack numeric clamping feedback beyond HTML attributes; Admin `SettingsPage` only has a Save button on the `general` tab (none on `catalog` or `notifications` toggle sections).

---

### 3.4 Navigation Links & Route Consistency Check

A full `Get-ChildItem -Recurse` sweep across all `.tsx` files checked every `to=`, `navigate(`, and `href=` target against `App.tsx`:

1. **`ExploreCoursesPage.tsx` Stale Query State Bug (`?search=`, `?category=`, `?sort=`)**
   - **File & Lines:** `frontend/src/pages/public/ExploreCoursesPage.tsx:33-49` vs `frontend/src/pages/learner/LearnerExploreCoursesPage.tsx:46-54`
   - **Issue:** `PublicLayout.tsx` (header search bar, category strip links `/explore?category=...`, and `ExploreMegaMenu.tsx`) navigates to `/explore?...`. Because `ExploreCoursesPage` initializes `useState(initialSearch)`, `useState(initialCategory)`, `useState(initialSort)` without a `key` wrapper or `useEffect` syncing from `searchParams`, **any search or category click while already on `/explore` changes the URL bar without updating the filtered courses on screen**. (`LearnerExploreCoursesPage` fixed this with `key={`${urlQuery}::${urlCategory}::${urlSort}`}`, but public `/explore` did not!)

2. **Full-Page Hash Reload Links (`<a href="/welcome#...">`) Inside SPA**
   - **Files & Lines:**
     - `frontend/src/components/landing/PublicLayout.tsx:83` & `:182` (`<a href="/welcome#categories">`)
     - `frontend/src/components/landing/PublicFooter.tsx:36, 41, 46` (`<a href="/welcome#trending">`, `#top-rated`, `#newly-added`)
   - **Issue:** Standard `<a>` tags cause a full browser page reload (dropping React state) instead of SPA navigation + smooth scroll-to-section.

3. **Broken Cross-Link Course ID Namespace Between Admin Modules / Question Banks / Enrollments and `/courses/:courseId`**
   - **Files:** `ModuleDetailsPage.tsx:145`, `ModulesListPage.tsx:692`, `EnrollmentDetailsPage.tsx:221`, `LearnerDetailsPage.tsx:330` -> `useCourseDetail.ts:28-33`
   - **Issue:** `useCourseDetail` falls back only to `getSampleCourseById(courseId)` (`sample-crs-*`, 6 courses). Any link or URL referencing `demo-crs-*` IDs (used in `demoPlatformStore` Assignments & Question Banks and `DEMO_PUBLIC_COURSES`) or a newly edited local course in `CoursesListPage` hits `404 Course Record Unavailable` on `/courses/:courseId` and `/courses/:courseId/edit`.

4. **Missing Course Edit / Create Navigation Targets in Sample Mode & Unhandled `*` Route**
   - **Files:** `App.tsx:178` (`*` redirects directly to `/` -> `/login` instead of a 404 screen); `DashboardOverviewPage.tsx:559` (`+ Add New Course` routes to `/courses/new`, which always fails `404` when backend catalog APIs are absent).

---

### 3.5 Simulated Features vs. Expected Frontend Actions

| Feature / File | What Currently Happens (Simulated Behavior) | Expected Frontend Behavior |
| :--- | :--- | :--- |
| **Course Video Player**<br>`LearnerCoursePlayerPage.tsx:152-176` | Clicking Play toggles boolean state and renders static banner `"Playing demo lesson stream (simulated video stage)"`. Ignores saved `preferences.playbackSpeed` (`1.0x`/`1.25x`/`1.5x`) and `preferences.autoplayNextLesson` from `LearnerSettingsPage`. | Render an interactive HTML5 `<video>` player (or sample open-licensed MP4/preview stage + chapter scrubbing, playback speed `rate` binding, timed progress bar, and auto-advance when `autoplayNextLesson` is enabled) plus embedded document/quiz preview for non-video lessons. |
| **Quiz / Assessment Runner**<br>`LearnerAssessmentsPage.tsx:155-205` | Shows `"${activeAssessment.durationMinutes} min"` in subtitle only; no countdown timer runs, no auto-submit warning on timeout, and available/upcoming/question set is completely static rather than reading Admin `AssessmentsPage` / `QuestionBanksPage`. | Implement live countdown timer in modal header when quiz starts, question navigation indicator, unanswered-question warning before submit, and dynamic sourcing from `demoPlatformStore`. |
| **Certificate Download**<br>`LearnerCertificatesPage.tsx:48-54` | Downloads a plain text string (`${cert.certificateCode}.txt`) via `Blob`. | Open a high-craft printable/SVG/HTML Certificate Preview modal with `window.print()` / `@media print` styling or client-side PNG/PDF canvas export alongside verification link copy. |
| **Enroll Now / Purchase**<br>`LearnerDemoContext.tsx:81-100` | Clicking `Enroll Now` creates an instant `"Paid"` `"Demo Corporate Wallet"` invoice (`ORD-DEMO-...`) with no cart, price breakdown, or payment step. | `Add to Cart` -> `/learn/cart` -> `/learn/checkout` (Demo Checkout confirmation clearly labelled *"Demo Payment Simulation — No real charge processed"*). |
| **Dashboard Range Filter on 2 Charts**<br>`DashboardOverviewPage.tsx` | Date range (`7d`, `30d`, `90d`) updates KPI/Trend charts, while `CoursePerformanceChart` & `LearnerActivityBarChart` do not recompute cleanly across all range selections when in sample mode. | Filter/recompute chart datasets consistently when switching `7d` / `30d` / `90d`. |

---

### 3.6 Inconsistent Demo Data Between Pages & Portals

Inspection of `frontend/src/data/` confirms **severe cross-portal data fragmentation**:

| Dataset File | Scope / Usage | Course Count & IDs | Learner / Financial Records | Sync Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `sampleData/catalog.ts` | Super Admin `Courses`, `Categories`, `Modules`, `Dashboard` | **6 courses**: `sample-crs-python-fullstack` (\$499), `sample-crs-java` (\$449), `sample-crs-react` (\$399), `sample-crs-django` (\$429), `sample-crs-aws` (\$549), `sample-crs-devops` (\$499) | N/A | Static read-only array + local `useState` inside `CoursesListPage` |
| `demoPublicCourses.ts` | Public `/welcome`, `/explore`, Learner `/learn/*`, Admin `Assignments` & `QuestionBanks` | **16 courses**: `demo-crs-python-masterclass` (\$89), `demo-crs-react-architecture` (\$119), `demo-crs-fullstack-django-react` (\$129), etc. | N/A | Static array (different titles, IDs, categories, and prices from `SAMPLE_COURSES`) |
| `sampleData/learners.ts` | Super Admin `Learners`, `Enrollments`, `Dashboard` | Uses `sample-crs-*` titles | **10 learners** (`sample-lrn-1..10`, e.g., Ananya Sharma). Does **not** include `demo.learner@hrxlms.com` | Static + local `useState` inside `LearnersListPage` (details page ignores edits) |
| `sampleData/operations.ts` | Super Admin `Orders`, `Certificates`, `Reports`, `Settings` | References `SAMPLE_COURSES` titles (\$429/\$549/\$499) | `ORD-2026-1048..1041`, `CERT-2026-8841..` | Static + local `useState` in `CertificatesPage` |
| `LearnerDemoContext.tsx` | All Learner Portal state (enrollments, wishlist, assessments, orders, certs, notifications, preferences) | Uses `demo-crs-*` (`DEMO_PUBLIC_COURSES`) | Only logged-in Demo Learner (`demo.learner@hrxlms.com`) | Ephemeral `useState` — lost on refresh; Admin never sees learner enrollments, orders, wishlist, or issued certificates! |
| `demoPlatformStore.ts` | Super Admin `Assignments`, `QuestionBanks`, `AuditLogs` + Learner `Assignments` | Uses `demo-crs-*` (`DEMO_PUBLIC_COURSES`) | Mentions `demo.learner@hrxlms.com` | Shared in-memory `useSyncExternalStore` (only partial cross-portal bridge; lost on browser refresh) |

**Concrete User-Visible Contradictions Today:**
- Super Admin `Courses` (`/courses`) manages **6 courses** (\$399–\$549), while Super Admin `Assignments` (`/assignments`) and `Question Banks` (`/question-banks`) use **16 completely different courses** (\$49–\$149 from `DEMO_PUBLIC_COURSES`), and `Public Marketplace` (`/welcome`, `/explore`) also shows the 16 courses!
- When a Learner enrolls in a course on `/learn/explore`, a `"Paid"` order (`ORD-DEMO-...`) is added to `/learn/orders`, **but Super Admin `/orders-payments`, `/enrollments`, `/learners`, and `/reports` do not see it**.
- When Super Admin issues or revokes a certificate in `/certificates`, **the Learner `/learn/certificates` page does not receive or reflect the revocation**.
- When Super Admin updates a course title/status in `/courses`, **Learner Explore and Public Landing remain unchanged**.

---

### 3.7 Missing Empty, Loading, Success & Error States

| Page / Component | State Gap Observed | Details |
| :--- | :--- | :--- |
| **Admin `CoursesListPage.tsx`, `LearnersListPage.tsx`, `CertificatesPage.tsx`, `AssignmentsPage.tsx`, `QuestionBanksPage.tsx`** | **Missing Toast / Success Confirmation Banner** | Publish, archive, delete, activate, suspend, certificate issue/revoke, and assignment grade actions silently update the row with no transient confirmation toast or status banner. |
| **Admin `AuditLogsPage.tsx`** (`lines 125-201`) & **`QuestionBanksPage.tsx`** | **No Loading / Error State Readiness** | Purely synchronous store readers with no API fallback hook pattern when audit/question-bank backend endpoints are introduced. Empty state exists only after search filtering. |
| **Admin `OrdersPaymentsPage.tsx` & `ReportsPage.tsx`** | **No Empty Filter Reset CTA Inside Table** | Filtering to zero matching rows shows minimal message without a 1-click `"Reset Filters"` action button in some views. |
| **Learner `LearnerProfilePage.tsx`** (`lines 105-169`) | **No Validation Error Display** | Empty headline/location submits silently without inline field error states; avatar upload/change is missing. |
| **Learner `LearnerAssignmentsPage.tsx`** (`line 214`) | **No Empty State When Assigned Course Has 0 Assignments + Missing Success Banner After Submission** | Submitting an assignment closes the modal (`setSubmitTarget(null)`) with zero visual toast/banner confirmation. |
| **Learner `LearnerAssessmentsPage.tsx`** | **Cannot Retake or Clear Filter Easily When Tab Filtered Empty** | Upcoming/completed tabs with 0 items lack tailored `EmptyState` with CTA to Explore Courses or Reset Filter. |

---

### 3.8 Broken Responsive Layouts, Horizontal Overflow & Residual Style Drift

1. **Fixed Minimum Width Tables (`min-w-[600px]` / `min-w-[640px]`) on Admin Detail Pages**
   - **Files & Lines:**
     - `frontend/src/pages/learners/LearnerDetailsPage.tsx:314` (`<table className="w-full min-w-[640px] text-left text-xs">`)
     - `frontend/src/pages/modules/ModuleDetailsPage.tsx:199` (`<table className="w-full min-w-[600px] text-left text-xs">`)
   - **Impact:** Unlike the modernized `DataTableShell` list tables (which use `block lg:table` responsive card stacks), these two detail-page tables force inner horizontal table scrolling on 390px–639px mobile screens instead of stacking cleanly.

2. **Residual Old-Theme `text-teal` Classes on Un-migrated Admin Detail / Create / Edit Pages**
   - **Verified Files & Lines:**
     - `CourseDetailsPage.tsx:103` (`<RefreshCw className="text-teal" />`)
     - `CourseCreatePage.tsx:21, 40`, `CourseEditPage.tsx:40, 62, 109`
     - `CategoryCreatePage.tsx:24, 42`, `CategoryEditPage.tsx:41, 59, 106`
     - `ModuleForm.tsx:330`, `ModuleCreatePage.tsx:25, 43`, `ModuleEditPage.tsx:43, 65, 112`, `ModuleDetailsPage.tsx:108, 140, 146, 159, 169, 230`
     - `LearnerCreatePage.tsx:26, 44`, `LearnerDetailsPage.tsx:182, 331`
     - `ManualEnrollmentForm.tsx:183, 200`, `EnrollmentCreatePage.tsx:34, 53`, `EnrollmentDetailsPage.tsx:117, 137, 150, 172, 193, 278`
   - **Impact:** Visual inconsistency against the Deep Violet (`#6D28D9`) theme across all Admin secondary create/edit/detail screens.

---

### 3.9 Missing Accessibility & Keyboard Interactions

1. **`Modal.tsx`, `ConfirmDialog.tsx`, and `SlideOverDrawer.tsx` Lack Focus Trapping & Focus Restoration**
   - **Files:** `frontend/src/components/shared/Modal.tsx:18-91`, `ConfirmDialog.tsx`, `SlideOverDrawer.tsx:14-74`
   - **Issue:** While all three handle `Escape` key press and set `role="dialog"` + `aria-modal="true"`, none move initial focus into the dialog on open, none trap `Tab` / `Shift+Tab` inside the modal overlay, and none restore focus to the triggering button upon closing. Screen-reader and keyboard-only users tab behind the backdrop into background page controls.

2. **`ExploreMegaMenu.tsx` Lacks Keyboard Arrow-Key Navigation**
   - **File:** `frontend/src/components/shared/ExploreMegaMenu.tsx:151-245`
   - **Issue:** Menu relies on mouse hover/click (`onMouseEnter`/`onClick`) for Column 1 category group switching; lacks `ArrowDown` / `ArrowUp` / `ArrowRight` / `ArrowLeft` roving focus across the 3 mega-menu columns and `Home`/`End` support.

3. **Data Charts Lack Keyboard Focus & Screen-Reader Data Access**
   - **File:** `frontend/src/pages/reports/ReportsPage.tsx:375-462` (and Dashboard SVG bar charts)
   - **Issue:** Interactive hover tooltips trigger only on `onMouseEnter` (`setHoveredIdx`). Keyboard users cannot tab onto chart bars to read period metrics, and SVGs lack a screen-reader `<figcaption>` or hidden summary table fallback.

4. **Header/Menu Focus Outlines & ARIA `aria-haspopup` / `aria-controls`**
   - **Files:** `TopNavBar.tsx`, `LearnerTopBar.tsx`
   - **Issue:** Dropdown triggers (`More`, `Notifications`, `Profile`) use `aria-expanded` but lack `aria-controls`, `role="menu"` / `role="menuitem"` semantics, and arrow-key menu traversal.

---

## 4. End-to-End Verification of All 13 User Workflows

Every required workflow was traced file-by-file across existing routes, state stores, and handlers:

| # | End-to-End Workflow | Verdict | Observed Step-by-Step Trace & Exact Failure Points |
| :- | :--- | :--- | :--- |
| **1** | **Public Landing → Explore → Course Details** | **Partial** | `/welcome` (`LandingPage.tsx`) renders 5 sections with 16 `DEMO_PUBLIC_COURSES` and opens a `SlideOverDrawer` (`Explore` also opens `SlideOverDrawer`). Clicking `Explore` link (`ExploreCoursesPage.tsx`) works initially, **but** searching or clicking categories from `PublicLayout` while already on `/explore` fails to update `ExploreCoursesPage` filters (`useState` without `key`/sync), and there is **no dedicated public Course Details route** (unlike Learner `/learn/courses/:courseId`). |
| **2** | **Explore → Add to Cart → Cart → Checkout UI** | **Missing** | Zero Cart (`0` matches for `cart`), zero Checkout (`0` matches for `checkout`), zero Coupon/Promo UI across `frontend/src/`. `Enroll Now` creates an immediate `"Paid"` record in `LearnerDemoContext` bypassing Cart and Checkout entirely. |
| **3** | **Learner Registration / Login → Dashboard** | **Partial** | `/login` (`LoginPage.tsx`) works end-to-end with JWT + role check (`ProtectedRoute.tsx` -> `/learn`). `/learn/register` (`LearnerRegisterPage.tsx`) submits to `/api/v1/learner/auth/register/`, but claims an email verification inbox step (`lines 93-95`) when `/verify-email` and Forgot/Reset Password do not exist. |
| **4** | **Course Enrollment → Course Player → Lesson Completion → Progress** | **Partial** | Enrolling in `LearnerExploreCoursesPage` updates `LearnerMyLearningPage` and opens `/learn/courses/:id/play` (`LearnerCoursePlayerPage`). Manual `Mark Lesson Complete` updates progress bar and `LearnerProgressPage`. However: video player is static simulated text (`line 152-176`), saved `playbackSpeed`/`autoplayNextLesson` are ignored, and progress resets if the learner refreshes the page or checks from Super Admin `/enrollments`. |
| **5** | **Assessment Creation → Learner Attempt → Results** | **Broken** | Broken end-to-end: Super Admin `Create Assessment` on `/assessments` is permanently `disabled` (`AssessmentsPage.tsx:135-144`). `QuestionBanksPage` allows creating banks in `demoPlatformStore`, but they are disconnected from `/assessments` and `/learn/assessments`. Learner can take the 3 static demo quizzes in `LearnerAssessmentsPage` and see results, **but** `durationMinutes` timer never runs and Super Admin cannot create new ones or view learner attempt scores. |
| **6** | **Assignment Creation → Learner Submission → Super Admin Grading → Feedback** | **Partial (Best Connected)** | Works end-to-end inside `demoPlatformStore`! Super Admin creates assignment (`AssignmentsPage`), Learner submits on `/learn/assignments` (`LearnerAssignmentsPage`), Super Admin grades + enters feedback (`AssignmentsPage`), and Learner sees grade + feedback. **Gaps:** Learner submission uses a plain-text filename (`attachmentName`) instead of real `<input type="file">`, courses use `DEMO_PUBLIC_COURSES` instead of Admin `CoursesListPage`, and state vanishes on browser reload. |
| **7** | **Certificate Issuance → Learner Certificate Preview / Download** | **Broken Cross-Portal** | Disconnected & incomplete: Super Admin issuing/revoking a certificate in `CertificatesPage` saves only in local `useState` (`extraIssued`/`statusOverrides`) and **never reaches `LearnerCertificatesPage`**. Meanwhile `LearnerCertificatesPage` downloads `.txt` stubs (`line 48-54`) rather than a formatted preview/print/PDF certificate. |
| **8** | **Wishlist → Move to Cart** | **Missing (Move to Cart)** | `LearnerWishlistPage` lets learners save/remove wishlist items and click `Enroll Now` (immediate enrollment), **but** has no `Move to Cart` or Cart integration. |
| **9** | **Learner Profile → Settings → Save Changes** | **Partial** | `LearnerProfilePage` edits local demo bio/headline/location/track only (cannot update account identity/name/password, no validation errors). `LearnerSettingsPage` saves `playbackSpeed`, `autoplayNextLesson`, `dailyGoalMinutes`, and notifications in `LearnerDemoContext`, **but** `CoursePlayer` ignores `playbackSpeed` & `autoplayNextLesson`, and both pages lose edits on page refresh. |
| **10** | **Super Admin Course Creation → Edit → Publish → Archive** | **Broken (Create Route) / Partial (List Modal)** | Clicking `+ Add New Course` navigates to `/courses/new` (`CourseCreatePage.tsx`) which hits missing `404` API and fails with no Demo Mode fallback. Inside `CoursesListPage`, quick-edit modal and `Publish`/`Unpublish`/`Archive` work **only inside local component state** — changes vanish on navigation, `/courses/:id` ignores them, and Learner/Public catalogs never see newly published or archived courses. |
| **11** | **Learner Management → Activate / Suspend** | **Partial** | `LearnersListPage` lets Admin toggle `Activate` and `Suspend` on sample learners in local `useState`, **but**: (a) changes vanish when navigating away, (b) `LearnerDetailsPage` does not reflect list-page status overrides, (c) `/learners/new` fails (`404`), (d) `Deactivate` action button is missing, and (e) suspending `demo.learner@hrxlms.com` is impossible because `demo.learner@hrxlms.com` does not exist in `SAMPLE_LEARNERS`. |
| **12** | **Reports → Filters → CSV Export** | **Broken (Export)** | `ReportsPage` tabs (`Revenue`, `Enrollments`, `Course Performance`, `Learner Completion`), date ranges (`7d`/`30d`/`90d`), search, and course filters update the view/charts, **but** the `Export CSV` button is permanently `disabled` (`ReportsPage.tsx:212-220`), so CSV export cannot run. |
| **13** | **Notifications → Read / Unread Actions** | **Partial (Learner) / Missing (Admin)** | **Learner Portal:** `LearnerTopBar` bell + `LearnerNotificationsPage` support `Mark Read` and `Mark All Read` cleanly in `LearnerDemoContext`, **but** lack `Mark as Unread`, delete/dismiss, and real triggers from Admin actions (e.g. assignment graded / certificate issued). **Super Admin Portal:** `TopNavBar` bell shows only static `"Real-time Pending"` placeholder (`TopNavBar.tsx:272-284`). |

---

## 5. Frontend-Only vs. Backend-Dependent Classification & Demo-Mode Completion Plan

Before touching Django/PostgreSQL business models, all items below can be completed cleanly on the frontend while keeping API contracts intact:

### Tier 1 — Critical (Complete First Before Starting Backend Work)
1. **Unify Frontend Demo State into `demoPlatformStore.ts` (+ optional `localStorage` persistence + Reset button)**
   - **Files:** `frontend/src/data/demoPlatformStore.ts`, `sampleData/*`, `demoPublicCourses.ts`, `LearnerDemoContext.tsx`, `CoursesListPage.tsx`, `CategoriesListPage.tsx`, `ModulesListPage.tsx`, `LearnersListPage.tsx`, `EnrollmentsListPage.tsx`, `CertificatesPage.tsx`, `SettingsPage.tsx`
   - **Fix:** Use one canonical catalog + learner + enrollment + order + certificate + assessment dataset in `demoPlatformStore` for Demo Mode so Super Admin course/module/learner/certificate/assessment changes dynamically flow into the Public Marketplace and Learner Portal (clearly flagged as Demo Mode, never sent to PostgreSQL).
2. **Add Demo-Mode Fallback Handlers to All Standalone Admin Create/Edit Routes (`/courses/new`, `/categories/new`, `/modules-media/new`, `/learners/new`, `/enrollments/new` + `/edit` + `use*Detail` hooks)**
   - **Files:** `CourseCreatePage.tsx`, `CourseEditPage.tsx`, `CategoryCreatePage.tsx`, `CategoryEditPage.tsx`, `ModuleCreatePage.tsx`, `ModuleEditPage.tsx`, `LearnerCreatePage.tsx`, `EnrollmentCreatePage.tsx`, `useCourseDetail.ts`, `useCategoryDetail.ts`, `useModuleDetail.ts`, `useLearnerDetail.ts`, `useEnrollmentDetail.ts`
   - **Fix:** On `404` / unavailable API, allow reading/mutating the record in `demoPlatformStore` instead of failing on a dead-end warning banner.
3. **Implement Shopping Cart, Checkout & Wishlist `Move to Cart` (Demo Commerce Flow)**
   - **Routes & Files:** Add `/learn/cart` (`LearnerCartPage.tsx`), `/learn/checkout` (`LearnerCheckoutPage.tsx`), header Cart badge in `LearnerTopBar.tsx`, update `LearnerWishlistPage.tsx`, `LearnerExploreCoursesPage.tsx`, `LearnerCourseDetailsPage.tsx`, and `LearnerDemoContext.tsx`.
   - **Classification:** Frontend UI + safe Demo Checkout simulation (labeled `"Demo Checkout Preview — no real transaction processed"`), later wired to backend Stripe/Razorpay payment APIs.

### Tier 2 — High Priority
4. **Enable `Create Assessment` + Wire `QuestionBanksPage` to `AssessmentsPage` & `LearnerAssessmentsPage` + Add Quiz Timer**
   - **Files:** `AssessmentsPage.tsx`, `QuestionBanksPage.tsx`, `LearnerAssessmentsPage.tsx`, `demoPlatformStore.ts`
   - **Fix:** Remove `disabled` on `Create Assessment` (`AssessmentsPage.tsx:135-144`); build quiz composer picking questions from `questionBanks`; add live countdown timer (`durationMinutes`) in `LearnerAssessmentsPage`.
5. **Enable `Export CSV` (`ReportsPage.tsx:212-220`) and `Export Ledger` (`OrdersPaymentsPage.tsx:139-147`)**
   - **Classification:** Pure Frontend (client-side CSV generation over currently filtered records).
6. **Enable Demo Mode Actions on `CategoriesListPage`, `ModulesListPage` (Reorder/Edit/Delete), and `EnrollmentsListPage` (Cancel)**
   - **Files:** `CategoriesListPage.tsx:599`, `ModulesListPage.tsx:742-765, 861`, `EnrollmentsListPage.tsx:695`
7. **Fix `ExploreCoursesPage` Query Param Reactivity & Add Dedicated Public Course Details Route + Fix `#` Anchor Links**
   - **Files:** `ExploreCoursesPage.tsx:33-49`, `App.tsx`, `PublicLayout.tsx:83, 182`, `PublicFooter.tsx:36, 41, 46`
   - **Fix:** Sync `search`/`category`/`sort` from `useSearchParams` (like `LearnerExploreCoursesPage`), add `/explore/:courseId` public course details page, and convert full-reload `href="/welcome#..."` links to SPA navigation + scroll-into-view.
8. **Upgrade `LearnerCoursePlayerPage`, `LearnerAssignmentsPage` File Picker, and `LearnerCertificatesPage` Printable Preview**
   - **Files:** `LearnerCoursePlayerPage.tsx:152-176`, `LearnerAssignmentsPage.tsx:62, 179`, `LearnerCertificatesPage.tsx:48-54`
   - **Fix:** Wire saved `playbackSpeed` & `autoplayNextLesson` and real media/timer playback simulation; use `<input type="file">` with extension/size validation on assignments; render a printable Certificate Preview modal (`window.print()`) instead of `.txt` stub download.
9. **Add Auth Recovery UI (`/forgot-password`, `/reset-password`, `/verify-email`, Password Change UI)**
   - **Classification:** Frontend UI built cleanly first, marked `"Awaiting Backend Auth Endpoint"` until Django password-reset email tokens are implemented; fix misleading verification notice on `LearnerRegisterPage.tsx:93-95`.

### Tier 3 — Medium & Low Priority (UX, Accessibility & Polish)
10. **Populate `TopNavBar` Super Admin Notifications & Support Unread Toggle in `LearnerNotificationsPage`**
    - **Files:** `TopNavBar.tsx:262-286`, `LearnerNotificationsPage.tsx`
11. **Add Consistent Success Toasts, Empty Filter Reset CTAs, and `ContactPage` Inquiry Form**
    - **Files:** Global `Toast` provider or inline status banners across Admin CRUD pages & `LearnerAssignmentsPage`, `InfoPages.tsx:72-103`
12. **Add Missing `404 Not Found` Page (`App.tsx:178`)**
13. **Fix Accessibility & Responsive Table Overflow + Legacy `text-teal` Drift**
    - **Modal/Drawer Focus Management:** Add focus trap, initial focus, and focus restoration in `Modal.tsx` and `SlideOverDrawer.tsx`.
    - **Mega-Menu Keyboard Navigation:** Add Arrow/Home/End keyboard navigation in `ExploreMegaMenu.tsx` and header dropdown menus.
    - **Responsive Tables:** Replace `min-w-[640px]` (`LearnerDetailsPage.tsx:314`) and `min-w-[600px]` (`ModuleDetailsPage.tsx:199`) with responsive `block lg:table` stacks.
    - **Theme Cleanup:** Replace remaining `text-teal` classes across Admin `Create`, `Edit`, and `Details` pages (`Course*`, `Category*`, `Module*`, `Learner*`, `Enrollment*`) with Deep Violet `#6D28D9`.
