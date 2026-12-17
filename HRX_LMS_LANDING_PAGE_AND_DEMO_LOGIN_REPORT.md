# HRX LMS — Public Landing Page & Demo Login Credentials Report

- **Date:** 2026-12-16
- **Workspace:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin`
- **Scope:** Frontend-only enhancement inside `frontend/` using Option A — Deep Violet (`#6D28D9` primary, `#5B21B6` hover, `#F8FAFC` background, `#FFFFFF` cards, `#171717` text, `#64748B` secondary ink, `#E2E8F0` borders, `Inter` typography). Zero Django backend, database, migration, or Vertex Learn files modified.

---

## 1. Security & Data Integrity Inspection Findings

### 1.1 Demo Login Credentials Audit (`backend/` + `frontend/`)
1. Inspected `backend/apps/accounts/` (`models.py`, `urls.py`, `views.py`, `serializers.py`, `management/commands/create_super_admin.py`, `tests.py`), `backend/.env.example`, and `HRX_LMS_COMPLETE_FEATURE_GAP_REPORT.md`.
2. **Findings:**
   - **Super Admin Accounts:** No seeded demo credentials or fixture files exist. Super Admin accounts are provisioned strictly via CLI (`python manage.py create_super_admin`), and public Super Admin registration is intentionally disabled (`POST /api/v1/auth/register/` returns `404`). No `.env` credentials were read or exposed.
   - **Learner Accounts:** Learner authentication and self-registration backend endpoints (`/api/v1/learner/auth/register/`, `/api/v1/learner/*`) are not implemented on Django yet (scheduled in Phase 5).
3. **Implementation (`src/config/demo-credentials.ts`, `src/components/auth/DemoCredentialsPanel.tsx`, `src/pages/LoginPage.tsx`):**
   - Renders a clearly visible **Demo Login Credentials** section on `/login` with two separate cards: **Super Admin Demo** and **Learner Demo**.
   - Reads only explicit public frontend demonstration flags (`VITE_DEMO_SUPER_ADMIN_EMAIL/PASSWORD`, `VITE_DEMO_LEARNER_EMAIL/PASSWORD`) when intentionally configured.
   - Because verified demo accounts are not configured in this environment, both sections honestly show **Not Configured** notices (`"Demo credentials are not configured for Super Admin..."` and `"Demo credentials are not configured for Learner accounts..."`), keeping CLI provisioning messaging intact, Super Admin public signup disabled, and Learner registration linked to `/learn/register`.
   - Includes **Copy Email / Copy Password** clipboard buttons and **`Login as Super Admin`** / **`Login as Learner`** actions verified automatically via unit tests when demo config values are provided.

### 1.2 Live Course Data & Empty-State Compliance
- Inspected `backend/config/urls.py` and `src/lib/courses-api.ts`.
- Added `fetchPublicCourses()` in `frontend/src/lib/courses-api.ts` calling `GET /api/v1/courses/?status=published` without triggering authenticated admin session redirects on HTTP `401/403/404`.
- Optional `rating`, `rank`, `duration_minutes`, and `is_trending` fields are parsed only when present in API responses (`null` / `false` otherwise).
- Because `/api/v1/courses/` currently returns HTTP `404` on the backend, Landing Page and Explore views show honest empty/unavailable states with **zero fabricated courses, ratings, durations, enrollments, or prices**.

---

## 2. Implemented Files & Routes

### Created Files (`frontend/src/`)
- `src/config/demo-credentials.ts` — Explicit opt-in reader for configured frontend demo credentials (defaults to `null`).
- `src/components/auth/DemoCredentialsPanel.tsx` — Dual-card Demo Login Credentials panel (`Super Admin Demo` + `Learner Demo`) with copy-to-clipboard support and unconfigured state notices.
- `src/components/landing/PublicLayout.tsx` — Sticky public header (`Explore Courses`, `Why HRX LMS`, `How It Works`, `About Us`, `Contact`, `Login`, `Get Started`) + responsive mobile drawer + `PublicFooter`.
- `src/components/landing/PublicFooter.tsx` — Multi-column enterprise footer (`HRX LMS` brand/summary, Quick Links, Portals & Access, `About Us`, `Contact Us`, `Privacy Policy`, `Terms and Conditions`, Copyright).
- `src/components/landing/PublicCourseCard.tsx` — Live API-driven course card (renders optional rating/rank/duration only if returned by API).
- `src/pages/public/LandingPage.tsx` — 8-section public landing page:
  1. Hero Section (headline, description, `Explore Courses` & `Get Started` CTAs, 2-portal governance highlight visual, navbar `Login`)
  2. Trending Courses
  3. Top-Ranked Courses (strictly gated on real rating/ranking fields)
  4. Recommended Courses (honest non-personalized general catalog highlights)
  5. Why Choose HRX LMS? (`Flexible Learning`, `Structured Course Modules`, `Assessments & Assignments`, `Progress Tracking`, `Course Completion Certificates`)
  6. How It Works (5-step journey from course discovery to certificate)
  7. Call to Action (`Explore Courses` + `Register as Learner`)
  8. Professional Footer
- `src/pages/public/ExploreCoursesPage.tsx` — Public catalog route (`/explore`) wired to `fetchPublicCourses()` with search, drawer preview, and honest `404`/empty state.
- `src/pages/public/LearnerRegisterPage.tsx` — Public Learner registration page (`/learn/register`) with client validation, `/api/v1/learner/auth/register/` integration + `404` notice, and explicit confirmation that Super Admin signup remains disabled.
- `src/pages/public/InfoPages.tsx` — Public informational pages for `/about`, `/contact`, `/privacy`, and `/terms`.
- `src/test/landing-and-login.test.tsx` — 5 Vitest integration tests covering all landing sections, empty/404 and live course rendering, public route navigation, unconfigured demo panel messaging, and copy/login actions.

### Modified Files (`frontend/src/`)
- `src/App.tsx` — Added adaptive root `<HomeRouteShell />` rendering `<LandingPage />` on `/` for unauthenticated fresh visitors while preserving `<DashboardLayout />` / `<DashboardOverviewPage />` on `/` for authenticated Super Admins and preserving expired-session redirect behavior to `/login`; mounted `/welcome`, `/explore`, `/learn/register`, `/about`, `/contact`, `/privacy`, `/terms`.
- `src/components/BrandLogo.tsx` — Added optional `subtitle` prop (`"Enterprise Learning"` on public shell, `"Super Admin"` in control plane).
- `src/components/ProtectedRoute.tsx` — Exported shared `SessionLoadingScreen`.
- `src/components/layout/TopNavBar.tsx` — Added explicit `navigate("/login", { replace: true })` on `Sign Out` so logging out from `/` transitions directly to `/login`.
- `src/lib/courses-api.ts` — Added optional course metadata normalization (`rating`, `duration_minutes`, `rank`, `is_trending`) and `fetchPublicCourses()`.
- `src/pages/LoginPage.tsx` — Mounted `<DemoCredentialsPanel />`, added header link to Public Home (`/welcome`), and added Learner registration link (`/learn/register`) while preserving Super Admin CLI-only provisioning notice and existing validation/JWT login behavior.

---

## 3. Verification Results

1. **Git Isolation Check (`git status --short`):** Zero files modified inside `backend/` or outside `enterprise-lms-admin`.
2. **Lint (`npm run lint` / `oxlint`):** **0 errors** (2 pre-existing `only-export-components` warnings in `button.tsx` and `badge.tsx`).
3. **Production Build (`tsc -b && vite build`):** **Passed** (`2438 modules transformed`, built cleanly in `1.36s`).
4. **Frontend Test Suite (`vitest run`):** **8 / 8 test files passed, 43 / 43 tests passed**:
   - `landing-and-login.test.tsx` (5 passed)
   - `auth.test.tsx` (11 passed)
   - `courses.test.tsx` (4 passed)
   - `categories.test.tsx` (5 passed)
   - `modules.test.tsx` (4 passed)
   - `learners.test.tsx` (4 passed)
   - `enrollments.test.tsx` (6 passed)
   - `ui-phase1.test.tsx` (4 passed)
5. **Live Browser Verification (`http://localhost:5173/`):**
   - Verified `/` renders the Public Landing Page directly without redirecting fresh visitors to `/login`.
   - Verified `/learn/register`, `/explore`, and `/login` render cleanly with honest backend `404` / unconfigured states.
   - Verified **zero JavaScript console errors** and **zero horizontal overflow** across Desktop (`1280x800`), Tablet (`768x1024`), and Mobile (`390x844`) viewports.
