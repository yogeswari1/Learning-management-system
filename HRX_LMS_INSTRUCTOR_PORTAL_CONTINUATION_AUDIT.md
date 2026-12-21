# HRX LMS — Instructor Portal Continuation Audit

**Audit date:** 2026-12-19
**Audit type:** Strict read-only continuation audit
**Repository state:** Existing implementation preserved; no source code or database changed during this audit

## 1. Executive Summary

The previous implementation progressed beyond the original architecture-audit planning stage and implemented substantial backend and frontend work for the Instructor Portal.

- Backend instructor models, LMS models, migrations, authentication switching, role permissions, course APIs, onboarding APIs, review APIs, and audit logs are present and migration-applied.
- Frontend Learner onboarding, same-session portal switching, Instructor routes/layout/navigation, Instructor course screens, and Super Admin instructor management are present.
- The implementation is not production-ready yet because the frontend production build currently fails on unsupported `asChild` usage in the Instructor pages.
- Instructor onboarding does not yet upload real profile/resume files. It currently stores filenames and portfolio URL text rather than real media files.
- Wishlist and cart remain browser/demo-store functionality backed by `localStorage`; they are not persisted through LMS backend APIs.
- Django system checks pass and migrations are consistent/applied.
- The frontend Vitest suite passes 60/60 tests, but the suite has no dedicated Instructor onboarding/portal/admin test files.

## 2. Git and Working-Tree Baseline

The baseline worktree was not reset or modified. The current branch was `main`, tracking `origin/main`.

### Modified tracked files
- `backend/apps/accounts/models.py`
- `backend/apps/accounts/permissions.py`
- `backend/apps/accounts/serializers.py`
- `backend/apps/accounts/urls.py`
- `backend/apps/accounts/views.py`
- `backend/apps/audit/models.py`
- `backend/apps/audit/urls.py`
- `backend/config/settings/base.py`
- `backend/config/urls.py`
- `frontend/src/App.tsx`
- `frontend/src/components/ProtectedRoute.tsx`
- `frontend/src/components/courses/CourseStatusBadge.tsx`
- `frontend/src/components/landing/PublicCourseCard.tsx`
- `frontend/src/components/layout/LearnerTopBar.tsx`
- `frontend/src/components/shared/CourseCard.tsx`
- `frontend/src/config/learnerNavigation.ts`
- `frontend/src/config/navigation.ts`
- `frontend/src/context/AuthContext.tsx`
- `frontend/src/context/LearnerDemoContext.tsx`
- `frontend/src/context/useAuth.ts`
- `frontend/src/context/useLearnerDemo.ts`
- `frontend/src/data/demoPlatformStore.ts`
- `frontend/src/lib/api.ts`
- `frontend/src/lib/auth-storage.ts`
- `frontend/src/lib/courses-api.ts`
- `frontend/src/pages/LoginPage.tsx`
- `frontend/src/pages/learner/LearnerCourseDetailsPage.tsx`
- `frontend/src/pages/learner/LearnerDashboardPage.tsx`
- `frontend/src/pages/learner/LearnerExploreCoursesPage.tsx`
- `frontend/src/pages/learner/LearnerWishlistPage.tsx`

### Existing untracked implementation files
- `HRX_LMS_DEMO_CREDENTIAL_STORAGE_AUDIT.md`
- `HRX_LMS_INSTRUCTOR_PORTAL_ARCHITECTURE_AUDIT.md`
- `HRX_LMS_LOCAL_VERCEL_CODE_SYNC_AUDIT.md`
- `backend/apps/accounts/instructor_urls.py`
- `backend/apps/audit/migrations/`
- `backend/apps/audit/services.py`
- `backend/apps/audit/views.py`
- `backend/apps/instructors/`
- `backend/apps/lms/`
- `frontend/src/components/layout/InstructorLayout.tsx`
- `frontend/src/config/instructorNavigation.ts`
- `frontend/src/lib/instructors-api.ts`
- `frontend/src/pages/instructor/`
- `frontend/src/pages/instructors/InstructorManagementPage.tsx`
- `frontend/src/pages/learner/LearnerCartPage.tsx`
- `frontend/src/pages/learner/TeachWithHrxPage.tsx`

## 3. Feature Status

| # | Feature | Status | Evidence |
|---|---|---|---|
| 1 | Teach on Udemy navigation in Learner navbar | **COMPLETE** | The desktop/mobile Learner navbar renders “Teach on Udemy” and switches to “Switch to Instructor” for approved instructors. Relevant files: `frontend/src/components/layout/LearnerTopBar.tsx`, `frontend/src/config/learnerNavigation.ts`. |
| 2 | Same-session Learner-to-Instructor switching | **COMPLETE** | Frontend calls `/api/v1/auth/switch-portal/`, replaces tokens/role in session storage, and updates the Auth context. Backend validates instructor eligibility and returns a new role-stamped token pair. Relevant: `frontend/src/lib/api.ts`, `frontend/src/context/AuthContext.tsx`, `backend/apps/accounts/views.py`, `backend/apps/accounts/serializers.py`, `backend/apps/accounts/urls.py`. |
| 3 | Instructor onboarding | **PARTIALLY IMPLEMENTED** | Backend application/profile lifecycle, pending/approved/rejected statuses, duplicate pending guard, and Learner form are implemented. Real file upload, server MIME/size validation, `MEDIA_ROOT`/`MEDIA_URL`, and actual resume/photo storage are missing. Relevant: `frontend/src/pages/learner/TeachWithHrxPage.tsx`, `frontend/src/lib/instructors-api.ts`, `backend/apps/instructors/models.py`, `backend/apps/instructors/serializers.py`, `backend/apps/instructors/views.py`, `backend/apps/instructors/migrations/0001_initial.py`, `backend/config/settings/base.py`. |
| 4 | Instructor Dashboard UI | **IMPLEMENTED BUT NOT WORKING** | UI and dashboard API integration exist, but the overall frontend production build fails because `Button` does not support `asChild`. The dashboard code is also absent from dedicated Vitest coverage. Relevant: `frontend/src/pages/instructor/InstructorDashboardPage.tsx`, `frontend/src/components/ui/button.tsx`, `backend/apps/lms/views.py`. |
| 5 | Instructor navigation and layout | **IMPLEMENTED BUT NOT WORKING** | Dedicated layout, desktop sidebar, mobile navigation, breadcrumbs, and Switch to Learning are present. The shared `Button` API mismatch can prevent the build and use of several links. Relevant: `frontend/src/components/layout/InstructorLayout.tsx`, `frontend/src/config/instructorNavigation.ts`, `frontend/src/App.tsx`. |
| 6 | Instructor course creation and management | **PARTIALLY IMPLEMENTED** | Backend draft/course CRUD, section/lecture CRUD, submission, dashboard, assessments, assignments, announcements, questions, and student/review APIs exist. Frontend course wizard/list/curriculum/engagement/operations pages exist, but build errors prevent a successful frontend delivery. Relevant: `backend/apps/lms/`, `frontend/src/pages/instructor/`, `frontend/src/lib/instructors-api.ts`. |
| 7 | Course approval workflow | **COMPLETE** | Backend supports Draft → Submitted → Under Review → Approved → Published and reject/review actions; Super Admin UI exposes application and course review queues. Production build still fails independently of the backend workflow. Relevant: `backend/apps/lms/models.py`, `backend/apps/lms/views.py`, `backend/apps/lms/admin_urls.py`, `frontend/src/pages/instructors/InstructorManagementPage.tsx`. |
| 8 | Switch back to Learner Dashboard | **COMPLETE** | Instructor layout calls `switchPortal("learner")` and navigates to `/learn`. Backend permits switching back to Learner for eligible accounts. Relevant: `frontend/src/components/layout/InstructorLayout.tsx`, `frontend/src/context/AuthContext.tsx`, `backend/apps/accounts/serializers.py`. |
| 9 | Wishlist heart icon | **COMPLETE** | Wishlist heart controls, saved counts, wishlist page, and add/remove behavior exist. Persistence is browser localStorage/demo-store only, not a backend wishlist model/API. Relevant: `frontend/src/components/layout/LearnerTopBar.tsx`, `frontend/src/components/shared/CourseCard.tsx`, `frontend/src/pages/learner/LearnerWishlistPage.tsx`, `frontend/src/context/LearnerDemoContext.tsx`, `frontend/src/data/demoPlatformStore.ts`. |
| 10 | Cart icon and dynamic count | **COMPLETE** | Desktop/mobile cart icons show live `cartIds.length` and route to `/learn/cart`. Cart state is browser/demo-store only. Relevant: `frontend/src/components/layout/LearnerTopBar.tsx`, `frontend/src/context/LearnerDemoContext.tsx`, `frontend/src/data/demoPlatformStore.ts`, `frontend/src/pages/learner/LearnerCartPage.tsx`. |
| 11 | Add to Cart functionality | **COMPLETE** | Course cards, explore drawer, dashboard, and details pages call `addToCart`. It updates the demo store and prevents duplicate cart entries, but no real backend cart/order API exists. Relevant: `frontend/src/pages/learner/LearnerExploreCoursesPage.tsx`, `frontend/src/pages/learner/LearnerCourseDetailsPage.tsx`, `frontend/src/components/shared/CourseCard.tsx`, `frontend/src/context/LearnerDemoContext.tsx`. |
| 12 | Cart page and remove functionality | **COMPLETE** | Shopping Cart calculates subtotal, excludes enrolled courses, supports per-course removal and clear-cart, and displays an honest checkout-pending notice. It remains demo-store-backed. Relevant: `frontend/src/pages/learner/LearnerCartPage.tsx`, `frontend/src/data/demoPlatformStore.ts`. |
| 13 | Backend APIs, models and migrations | **COMPLETE** | Instructor and LMS apps/models/migrations are applied, and URL endpoints cover onboarding, instructor, public LMS, Super Admin review, audit, and auth switching. Missing item: real media upload configuration/storage. Relevant: `backend/apps/instructors/`, `backend/apps/lms/`, `backend/apps/audit/`, `backend/config/urls.py`. |
| 14 | Permissions and authentication security | **COMPLETE** | `IsSuperAdmin`, `IsLearner`, and `IsApprovedInstructor` gate role-specific APIs. Instructor data is ownership-scoped and Super Admin course/instructor review actions are protected. JWT refresh and portal switching enforce role eligibility. |

## 4. Existing Bugs and Errors

### Blocking frontend build errors
`npm run build` fails. TypeScript reports that `asChild` is not accepted by the current `Button` component because it is a `@base-ui/react/button` wrapper with no Radix-style `asChild` implementation.

Affected areas include:
- `frontend/src/pages/instructor/InstructorCourseWizardPage.tsx`
- `frontend/src/pages/instructor/InstructorCoursesPage.tsx`
- `frontend/src/pages/instructor/InstructorCurriculumPage.tsx`
- `frontend/src/pages/instructor/InstructorDashboardPage.tsx`
- `frontend/src/pages/instructor/InstructorOperationsPages.tsx`

Root component: `frontend/src/components/ui/button.tsx`.

### ESLint/oxlint warnings
`npm run lint` exits successfully but reports Fast Refresh warnings in `button.tsx` and `badge.tsx`, plus React `set-state-in-effect` warnings in Instructor curriculum, instructor management, Instructor course, and engagement pages.

### Missing dedicated Instructor tests
The existing 12 frontend test files and 60 tests pass, but no dedicated files exist for:
- Instructor onboarding
- Instructor portal
- Super Admin instructor management
- Course approval and publishing UI

### Backend onboarding media gap
The onboarding model and serializer store `profile_photo_name` and `resume_file_name`, not uploaded files. There is no `MEDIA_URL`, `MEDIA_ROOT`, upload storage serving, or MIME/size validation. This is a partial implementation, not a complete upload workflow.

### Demo/cart/wishlist gap
Wishlist and cart IDs persist in browser `localStorage` (`hrx_lms_demo_platform_v1`) only. They are not account-scoped backend records and may not survive or synchronize across real sessions/devices.

### Checkout gap
`LearnerCartPage` explicitly stops before payment and does not create an order. It is intentionally honest about pending backend payment integration.

### Potential refresh/role edge case
Portal switching sends the current refresh token and the backend blacklists it before issuing replacement tokens. The frontend replaces it correctly on success, but if switch response delivery fails after blacklist, the previous refresh token will no longer be usable.

## 5. Quality Validation

### Django system check
Passed:
- `python manage.py check`
- Result: `System check identified no issues (0 silenced).`

### Django migration consistency
Passed:
- `python manage.py makemigrations --check --dry-run`
- Result: `No changes detected`

### Django migration status
All displayed migrations are applied, including:
- `accounts.0001_initial`
- `audit.0001_initial`
- `instructors.0001_initial`
- `lms.0001_initial`

No migration was created or applied during this audit.

### Backend tests
Could not be executed as a valid database test suite under the requested no-database-modification rule. An initial attempt stopped before database setup because `djangorestframework-simplejwt` was missing. Declared dependencies were restored, after which Django setup/check/migration reads passed. Django tests were not run because they would create/use a test database and are outside the strict read-only requirement.

Existing backend test source exists:
- `backend/apps/instructors/tests.py`
- `backend/apps/lms/tests.py`
- `backend/apps/accounts/tests.py`

### Frontend TypeScript/build
Failed: `npm run build`
- Blocks: unsupported `asChild` props in Instructor pages
- Result: no production bundle was created/validated successfully

### Frontend ESLint
Passed exit status:
- `npm run lint`
- Reports warnings only, not lint errors

### Frontend tests
Passed:
- `npm test`
- 12 test files passed
- 60 tests passed

No dedicated Instructor feature tests were found.

## 6. Major Backend Surface

- Authentication and switch: `backend/apps/accounts/`
- Instructor onboarding/profile: `backend/apps/instructors/`
- LMS courses/curriculum/engagement: `backend/apps/lms/`
- Audit logs: `backend/apps/audit/`
- URL mounting: `backend/config/urls.py`
- Migration state:
  - `backend/apps/instructors/migrations/0001_initial.py`
  - `backend/apps/lms/migrations/0001_initial.py`
  - `backend/apps/audit/migrations/0001_initial.py`

## 7. Major Frontend Surface

- Routes/auth guard: `frontend/src/App.tsx`, `frontend/src/components/ProtectedRoute.tsx`
- Learner switch/navigation: `frontend/src/components/layout/LearnerTopBar.tsx`
- Onboarding: `frontend/src/pages/learner/TeachWithHrxPage.tsx`
- Cart: `frontend/src/pages/learner/LearnerCartPage.tsx`
- Instructor layout/navigation: `frontend/src/components/layout/InstructorLayout.tsx`, `frontend/src/config/instructorNavigation.ts`
- Instructor pages: `frontend/src/pages/instructor/`
- Super Admin instructor management: `frontend/src/pages/instructors/InstructorManagementPage.tsx`
- Instructor API client: `frontend/src/lib/instructors-api.ts`
- Demo wishlist/cart store: `frontend/src/context/LearnerDemoContext.tsx`, `frontend/src/data/demoPlatformStore.ts`

## 8. Last Completed Implementation Stage

The previous implementation stopped after implementing and wiring the main Instructor Portal frontend and backend foundation:

- Backend models/migrations and role-scoped APIs were implemented and migration-applied.
- Learner onboarding UI and Super Admin instructor/course review UI were implemented.
- Instructor routes, layout, navigation, dashboard, courses, wizard, curriculum, engagement, assessments, assignments, profile, tools, revenue, and payout screens were implemented.
- Learner wishlist/cart functionality and dynamic navbar counters were implemented in the existing demo-store architecture.
- The implementation reached a verification stage, where the frontend build exposed the shared `Button` `asChild` incompatibility.

## 9. Where the Previous Implementation Stopped

The previous implementation stopped at **frontend Instructor Portal build verification / stabilization**.

The backend foundation is complete and migration-applied; the main frontend implementation is in place. However, the production build was not completed successfully because Instructor pages use `asChild` with a `Button` component that does not support it. The next work was therefore to resolve this shared UI API incompatibility and then rerun/build the remaining Instructor and course-review verification.

## 10. Recommended Next Implementation Step

Do not begin new feature work. The first continuation step should be to fix the existing `Button`/`asChild` mismatch surgically:

1. Update `frontend/src/components/ui/button.tsx` to support `asChild` consistently, or replace its Instructor-page `asChild` wrappers with direct `Link`/`Button` composition.
2. Run `npm run build` and resolve only resulting frontend errors.
3. Add focused Vitest coverage for Instructor onboarding, Instructor route guards, and Super Admin course/instructor review.
4. Add real file-upload handling and media configuration for onboarding if the product requirement includes uploaded profile photos/resumes.
5. Replace demo wishlist/cart state with account-scoped backend APIs if the product requirement is real cross-session persistence.
6. Run Django tests only when explicitly approved to create a test database, despite the strict read-only audit rule.
