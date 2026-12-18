# HRX LMS — Missing Features & Improvement Recommendations Report

**Audit Date:** December 17, 2026  
**Workspace Audited:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin`  
**Scope:** Complete read-only audit of Frontend (`frontend/src/`), Backend (`backend/`), PostgreSQL Schema/Migrations, Authentication, and User Workflows  
**Architecture Rule Preserved:** Strictly **Two Portals** (**Super Admin Portal** + **Learner Portal**) plus the Public Marketplace — no Instructor, Teacher, or Organization Admin portals.

---

## Executive Summary

HRX LMS currently has a **polished, responsive two-portal React/TypeScript frontend UI** and a **production-structured Django + DRF + PostgreSQL JWT authentication core**, but almost all **LMS business domain data currently lives only in frontend demo/sample memory (`sampleData/*`, `demoPlatformStore.ts`, `LearnerDemoContext.tsx`)**.

### Current Backend Support Reality (`backend/`)
- **Implemented Apps & Endpoints:**
  - `apps.core` (`GET /api/v1/health/`): Live API + PostgreSQL readiness check (`SELECT 1`).
  - `apps.accounts` (`/api/v1/auth/*` and `/api/v1/learner/auth/*`): Custom `User` model (`UUID`, `email`, `full_name`, `is_active`, `is_staff`, `is_super_admin`, `is_superuser`), JWT login, rotated + blacklisted refresh tokens (`SimpleJWT`), logout, current-user profile (`GET /me/`), and public Learner self-registration (`POST /api/v1/learner/auth/register/`).
  - `apps.audit` and `apps.organizations`: Empty skeleton apps (`models.py` docstrings only, empty `urlpatterns = []`).
- **PostgreSQL Tables Existing Today:** `accounts_user`, `token_blacklist_*`, and Django auth/session/admin metadata only. **No LMS tables exist yet** for courses, categories, modules, media, enrollments, carts, orders, payments, assessments, question banks, assignments, submissions, certificates, notifications, wishlists, reviews, or audit logs.

---

## Part 1 — Capability Status Matrix Across All 15 Functional Areas

| # | Area | Overall Status | Summary of Observed Implementation & Key Gaps |
|---|---|---|---|
| 1 | **Public Landing Page** | **Partially Implemented** | Marketplace sections, hero search, categories, starter tracks, legal/info pages (`/about`, `/contact`, `/privacy`, `/terms`), and course preview drawer work on demo data. **Missing:** Public backend catalog API (`404`), public shareable course detail pages, working `/contact` form submission, and real catalog reviews. |
| 2 | **Course Discovery & Search** | **Partially Implemented** | Category pills, search, level/price/sort filters, 3-column `ExploreMegaMenu`, and `Trending`/`Top-Ranked`/`Recommended` carousels exist on frontend demo data. **Missing:** Backend search/pagination API, search autocomplete, rating/duration facets, and learner course reviews/ratings. |
| 3 | **Shopping Cart & Checkout** | **Missing** | **Zero implementation.** No cart state, cart route (`/learn/cart`), promo/coupon system, order summary/tax calculation, or payment gateway checkout. Clicking `Enroll Now` on paid demo courses immediately enrolls with a synthetic `"Paid"` record. |
| 4 | **Learner Dashboard** | **Partially Implemented** | Above-the-fold 6 KPI cards, `Continue Learning` & discovery carousels, study charts, and upcoming task cards work interactively in `LearnerDemoContext`. **Missing:** Persistent backend hydration (`/api/v1/learner/dashboard/`), daily/weekly streak & goal progress sync, and resume-from-timestamp deep links. |
| 5 | **Course Player & Learning Progress** | **Partially Implemented / Broken Playback** | Theater layout, curriculum sidebar, prev/next lesson navigation, and `Mark Lesson Complete` work. **Broken/Partial:** Play button only toggles simulated text (`"simulated video stage"`) — no `<video>`/HLS/PDF media rendering, `LearnerSettingsPage` playback speed preference (`1.0x/1.25x/1.5x`) does nothing in the player, and no Lesson Q&A or personal Notes/Bookmarks exist. |
| 6 | **Assessments & Question Banks** | **Partially Implemented** | Interactive MCQ quiz runner works in `/learn/assessments`, and `/question-banks` supports local bank/item authoring. **Broken/Partial:** Super Admin `"Create Assessment"` button is disabled (`AssessmentsPage.tsx:138`), Question Banks are not wired to Assessments or Learner quizzes, no countdown timer auto-submit, and zero backend persistence. |
| 7 | **Assignments & Grading** | **Partially Implemented** | Cross-portal sync works in-session via `demoPlatformStore` (create/edit/delete, learner text submit, Super Admin grade & feedback). **Missing:** Actual file upload (`<input type="file">` + cloud/media storage), due-date lock/late flags, rubrics, resubmission flow, and PostgreSQL persistence. |
| 8 | **Certificates** | **Partially Implemented** | Super Admin Issue/Verify/Revoke UI and Learner certificate preview + ID lookup exist in demo state. **Partial/Missing:** Learner download saves plain `.txt` instead of PDF (`LearnerCertificatesPage.tsx:48-54`), Credential Templates tab is read-only, and there is no public unauthenticated verification page (`/verify/:code`) backed by PostgreSQL. |
| 9 | **Notifications** | **Partially Implemented / Broken Admin Bell** | Learner bell + `/learn/notifications` filter & mark-read work locally. **Broken/Missing:** Super Admin notification bell (`TopNavBar.tsx:262-286`) is a static `"Real-time Pending"` placeholder; no real-time/backend notification persistence, no email delivery (`SMTP`), and no admin broadcast announcements. |
| 10 | **Wishlist & Purchase History** | **Partially Implemented** | Demo Wishlist add/remove/enroll and Purchase History receipt modal work in memory. **Missing:** Backend persistence, `"Move to Cart"` checkout flow, downloadable PDF tax invoices, and learner refund request flow. |
| 11 | **Super Admin Dashboard** | **Partially Implemented** | Compact single-row 6 KPIs above the fold, 4 charts, 4 activity tables, and `7d/30d/90d` date toggle render cleanly on sample data (`404` fallback). **Missing/Partial:** Backend summary/analytics APIs (`404`), and `Course Performance` + `Learner Activity` charts do not update when switching `7d / 30d / 90d`. |
| 12 | **Course & Learner Management** | **Partially Implemented** | Complete frontend API clients and Create/Edit/Details UI exist alongside Demo Course Edit/Publish/Archive/Delete and Demo Learner Activate/Suspend. **Missing:** All backend CRUD models/endpoints (`404`), real video/PDF file upload (`ModuleForm.tsx` accepts URLs only), Demo Mode ordering/editing on Modules & Categories (`disabled={isSampleMode}` on module reorder arrows), and bulk CSV actions. |
| 13 | **Payments & Reports** | **Partially Implemented / Broken Exports** | Orders ledger + drawer, 5-tab Reports charts/tables, Audit Logs, and Settings UI exist visually. **Broken/Missing:** `"Export Ledger"` (`OrdersPaymentsPage.tsx:142`) and `"Export CSV"` (`ReportsPage.tsx:215`) are disabled (`disabled`); no refund execution, tax/invoice generation, persistent Settings, or backend Audit Log API (`apps/audit` empty). |
| 14 | **Security, Authentication & Permissions** | **Partially Implemented / Misleading Verification** | Role-isolated Super Admin & Learner JWT auth, token rotation/blacklisting, and hidden demo passwords are solid. **Not Working Correctly / Missing:** `LearnerRegisterPage.tsx:94` tells learners to *"check your inbox for email verification"*, but `LearnerRegisterSerializer` activates accounts immediately with no email sent; missing **Forgot/Reset Password**, **Change Password**, **Profile PATCH API**, and **API Rate Limiting/Throttling**. |
| 15 | **Responsive UI & Accessibility** | **Partially Implemented** | Zero sidebars, single-DOM `block lg:table` mobile/tablet cards (`0` overflow at `390x844` and `768x1024`), and semantic `role="progressbar"` exist. **Missing:** Focus trapping inside `Modal.tsx` and `SlideOverDrawer.tsx`, keyboard navigation in `ExploreMegaMenu` and SVG charts, skip-to-content link, and `aria-live` filter/toast regions. |

---

## Part 2 — Detailed Missing Features & Improvement Recommendations

### 1. Public Landing Page

1. **Public Backend Catalog & Trending API**
   - **Purpose:** Serve real published courses, active categories, ratings, and curated tracks dynamically to unauthenticated visitors.
   - **Why it is needed:** Currently `GET /api/v1/courses/` and `GET /api/v1/categories/` return `404`, forcing `/` and `/explore` onto hardcoded frontend `DEMO_PUBLIC_COURSES`.
   - **Portal / Page:** Public Marketplace (`/`, `/welcome`, `/explore`) + Backend (`apps/catalog`)
   - **Priority:** **Critical**
   - **Existing Backend Support:** No (`apps/catalog` does not exist yet).
   - **Estimated Complexity:** High

2. **Public Shareable Course Details Route (`/courses/preview/:courseId`)**
   - **Purpose:** Provide a dedicated public URL displaying full curriculum outline, learning outcomes, duration, pricing, reviews, and `Enroll / Add to Cart` CTA instead of only a slide-over drawer.
   - **Why it is needed:** Udemy-grade marketplaces require shareable, bookmarkable, SEO-friendly course landing pages before users create an account.
   - **Portal / Page:** Public Marketplace (`LandingPage.tsx`, `ExploreCoursesPage.tsx`)
   - **Priority:** **High**
   - **Existing Backend Support:** No (requires public course detail + syllabus endpoint).
   - **Estimated Complexity:** Medium

3. **Functional Contact Form Submission (`POST /api/v1/public/contact/`)**
   - **Purpose:** Persist and route public inquiries submitted on `/contact` to Super Admin notifications/audit logs.
   - **Why it is needed:** `/contact` (`InfoPages.tsx`) provides static info/UI without live backend inquiry persistence.
   - **Portal / Page:** Public Marketplace (`/contact`) & Super Admin Portal
   - **Priority:** **Low**
   - **Existing Backend Support:** No (`apps/core` only exposes `/api/v1/health/`).
   - **Estimated Complexity:** Low

---

### 2. Course Discovery and Search

4. **Backend Full-Text Search, Multi-Facet Filters & Pagination**
   - **Purpose:** Support PostgreSQL-backed search across course title/description/tags alongside Level, Price Tier, Duration Bucket, Minimum Rating, and Category filters with real pagination.
   - **Why it is needed:** Client-side filtering over 16 demo cards will not scale once real catalog inventory exceeds a single page.
   - **Portal / Page:** Public Marketplace (`/explore`) & Learner Portal (`/learn/explore`)
   - **Priority:** **Critical**
   - **Existing Backend Support:** No (no course/category models exist).
   - **Estimated Complexity:** High

5. **Search Autocomplete & Popular Query Suggestions**
   - **Purpose:** Show instant dropdown matches for matching courses, categories, and skills as the user types in the top search bar.
   - **Why it is needed:** Core Udemy discovery UX that reduces zero-result searches and accelerates course lookup.
   - **Portal / Page:** Public Header & Learner Top Bar (`/learn/*`)
   - **Priority:** **Medium**
   - **Existing Backend Support:** No.
   - **Estimated Complexity:** Medium

6. **Verified Learner Course Ratings & Written Reviews**
   - **Purpose:** Allow enrolled learners to submit 1–5 star ratings and written reviews, computing real average ratings/review counts displayed on cards and Course Details.
   - **Why it is needed:** Current ratings (`4.9 (310)`) exist only in static demo objects (`DEMO_PUBLIC_COURSES`) and cannot be authored by learners or moderated by Super Admin.
   - **Portal / Page:** Learner Portal (`/learn/courses/:id`, `/learn/courses/:id/play`) & Super Admin Portal (`/courses/:id`)
   - **Priority:** **High**
   - **Existing Backend Support:** No.
   - **Estimated Complexity:** Medium

---

### 3. Shopping Cart and Checkout

7. **Persistent Shopping Cart (`Cart` Drawer & `/learn/cart` Page)**
   - **Purpose:** Let learners add multiple paid courses from Explore, Course Details, or Wishlist into a cart, inspect line items/subtotals, remove items, or save for later.
   - **Why it is needed:** Entirely missing from the application; required for Udemy-style multi-course purchasing instead of bypassing payment on `Enroll Now`.
   - **Portal / Page:** Learner Portal (`/learn/cart`, `LearnerTopBar.tsx`, `LearnerExploreCoursesPage.tsx`, `LearnerWishlistPage.tsx`)
   - **Priority:** **Critical**
   - **Existing Backend Support:** No.
   - **Estimated Complexity:** High

8. **Checkout Flow, Promo Coupons & Payment Gateway Integration**
   - **Purpose:** Support `/learn/checkout` with billing summary, tax/discount coupon redemption (`Coupon` model), payment gateway integration (e.g., Stripe / Razorpay Checkout + verified webhooks), and transactional order-to-enrollment provisioning.
   - **Why it is needed:** Paid courses currently grant immediate free `"Demo Corporate Wallet"` access (`LearnerDemoContext.tsx:86-99`) without payment verification.
   - **Portal / Page:** Learner Portal (`/learn/checkout`) & Super Admin Portal (`/orders-payments`)
   - **Priority:** **Critical**
   - **Existing Backend Support:** No.
   - **Estimated Complexity:** High

---

### 4. Learner Dashboard

9. **Backend Learner Dashboard Summary & Persistent Progress Sync**
   - **Purpose:** Hydrate `Enrolled Courses`, `In Progress`, `Completed`, `Learning Hours`, `Avg Score`, `Certificates Earned`, and weekly activity charts from PostgreSQL (`GET /api/v1/learner/dashboard/`).
   - **Why it is needed:** Currently `LearnerDashboardPage.tsx` reads ephemeral in-memory `LearnerDemoContext` state; refreshing resets enrollments, completions, and quiz scores.
   - **Portal / Page:** Learner Portal (`/learn`)
   - **Priority:** **Critical**
   - **Existing Backend Support:** No.
   - **Estimated Complexity:** High

10. **Active Study Goal & Learning Streak Widget**
    - **Purpose:** Surface the learner's configured daily minute goal and weekly hour target (from `/learn/settings`) as a live progress ring/streak counter on `/learn`.
    - **Why it is needed:** `LearnerSettingsPage` lets users edit `dailyGoalMinutes` and `weeklyHoursTarget`, but those values are never tracked against actual study activity on the Dashboard.
    - **Portal / Page:** Learner Dashboard (`/learn`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Low

---

### 5. Course Player and Learning Progress

11. **Real Video, Stream & Document Media Player (with Playback Speed & Resume)**
    - **Purpose:** Replace the simulated placeholder div (`LearnerCoursePlayerPage.tsx:152-176`) with an actual `<video>` / HLS / embed player supporting play/pause, scrubbing, timestamps, fullscreen, picture-in-picture, downloadable PDF/code resources, and applying the learner's `playbackSpeed` & `autoplayNextLesson` settings.
    - **Why it is needed:** Currently clicking Play only toggles `"Playing demo lesson stream (simulated video stage)"` and ignores playback speed settings; learners cannot watch real course content or read PDFs.
    - **Portal / Page:** Learner Course Player (`/learn/courses/:courseId/play`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No (requires media asset URLs/signed streaming URLs + `LessonProgress.last_position_seconds`).
    - **Estimated Complexity:** High

12. **In-Player Lesson Notes, Bookmarks & Q&A Discussions**
    - **Purpose:** Add tabs below the video stage for timestamped personal lesson notes/bookmarks and course Q&A threads where learners ask questions and Super Admin can reply/pin answers.
    - **Why it is needed:** Key Udemy Course Player engagement features that keep learners inside the learning workspace.
    - **Portal / Page:** Learner Course Player (`/learn/courses/:courseId/play`) & Super Admin Course Details (`/courses/:id`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

13. **Video Watch-Threshold Auto-Completion (`>= 90%` Watched)**
    - **Purpose:** Track real lesson watch time and automatically mark video lessons complete once a configured percentage is watched, rather than relying solely on manual checkbox toggles.
    - **Why it is needed:** Prevents accidental or trivial completion manipulation before certificate eligibility checks.
    - **Portal / Page:** Learner Course Player (`/learn/courses/:courseId/play`) & Progress (`/learn/progress`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

---

### 6. Assessments and Question Banks

14. **Functional Super Admin Assessment Builder (Linked to Question Banks)**
    - **Purpose:** Enable the currently disabled `Create Assessment` CTA (`AssessmentsPage.tsx:138`) with full Create/Edit/Publish/Archive workflows, letting Super Admin attach questions directly from `/question-banks`, set passing percentage, time limit, max attempts, and push live assessments to learners.
    - **Why it is needed:** Right now Super Admin cannot create/edit assessments, and `/question-banks` is disconnected from both `AssessmentsPage` and `LearnerAssessmentsPage`.
    - **Portal / Page:** Super Admin Portal (`/assessments`, `/question-banks`) & Learner Portal (`/learn/assessments`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** High

15. **Enforced Countdown Timer, Randomized Pool & Question Explanations**
    - **Purpose:** Run a live countdown timer during quiz attempts with auto-submit on expiration, randomize question/option order from a bank, support multi-select/true-false questions, and show per-question explanations in `View Results`.
    - **Why it is needed:** Current learner assessment (`LearnerAssessmentsPage.tsx`) displays `timeLimitMinutes` as text only without enforcing time limits, shuffling, or explaining wrong answers.
    - **Portal / Page:** Learner Assessments (`/learn/assessments`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

---

### 7. Assignments and Grading

16. **Real File Upload & Secure Download (S3 / Media Storage) for Submissions**
    - **Purpose:** Replace the plain filename text box (`attachmentName` in `LearnerAssignmentsPage.tsx:62`) with an actual `<input type="file">` uploader (PDF, ZIP, DOCX) validated by size/MIME type, stored securely, and downloadable by Super Admin during grading.
    - **Why it is needed:** Learners cannot attach actual deliverable files today, and Super Admin only sees a text filename string.
    - **Portal / Page:** Learner Assignments (`/learn/assignments`) & Super Admin Assignments (`/assignments`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No (Django `MEDIA_ROOT` / storage backend and `AssignmentSubmission` models do not exist).
    - **Estimated Complexity:** High

17. **Due-Date Cutoff Enforcement, Rubric Grading & Resubmission Policy**
    - **Purpose:** Lock or flag late submissions past `dueDate`, allow Super Admin to define structured grading criteria/rubrics, and support `"Request Revision / Allow Resubmit"`.
    - **Why it is needed:** Improves academic/enterprise evaluation fairness and auditability beyond a single raw mark input.
    - **Portal / Page:** Super Admin Assignments (`/assignments`) & Learner Assignments (`/learn/assignments`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

---

### 8. Certificates

18. **Styled PDF Certificate Generator (Replacing `.txt` Summary Download)**
    - **Purpose:** Generate and download a branded printable PDF certificate (`QR code`, recipient name, course title, signatory, completion date, unique code) instead of a `.txt` text blob (`LearnerCertificatesPage.tsx:48-54`).
    - **Why it is needed:** Enterprise learners and employers expect downloadable, shareable PDF credentials, not `.txt` files.
    - **Portal / Page:** Learner Certificates (`/learn/certificates`) & Super Admin Certificates (`/certificates`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

19. **Public Unauthenticated Credential Verification Page (`/verify/:certificateCode`)**
    - **Purpose:** Provide a public URL (accessible without signing in) verifying whether a certificate ID is `Issued`, `Revoked`, or `Expired` directly against PostgreSQL.
    - **Why it is needed:** Third-party employers cannot verify a learner's certificate code today because verification only lives inside authenticated Demo portals against in-memory arrays.
    - **Portal / Page:** Public Route (`/verify`, `/verify/:code`) & Certificates (`/certificates`, `/learn/certificates`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

20. **Editable Certificate Template Builder & Automated Issuance Rules**
    - **Purpose:** Allow Super Admin to create/edit templates (`Credential Templates` tab in `CertificatesPage.tsx` is currently read-only) and trigger backend issuance automatically once required lessons, passing quiz scores, and graded assignments are satisfied.
    - **Why it is needed:** Makes credential governance real rather than manual demo issuance.
    - **Portal / Page:** Super Admin Certificates (`/certificates`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

---

### 9. Notifications

21. **Persistent Event-Driven Notification Service (Admin Bell + Learner Inbox)**
    - **Purpose:** Store notifications in PostgreSQL (`Notification` model) for both portals: alert Super Admin in `TopNavBar.tsx` on new learner registrations, assignment submissions, payment failures, or refund requests, and alert learners on grading, enrollments, and certificates.
    - **Why it is needed:** Super Admin's notification panel (`TopNavBar.tsx:262-286`) currently displays a static `"No active platform alerts / Real-time Pending"` message, and Learner notifications reset on reload.
    - **Portal / Page:** Super Admin Top Bar & Learner Portal (`/learn/notifications`, `LearnerTopBar.tsx`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

22. **Transactional Email Delivery (`SMTP` / Email Queue) & Admin Announcements**
    - **Purpose:** Configure Django `EMAIL_BACKEND` to send registration verification, password reset, enrollment receipts, grading alerts, and Super Admin cohort announcements.
    - **Why it is needed:** Platform currently sends zero outbound emails even though registration UI explicitly instructs users to check their inbox.
    - **Portal / Page:** Backend Infrastructure & Super Admin / Learner Notifications
    - **Priority:** **High**
    - **Existing Backend Support:** No (`settings/base.py` has no email configuration).
    - **Estimated Complexity:** Medium

---

### 10. Wishlist and Purchase History

23. **Wishlist-to-Cart Migration & Price-Drop Badges**
    - **Purpose:** Persist wishlist items in PostgreSQL (`WishlistItem`), add `"Move to Cart"` actions alongside `"Enroll Now"`, and reflect live course price changes.
    - **Why it is needed:** Bridges Wishlist and Checkout smoothly like Udemy.
    - **Portal / Page:** Learner Wishlist (`/learn/wishlist`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Low

24. **Downloadable PDF Tax Invoice & Learner Refund Request Action**
    - **Purpose:** Add downloadable PDF invoices inside `LearnerPurchaseHistoryPage.tsx` (`View Receipt` modal currently renders screen-only summary) and let learners submit refund requests within policy windows for Super Admin review.
    - **Why it is needed:** Enterprise and individual learners need formal invoices for reimbursement and a self-service refund request workflow.
    - **Portal / Page:** Learner Purchase History (`/learn/orders`) & Super Admin Orders & Payments (`/orders-payments`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

---

### 11. Super Admin Dashboard

25. **Live Dashboard Overview & Analytics APIs + Complete Date-Filter Binding**
    - **Purpose:** Implement `GET /api/v1/dashboard/overview/`, `/api/v1/dashboard/trends/?range=`, `/api/v1/enrollments/recent/`, and `/api/v1/orders/recent/` backed by PostgreSQL aggregations, and bind `Course Performance` + `Learner Activity` charts to the `7d / 30d / 90d` selector.
    - **Why it is needed:** All 4 dashboard APIs return `404`, and switching `7 days / 30 days / 90 days` currently updates `Monthly Revenue` and `Enrollment Trends` while leaving `Course Performance` and `Learner Activity` static.
    - **Portal / Page:** Super Admin Dashboard (`/`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** High

---

### 12. Course and Learner Management

26. **Core LMS Domain Models & CRUD APIs (`Catalog`, `Modules`, `Learners`, `Enrollments`)**
    - **Purpose:** Implement PostgreSQL models, serializers, and JWT-protected Super Admin REST endpoints for `Category`, `Course`, `CourseModule`, `MediaAsset`, `LearnerProfile` (extending `accounts.User` safely), and `Enrollment` (`GET/POST/PATCH/DELETE` under `/api/v1/*`).
    - **Why it is needed:** Existing frontend CRUD pages (`Courses`, `Categories`, `Modules & Media`, `Learners`, `Enrollments`) already have API clients wired up, yet all hit `404` on Django.
    - **Portal / Page:** Super Admin Portal (`/courses`, `/categories`, `/modules-media`, `/learners`, `/enrollments`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No (`apps/organizations` is empty; no LMS models exist).
    - **Estimated Complexity:** High

27. **Direct Video/Thumbnail/Document File Uploads & Demo Parity for Categories/Modules**
    - **Purpose:** Add file-upload dropzones for course thumbnails, lesson videos, and PDFs (auto-populating `duration_seconds` and `file_size_bytes` instead of manual URL-only entry in `ModuleForm.tsx`), and enable Demo Mode reorder/edit parity on `ModulesListPage.tsx` (currently `disabled={isSampleMode}`) and `CategoriesListPage.tsx`.
    - **Why it is needed:** Admins should upload media assets directly and test reordering/category editing smoothly even before backend media endpoints go live.
    - **Portal / Page:** Super Admin Portal (`/courses/*`, `/modules-media/*`, `/categories/*`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

28. **Bulk Operations (CSV Learner Import & Bulk Enrollment/Status Updates)**
    - **Purpose:** Allow Super Admin to upload a CSV list to provision learners, bulk-enroll cohorts into courses, or bulk-publish/archive courses.
    - **Why it is needed:** Essential enterprise time-saver when onboarding teams of 50+ learners at once.
    - **Portal / Page:** Super Admin Learners (`/learners`), Enrollments (`/enrollments`), Courses (`/courses`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

---

### 13. Payments and Reports

29. **Functional CSV / Ledger Exports (`Orders & Payments` and `Reports`)**
    - **Purpose:** Enable `"Export Ledger"` (`OrdersPaymentsPage.tsx:142`) and `"Export CSV"` (`ReportsPage.tsx:215`) using streaming backend CSV/XLSX endpoints (plus immediate client-side CSV download for active filtered rows in Demo Mode).
    - **Why it is needed:** Both export buttons are currently permanently `disabled`, leaving finance/compliance admins unable to export data.
    - **Portal / Page:** Super Admin Orders & Payments (`/orders-payments`) and Reports (`/reports`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Low (Demo CSV) / Medium (Backend streaming CSV)

30. **Order Refund Action, Tax Breakdown & Invoice Generation**
    - **Purpose:** Add `Issue Refund` / `Retry Verification` / `Download Invoice` actions inside the `OrdersPaymentsPage` slide-over drawer, syncing with payment gateway webhooks and automatically revoking linked enrollment access on refund.
    - **Why it is needed:** Super Admin currently can only inspect static order rows without managing refunds or disputes.
    - **Portal / Page:** Super Admin Orders & Payments (`/orders-payments`)
    - **Priority:** **High**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** High

31. **Persistent Platform Settings & Backend Audit Trail (`apps/audit`)**
    - **Purpose:** Populate `apps/audit/models.py` and `apps/audit/urls.py` to log real mutations (`Course`, `Learner`, `Enrollment`, `Grade`, `Certificate`, `Refund`, `Auth`) in PostgreSQL, and persist `SettingsPage` configurations in a database `PlatformSettings` table.
    - **Why it is needed:** `apps/audit` is an empty module and `SettingsPage` (`"Save Preview"`) discards changes upon refresh.
    - **Portal / Page:** Super Admin Audit Logs (`/audit-logs`) and Settings (`/settings`)
    - **Priority:** **High**
    - **Existing Backend Support:** Partial skeleton (`apps/audit` directory exists, models/routes empty).
    - **Estimated Complexity:** Medium

---

### 14. Security, Authentication and Permissions

32. **Real Learner Email Verification Flow (`/verify-email`)**
    - **Purpose:** Set newly registered learners (`LearnerRegisterSerializer`) to pending verification (`email_verified=False` or `is_active=False`), send a signed time-limited verification link via email, and verify tokens via `POST /api/v1/learner/auth/verify-email/` with a dedicated `/verify-email` frontend route.
    - **Why it is needed:** Fixes a live functional mismatch: `LearnerRegisterPage.tsx:93-95` tells users to *"check your inbox for email verification"*, whereas the backend creates an active user without sending any email or validating ownership.
    - **Portal / Page:** Public / Learner Auth (`/learn/register`, `/verify-email`) & Backend (`apps/accounts`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No (missing verification model/fields, email dispatch, and endpoint).
    - **Estimated Complexity:** Medium

33. **Forgot Password, Reset Password & Authenticated Change Password**
    - **Purpose:** Implement `/forgot-password` and `/reset-password` flows (signed expiring email token) plus an authenticated `POST /api/v1/auth/change-password/` (Super Admin) and `POST /api/v1/learner/auth/change-password/` (Learner), plus `PATCH /me/` for updating `full_name`/profile metadata.
    - **Why it is needed:** Users who forget their password or want to rotate credentials currently have zero self-service recovery path in either portal.
    - **Portal / Page:** Login (`/login`), Learner Profile (`/learn/profile`), Super Admin Settings (`/settings`), Backend (`apps/accounts`)
    - **Priority:** **Critical**
    - **Existing Backend Support:** No.
    - **Estimated Complexity:** Medium

34. **Authentication Rate Limiting & Login Lockout Protection**
    - **Purpose:** Configure DRF `DEFAULT_THROTTLE_CLASSES` / scoped throttles (e.g., `5/min` on login, `3/min` on register/password-reset) and account lockout cooldown after repeated failed logins.
    - **Why it is needed:** `_PublicAuthAPIView` (`backend/apps/accounts/views.py:24-31`) currently has no throttling, exposing login and registration endpoints to automated credential-stuffing/brute-force attacks.
    - **Portal / Page:** Backend (`apps/accounts/views.py`, `config/settings/base.py`)
    - **Priority:** **High**
    - **Existing Backend Support:** No throttle classes configured.
    - **Estimated Complexity:** Low

35. **HttpOnly Refresh Cookie Storage & Active Session Management**
    - **Purpose:** Move JWT refresh tokens from `localStorage` into `HttpOnly; Secure; SameSite=Lax` cookies (keeping access tokens strictly in React memory) and expose active-session revocation ("Sign out all devices").
    - **Why it is needed:** Protects long-lived refresh tokens against any future XSS vector and hardens enterprise compliance posture.
    - **Portal / Page:** Both Portals (`frontend/src/lib/api.ts`, `AuthContext.tsx`) & Backend (`apps/accounts`)
    - **Priority:** **Medium**
    - **Existing Backend Support:** Partial (SimpleJWT `token_blacklist` is enabled, cookie transport is not).
    - **Estimated Complexity:** Medium

---

### 15. Responsive UI and Accessibility

36. **Dialog/Drawer Focus Trapping, Restoration & Skip-to-Content Landmark**
    - **Purpose:** Trap `Tab`/`Shift+Tab` keyboard focus inside open `Modal.tsx` and `SlideOverDrawer.tsx` overlays, restore focus to the trigger element on close, and add a keyboard-visible `"Skip to main content"` link in `PublicLayout`, `DashboardLayout`, and `LearnerLayout`.
    - **Why it is needed:** Currently `Modal` and `SlideOverDrawer` handle `Escape` only, letting keyboard focus tab behind open overlays (`WCAG 2.1 AA` gap).
    - **Portal / Page:** Shared Components (`Modal.tsx`, `SlideOverDrawer.tsx`, Portal Layouts)
    - **Priority:** **Medium**
    - **Existing Backend Support:** Not applicable (frontend-only).
    - **Estimated Complexity:** Low

37. **Keyboard Accessibility for Mega Menu, Carousels & Interactive SVG Charts**
    - **Purpose:** Add `Arrow` key navigation in `ExploreMegaMenu.tsx` and `CourseCarousel.tsx`, keyboard-focusable tooltip triggers (`tabIndex={0}`, `onFocus`/`onBlur`) on SVG chart bars/points in `AnalyticsTrendCharts.tsx` and `LearnerDashboardPage.tsx`, and `aria-live="polite"` status announcements when filters/tabs update counts.
    - **Why it is needed:** Ensures screen-reader and keyboard-only administrators/learners can read chart datapoints and navigate categories without a mouse.
    - **Portal / Page:** Shared Components & Chart Views (Both Portals)
    - **Priority:** **Low**
    - **Existing Backend Support:** Not applicable (frontend-only).
    - **Estimated Complexity:** Low

---

## Part 3 — Recommended Prioritized Implementation Roadmap

1. **Phase A — Critical Security & Auth Completeness (Preserve Existing Auth Contract):**
   - Implement real Learner Email Verification (`verify-email`) aligning backend & `LearnerRegisterPage`.
   - Implement Forgot/Reset Password + Authenticated Change Password + Profile `PATCH /me/`.
   - Enable DRF rate limiting/throttling on auth views.
2. **Phase B — Core LMS PostgreSQL Models & REST APIs (Eliminating `404` Fallbacks):**
   - Build `catalog` (`Category`, `Course`, `CourseModule`, `MediaAsset`, `CourseReview`) + `learning` (`Enrollment`, `LessonProgress`, `WishlistItem`) + `audit` models & migrations, wired cleanly to existing `frontend/src/lib/*-api.ts` contracts.
   - Implement real media upload storage (thumbnails, videos, PDFs, assignment attachments).
3. **Phase C — Commerce, Payments & Real Course Delivery:**
   - Build Shopping Cart (`/learn/cart`), Checkout & Coupon system (`/learn/checkout`), Payment Gateway webhooks, and PDF Tax Invoices.
   - Replace the simulated video stage in `LearnerCoursePlayerPage` with a real `<video>`/HLS/document player honoring playback speed, auto-next, watch progress, notes, and Q&A.
4. **Phase D — Evaluation, Certificates, Notifications & Admin Analytics:**
   - Wire `QuestionBanks` -> `Assessments` builder + timed quiz engine (`AssessmentAttempt`).
   - Build server-side PDF certificate generation + public `/verify/:code` verification route.
   - Populate real PostgreSQL-backed Dashboard aggregations, Notifications (`SMTP` + Super Admin alert feed), Audit Logs, Persistent Settings, and working CSV exports.
5. **Phase E — Enterprise Polish & WCAG AA:**
   - Add Modal/Drawer focus traps, skip-to-content landmarks, keyboard-accessible SVG chart tooltips, and bulk CSV learner/enrollment tools.
