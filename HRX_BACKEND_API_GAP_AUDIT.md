# HRX LMS — Backend API & Database Gap Audit

**Audit Date:** 2026-12-16  
**Scope:** Strictly read-only inspection of `backend/` and `frontend/src/` in `enterprise-lms-admin`. No source files, migrations, frontend code, or database records were modified.

---

## 1. Executive Summary

The Django backend (`backend/`) currently implements **only Phase 1 (Project Foundation)** and **Phase 2 (Super Admin Authentication)**:

- **Implemented Backend Endpoints (5 total):**
  - `GET /api/v1/health/` (`apps.core.views.HealthCheckView` — `AllowAny`, executes `SELECT 1` against PostgreSQL)
  - `POST /api/v1/auth/login/` (`apps.accounts.views.LoginView` — `AllowAny`, enforces `has_portal_access`)
  - `POST /api/v1/auth/refresh/` (`apps.accounts.views.RefreshTokenView` — `AllowAny`, rotates & blacklists refresh tokens, re-verifies `has_portal_access`)
  - `POST /api/v1/auth/logout/` (`apps.accounts.views.LogoutView` — `IsSuperAdmin`, blacklists refresh token)
  - `GET /api/v1/auth/me/` (`apps.accounts.views.CurrentSuperAdminView` — `IsSuperAdmin`, returns `SuperAdminUserSerializer`)
- **Empty Stub Apps Registered in `INSTALLED_APPS` & `config/urls.py`:**
  - `apps.organizations` (`/api/v1/organizations/` -> `urlpatterns = []`, no models, no migrations)
  - `apps.audit` (`/api/v1/audit/` -> `urlpatterns = []`, no models, no migrations)
- **Readiness vs. the 11 Frontend Modules:**
  - **Modules 1–6 (Dashboard & Analytics, Courses, Categories, Modules & Media, Learners, Enrollments):** Frontend UI, state handling, and API clients are **fully implemented**, calling **21 distinct domain REST endpoints** (including `GET /api/v1/orders/recent/` for the Dashboard). All 21 domain endpoints currently return **HTTP `404`** because no LMS domain apps, models, serializers, views, or URLs exist on Django.
  - **Modules 7–11 (Orders & Payments full workspace, Assessments, Certificates, Reports, Settings):** Currently rendered in the frontend via `ModulePlaceholderPage` (except `Orders & Payments`, whose `GET /api/v1/orders/recent/` and `total_revenue` / `monthly_revenue` aggregates are already consumed by Dashboard Analytics). None have Django apps, models, or endpoints yet.
- **PostgreSQL Runtime Note:** Running `manage.py showmigrations` from the restricted terminal sandbox returned `OperationalError: connection timeout expired` against `localhost:5433`. Code-level migration coverage is verified directly from `backend/apps/*/migrations/` (`accounts/0001_initial.py` only; `core`, `organizations`, and `audit` have no concrete models or migrations).

---

## 2. Current Backend Inventory (Verified Files)

### 2.1 Configuration & Dependencies
- **`backend/requirements.txt`:** `Django>=5.1,<6.0`, `djangorestframework>=3.15,<4.0`, `djangorestframework-simplejwt>=5.4,<6.0`, `django-cors-headers>=4.6,<5.0`, `psycopg[binary]>=3.2,<4.0`, `python-dotenv>=1.0,<2.0`.
- **`backend/config/settings/base.py`:**
  - `AUTH_USER_MODEL = "accounts.User"`
  - `DATABASES["default"]["ENGINE"] = "django.db.backends.postgresql"` (configured via `POSTGRES_*` env vars)
  - `REST_FRAMEWORK`:
    - `DEFAULT_AUTHENTICATION_CLASSES`: `rest_framework_simplejwt.authentication.JWTAuthentication`
    - `DEFAULT_PERMISSION_CLASSES`: `apps.accounts.permissions.IsSuperAdmin`
    - `DEFAULT_PAGINATION_CLASS`: `rest_framework.pagination.PageNumberPagination`
    - `PAGE_SIZE`: `25`
  - `SIMPLE_JWT`: HS256, `ROTATE_REFRESH_TOKENS=True`, `BLACKLIST_AFTER_ROTATION=True`, `UPDATE_LAST_LOGIN=True`, `USER_ID_FIELD="id"`, custom claims `role="super_admin"`.
  - `CORS_ALLOWED_ORIGINS`: defaults to `http://localhost:5173,http://127.0.0.1:5173`.
  - `STATIC_URL` / `STATIC_ROOT` configured; **`MEDIA_URL` and `MEDIA_ROOT` are NOT configured**.

### 2.2 Existing Models & Database Tables
| App | Model / Built-in | Table Name | Fields / Notes | Migration Status |
|---|---|---|---|---|
| `apps.core` | `TimeStampedModel` (abstract) | *(none)* | `created_at`, `updated_at` | Abstract base only |
| `apps.core` | `UUIDTimeStampedModel` (abstract) | *(none)* | `id` (UUID PK), `created_at`, `updated_at` | Abstract base only |
| `apps.accounts` | `User` (`UUIDTimeStampedModel`, `AbstractBaseUser`, `PermissionsMixin`) | `accounts_user` (+ `accounts_user_groups`, `accounts_user_user_permissions`) | `id` (UUID), `email` (unique, `USERNAME_FIELD`), `full_name`, `password`, `is_active`, `is_staff`, `is_superuser`, `is_super_admin`, `last_login`, `created_at`, `updated_at`. Property: `has_portal_access` (`is_active and is_staff and is_superuser and is_super_admin`). | `apps/accounts/migrations/0001_initial.py` |
| `apps.organizations` | *(none)* | *(none)* | Stub docstring only | No migrations directory |
| `apps.audit` | *(none)* | *(none)* | Stub docstring only | No migrations directory |
| `token_blacklist` / Django core | `OutstandingToken`, `BlacklistedToken`, `Group`, `Permission`, `Session`, `ContentType`, `LogEntry` | Standard Django/SimpleJWT tables | Managed by third-party migrations | Built-in |

### 2.3 Cross-Cutting Backend vs. Frontend Mismatches
1. **DRF `PAGE_SIZE` vs. Frontend `page_size` Query Parameter:**
   - **Backend (`base.py`):** Uses `rest_framework.pagination.PageNumberPagination` with `PAGE_SIZE = 25` and **no** `page_size_query_param`.
   - **Frontend (`courses-api.ts`, `categories-api.ts`, `modules-api.ts`, `learners-api.ts`, `enrollments-api.ts`):** All list views send `?page=1&page_size=10` and calculate `totalPages = Math.max(1, Math.ceil(count / 10))`. Dropdown loaders (`ManualEnrollmentForm`, `ModulesListPage`, `EnrollmentsListPage`) also request `page_size=100`, while `fetchCourseCategories` (`CourseForm`) calls `GET /api/v1/categories/` with **no** `page_size` param.
   - **Impact:** Without a custom `StandardPageNumberPagination` (`page_size = 10`, `page_size_query_param = "page_size"`, `max_page_size = 100`), DRF silently ignores `page_size=10` / `page_size=100` and returns `25` items per page, breaking pagination math and truncating dropdown lists beyond 25 records.
2. **Numeric vs. String Serialization for `DecimalField`:**
   - **Frontend (`api.ts`):** `toNullableNumber` strictly requires `typeof value === "number" && Number.isFinite(value)` for `total_revenue`, `monthly_revenue[].revenue`, `enrollment_trends[].enrollments`, and `recent_transactions[].amount`. DRF's `DecimalField` defaults to `COERCE_DECIMAL_TO_STRING = True` (returning `"1250.00"`), which would cause `total_revenue` to fail type validation and render as unavailable (`null`), or `amount` to fall back to `0`. (`courses-api.ts` handles both `number` and `string` via `parseFloat`, whereas `api.ts` dashboard metrics/charts require JSON numbers.)
3. **Media Uploads (`FormData`) vs. JSON:**
   - `CourseForm` switches from `application/json` to `multipart/form-data` (`FormData`) when a thumbnail image file is selected. Backend settings currently lack `MEDIA_URL`, `MEDIA_ROOT`, and upload storage handling, and `CourseSerializer` must support both `MultiPartParser`/`FormParser` and `JSONParser`.
4. **Filter Query Parameter Naming (`course_id` vs. `course`):**
   - Frontend calls `?course_id=<uuid>` on both `GET /api/v1/modules/` and `GET /api/v1/enrollments/`. Any `django-filter` or manual `get_queryset()` filter must map `course_id`, not only `course`.

---

## 3. Module-by-Module Backend Gap Analysis

### Module 1: Dashboard & Analytics
- **Frontend Consumers:** [DashboardOverviewPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/DashboardOverviewPage.tsx), [AnalyticsTrendCharts.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/dashboard/AnalyticsTrendCharts.tsx), [RecentActivityTables.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/dashboard/RecentActivityTables.tsx), [api.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/lib/api.ts)
- **Existing API Endpoints & HTTP Methods:**
  - `GET /api/v1/health/` (used for backend & PostgreSQL readiness card; `AllowAny`).
- **Missing API Endpoints:**
  - `GET /api/v1/dashboard/overview/`
  - `GET /api/v1/dashboard/trends/?range=7d|30d|90d`
  - `GET /api/v1/enrollments/recent/?range=7d|30d|90d&limit=10`
  - `GET /api/v1/orders/recent/?range=7d|30d|90d&limit=10`
- **Existing Django Models & DB Tables:** None for KPIs, revenue, enrollments, learners, or courses (`accounts_user` only holds Super Admin users).
- **Missing Models & Relationships:** Aggregation queries depend on `Course`, `Learner`, `Enrollment`, and `Order` models/tables. No dedicated analytics table is strictly required if aggregated via indexed PostgreSQL queries (`TruncDate`/`TruncMonth`, `Sum`, `Count`).
- **Serializers, Views, URL Routes & Permissions:**
  - All 4 endpoints must require `IsSuperAdmin` (`permission_classes = [IsSuperAdmin]`).
  - Need read-only `APIView` classes (`DashboardOverviewView`, `DashboardTrendsView`, `RecentEnrollmentsView`, `RecentOrdersView`) with strict response serializers.
  - Expected URLs: `api/v1/dashboard/overview/`, `api/v1/dashboard/trends/` (plus `recent/` actions/routes under `enrollments` and `orders`).
- **Frontend/Backend Response Mismatches & Contract Requirements:**
  - `GET /api/v1/dashboard/overview/`: expects JSON **numbers** (or `null`) for `total_courses`, `total_learners`, `total_enrollments`, `total_revenue`; optional `currency` (`"USD"`), `updated_at` (ISO 8601). Returning stringified decimals for `total_revenue` breaks `toNullableNumber`.
  - `GET /api/v1/dashboard/trends/?range=`: expects `{ range, currency?, monthly_revenue: [{ label: string, revenue: number }], enrollment_trends: [{ label: string, enrollments: number }] }`. Non-numeric `revenue` or `enrollments` items are silently filtered out by the frontend.
  - `GET /api/v1/enrollments/recent/?range=&limit=10`: expects array or `{ results: [...] }` of `{ id, learner_name, learner_email, course_title, status, enrolled_at }`.
  - `GET /api/v1/orders/recent/?range=&limit=10`: expects array or `{ results: [...] }` of `{ id, order_number, learner_name, course_title, amount: number, currency?, status, created_at }`.
- **PostgreSQL Migration Requirements:** No standalone migration required for Dashboard itself, but depends on migrations creating `Course`, `Learner`, `Enrollment`, and `Order` tables with `db_index=True` on `created_at`, `enrolled_at`, and `status` for fast time-windowed aggregations.

---

### Module 2: Course Management
- **Frontend Consumers:** [CoursesListPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/courses/CoursesListPage.tsx), [CourseCreatePage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/courses/CourseCreatePage.tsx), [CourseEditPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/courses/CourseEditPage.tsx), [CourseDetailsPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/courses/CourseDetailsPage.tsx), [CourseForm.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/courses/CourseForm.tsx), [courses-api.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/lib/courses-api.ts)
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - `GET /api/v1/courses/?page=&page_size=&search=&status=`
  - `POST /api/v1/courses/`
  - `GET /api/v1/courses/:id/`
  - `PATCH /api/v1/courses/:id/`
  - *(Optional/Recommended)* `DELETE /api/v1/courses/:id/` (currently not wired in UI)
  - Dependency: `GET /api/v1/categories/` (fetched by `CourseForm` for category selection)
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `Course` (`UUIDTimeStampedModel`): `title` (`CharField(255)`, indexed), `description` (`TextField`), `category` (`ForeignKey(Category, on_delete=models.PROTECT, related_name="courses", null=True, blank=True)`), `category_name` (`CharField(150)`, blank=True fallback if category text is provided without FK), `thumbnail` (`ImageField(upload_to="courses/thumbnails/", null=True, blank=True)`), `thumbnail_url` (`URLField(max_length=500, null=True, blank=True)`), `price` (`DecimalField(max_digits=10, decimal_places=2, default=0)`), `currency` (`CharField(3, default="USD")`), `status` (`CharField(20, choices=["draft", "published", "archived"], default="draft", db_index=True)`).
- **Serializers, Views, URL Routes & Permissions:**
  - `CourseSerializer` / `CourseWriteSerializer`: must expose `id`, `title`, `description`, `category` (object `{ id, name }` or string name), `category_id`, `thumbnail_url` (or `thumbnail`), `price`, `currency`, `status`, `created_at`, `updated_at`.
  - `CourseViewSet` (`ModelViewSet`, `permission_classes = [IsSuperAdmin]`, `parser_classes = [JSONParser, MultiPartParser, FormParser]`).
  - Route: `api/v1/courses/` registered in `config/urls.py`.
- **Frontend/Backend Response Mismatches:**
  - `CourseForm` sends `application/json` (`thumbnail_url`, `price` as number) when no file is uploaded, OR `multipart/form-data` (`thumbnail` file, `price` as string, omits `thumbnail_url`) when an image file is uploaded. Backend must accept both formats seamlessly.
  - `CourseForm` sends both `category` (category name string) and optionally `category_id` (UUID). Backend must avoid failing validation if `category` is passed as a string name alongside `category_id`.
  - Pagination requires honoring `?page_size=10` (list) and `?page_size=100` (dropdowns in Modules/Enrollments).
- **PostgreSQL Migration Requirements:** Initial migration for new `courses` app (`courses_course` table) depending on `categories` (`0001_initial`) and `MEDIA_ROOT`/`MEDIA_URL` setup in `config/settings/base.py`. Add PostgreSQL index on `(status, -created_at)` and `title`.

---

### Module 3: Categories Management
- **Frontend Consumers:** [CategoriesListPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/categories/CategoriesListPage.tsx), [CategoryCreatePage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/categories/CategoryCreatePage.tsx), [CategoryEditPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/categories/CategoryEditPage.tsx), [DeleteCategoryDialog.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/categories/DeleteCategoryDialog.tsx), [categories-api.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/lib/categories-api.ts)
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - `GET /api/v1/categories/?page=&page_size=&search=&status=` (`active|inactive`)
  - `POST /api/v1/categories/`
  - `GET /api/v1/categories/:id/`
  - `PATCH /api/v1/categories/:id/`
  - `DELETE /api/v1/categories/:id/`
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `Category` (`UUIDTimeStampedModel`): `name` (`CharField(120)`, unique), `slug` (`SlugField(140)`, unique), `description` (`TextField`, blank=True), `status` (`CharField(20, choices=["active", "inactive"], default="active", db_index=True)`). Referenced by `Course.category`.
- **Serializers, Views, URL Routes & Permissions:**
  - `CategorySerializer`: `id`, `name`, `slug` (auto-slugify from `name` when omitted), `description`, `course_count` (`IntegerField(read_only=True)` via queryset `annotate(course_count=Count("courses"))`), `status`, `created_at`, `updated_at`.
  - `CategoryViewSet` (`ModelViewSet`, `permission_classes = [IsSuperAdmin]`). Catch `ProtectedError` on `DELETE` and return HTTP `400` or `409` with `{ "detail": "..." }` instead of a 500 error.
  - Route: `api/v1/categories/` registered in `config/urls.py`.
- **Frontend/Backend Response Mismatches:**
  - `CourseForm`'s `fetchCourseCategories` calls `GET /api/v1/categories/` without `page_size`; if more than 25 categories exist, paginated defaults will hide categories from the course form dropdown unless `page_size=100` or an unpaginated/expanded view is supported.
  - Frontend expects `course_count` as JSON number (or `null` if omitted); returning string values drops the count to `null`.
- **PostgreSQL Migration Requirements:** Migration creating `categories_category` table with unique index on `name` and `slug`, plus index on `status`.

---

### Module 4: Modules & Media
- **Frontend Consumers:** [ModulesListPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/modules/ModulesListPage.tsx), [ModuleCreatePage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/modules/ModuleCreatePage.tsx), [ModuleEditPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/modules/ModuleEditPage.tsx), [ModuleDetailsPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/modules/ModuleDetailsPage.tsx), [DeleteModuleDialog.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/modules/DeleteModuleDialog.tsx), [modules-api.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/lib/modules-api.ts)
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - `GET /api/v1/modules/?page=&page_size=&search=&course_id=&status=` (`draft|published`)
  - `POST /api/v1/modules/`
  - `GET /api/v1/modules/:id/`
  - `PATCH /api/v1/modules/:id/`
  - `DELETE /api/v1/modules/:id/`
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `CourseModule` (`UUIDTimeStampedModel`): `course` (`ForeignKey(Course, on_delete=models.CASCADE, related_name="modules")`), `title` (`CharField(255)`), `description` (`TextField`, blank=True), `order_index` (`PositiveIntegerField(default=1)`), `status` (`CharField(20, choices=["draft", "published"], default="draft", db_index=True)`).
  - `ModuleMediaItem` (`UUIDTimeStampedModel`): `module` (`ForeignKey(CourseModule, on_delete=models.CASCADE, related_name="media_items")`), `title` (`CharField(255)`), `media_type` (`CharField(20, choices=["video", "pdf", "document", "audio", "scorm", "link"])`), `url` (`URLField(max_length=1000)`), `duration_seconds` (`PositiveIntegerField(null=True, blank=True)`), `file_size_bytes` (`BigIntegerField(null=True, blank=True)`), `order_index` (`PositiveIntegerField(default=1)`).
- **Serializers, Views, URL Routes & Permissions:**
  - `ModuleMediaItemSerializer` nested inside `CourseModuleSerializer` with custom transactional `.create()` and `.update()` (replacing `media_items` only when `media_items` key is present in `PATCH` so partial `{ order_index }` or `{ status }` updates do not wipe media items).
  - `ModuleViewSet` (`ModelViewSet`, `permission_classes = [IsSuperAdmin]`, `select_related("course").prefetch_related("media_items")`).
  - Route: `api/v1/modules/` registered in `config/urls.py`.
- **Frontend/Backend Response Mismatches:**
  - **Partial `PATCH` vs. Full Nested `media_items`:** `ModulesListPage` sends `{ order_index: n }` alone when reordering. If `ModuleSerializer.update()` checks `media_items` unconditionally, `{ order_index }` could accidentally clear media items unless guarded by `if "media_items" in validated_data`.
  - **Swapping `order_index` Without Unique Collision:** `ModulesListPage` swaps two modules' `order_index` via two sequential `PATCH /api/v1/modules/:id/` calls. A non-deferrable `UniqueConstraint(fields=["course", "order_index"])` in PostgreSQL will fail with `IntegrityError` on the first `PATCH`; avoid a strict DB unique constraint or use an explicit `INITIALLY DEFERRED` constraint / non-unique ordering index `(course, order_index)`.
  - **`file_size_bytes` Width:** Must use `BigIntegerField` (not `IntegerField`) in PostgreSQL for video files >= 2 GB.
  - **Filter Param:** Frontend passes `course_id`, not `course`, and expects `course_title` alongside `course_id`.
- **PostgreSQL Migration Requirements:** Migration creating `modules_coursemodule` and `modules_modulemediaitem` tables (with `BigIntegerField` for `file_size_bytes` and index on `(course_id, order_index)`).

---

### Module 5: Learner Management
- **Frontend Consumers:** [LearnersListPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/learners/LearnersListPage.tsx), [LearnerDetailsPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/learners/LearnerDetailsPage.tsx), [LearnerCreatePage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/learners/LearnerCreatePage.tsx), [LearnerCreateForm.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/learners/LearnerCreateForm.tsx), [LearnerStatusConfirmDialog.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/learners/LearnerStatusConfirmDialog.tsx), [useLearnerDetail.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/hooks/useLearnerDetail.ts), [learners-api.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/lib/learners-api.ts)
- **Existing API Endpoints & HTTP Methods:** None for learners (`accounts` only provides `/api/v1/auth/login/`, `/refresh/`, `/logout/`, `/me/` for Super Admins).
- **Missing API Endpoints:**
  - `GET /api/v1/learners/?page=&page_size=&search=&status=` (`active|inactive|suspended`)
  - `POST /api/v1/learners/`
  - `GET /api/v1/learners/:id/`
  - `PATCH /api/v1/learners/:id/` (`{ status: "active" | "inactive" | "suspended" }`)
  - `GET /api/v1/learners/:id/enrollments/` (fallback called by `useLearnerDetail` if `enrollments` is `null` in detail response)
- **Existing Django Models & DB Tables:**
  - `accounts.User` (`accounts_user`) exists for Super Admin authentication. **No `Learner` model or `apps.organizations.Organization` model exists.**
- **Missing Models & Relationships:**
  - `Learner` (`UUIDTimeStampedModel`) — either standalone directory model (preserving strict separation from Super Admin portal auth in `accounts_user`) or linked via optional `OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True)` with `is_super_admin=False, is_staff=False, is_superuser=False`:
    - `full_name` (`CharField(150)`)
    - `email` (`EmailField(255, unique=True)`)
    - `phone` (`CharField(40, blank=True, null=True)`)
    - `organization` (`CharField(200, blank=True, null=True)` and/or optional `ForeignKey("organizations.Organization", null=True, blank=True)`)
    - `department` (`CharField(150, blank=True, null=True)`)
    - `status` (`CharField(20, choices=["active", "inactive", "suspended"], default="active", db_index=True)`)
    - `last_login_at` (`DateTimeField(null=True, blank=True)`)
- **Serializers, Views, URL Routes & Permissions:**
  - `LearnerListSerializer` / `LearnerDetailSerializer`: exposes `id`, `full_name`, `email`, `phone`, `organization`, `department`, `status`, `registered_at` (mapped from `created_at`), `last_login_at`, `enrollments_count`, and optionally nested `enrollments` on retrieve (`LearnerEnrollmentSummarySerializer`).
  - `LearnerViewSet` (`ModelViewSet`, `permission_classes = [IsSuperAdmin]`, `@action(detail=True, methods=["get"]) def enrollments(...)`).
  - Route: `api/v1/learners/` registered in `config/urls.py`.
- **Frontend/Backend Response Mismatches:**
  - **No-Password Manual Creation:** `LearnerCreateForm` sends `{ full_name, email, phone?, organization?, department?, status }` without a password. If `Learner` writes to `accounts.User`, it must use `set_unusable_password()` and enforce `is_super_admin=False` so learners can never obtain Super Admin tokens (`has_portal_access == False`). Keeping `Learner` as a dedicated `learners_learner` table (without granting login access to the Super Admin portal) cleanly avoids polluting `accounts_user`.
  - **Field Aliasing:** Frontend normalizer accepts `registered_at ?? date_joined ?? created_at` and `last_login_at ?? last_login`.
- **PostgreSQL Migration Requirements:** Migration creating `learners_learner` table (unique lowercase/CI index on `email`, index on `(status, -created_at)`). Note: if `apps.organizations` is activated for FK linkage, create `organizations_organization` migration first.

---

### Module 6: Enrollments
- **Frontend Consumers:** [EnrollmentsListPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/enrollments/EnrollmentsListPage.tsx), [EnrollmentDetailsPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/enrollments/EnrollmentDetailsPage.tsx), [EnrollmentCreatePage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/enrollments/EnrollmentCreatePage.tsx), [ManualEnrollmentForm.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/enrollments/ManualEnrollmentForm.tsx), [CancelEnrollmentDialog.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/enrollments/CancelEnrollmentDialog.tsx), [enrollments-api.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/lib/enrollments-api.ts), [useEnrollmentDetail.ts](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/hooks/useEnrollmentDetail.ts)
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - `GET /api/v1/enrollments/?page=&page_size=&search=&course_id=&status=` (`active|completed|cancelled`)
  - `POST /api/v1/enrollments/` (`{ learner_id, course_id, status? }`)
  - `GET /api/v1/enrollments/:id/`
  - `PATCH /api/v1/enrollments/:id/` (`{ status: "cancelled", cancellation_reason? }`)
  - `GET /api/v1/enrollments/recent/?range=7d|30d|90d&limit=10` (consumed by Dashboard Analytics)
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `Enrollment` (`UUIDTimeStampedModel`):
    - `learner` (`ForeignKey(Learner, on_delete=models.CASCADE, related_name="enrollments")`)
    - `course` (`ForeignKey(Course, on_delete=models.PROTECT, related_name="enrollments")`)
    - `enrolled_at` (`DateTimeField(auto_now_add=True, db_index=True)`)
    - `progress_percent` (`PositiveSmallIntegerField(default=0, validators=[MinValueValidator(0), MaxValueValidator(100)])`)
    - `status` (`CharField(20, choices=["active", "completed", "cancelled"], default="active", db_index=True)`)
    - `completed_at` (`DateTimeField(null=True, blank=True)`)
    - `cancelled_at` (`DateTimeField(null=True, blank=True)`)
    - `cancellation_reason` (`TextField(blank=True, null=True)`)
    - Conditional unique constraint (`UniqueConstraint(fields=["learner", "course"], condition=Q(status__in=["active", "completed"]), name="uniq_active_learner_course_enrollment")`) so cancelled enrollments do not block re-enrollment.
- **Serializers, Views, URL Routes & Permissions:**
  - `EnrollmentSerializer`: accept writeable `learner_id` / `course_id`, return flattened `learner_id`, `learner_name`, `learner_email`, `learner_status`, `course_id`, `course_title`, `course_category`, `course_status`, `enrolled_at`, `progress_percent`, `status`, `completed_at`, `cancelled_at`, `cancellation_reason`, `updated_at`.
  - `EnrollmentViewSet` (`ModelViewSet`, `permission_classes = [IsSuperAdmin]`, `select_related("learner", "course", "course__category")`). On `PATCH` setting `status="cancelled"`, auto-set `cancelled_at = timezone.now()`; on `status="completed"`, auto-set `completed_at` and `progress_percent=100` if needed.
  - Route: `api/v1/enrollments/` registered in `config/urls.py`.
- **Frontend/Backend Response Mismatches:**
  - List filter expects `course_id` query param (not `course`) and `search` across `learner__full_name`, `learner__email`, and `course__title`.
  - `EnrollmentCreatePage` navigates immediately to `/enrollments/:id` when `POST` returns `{ id }`.
- **PostgreSQL Migration Requirements:** Migration creating `enrollments_enrollment` table with partial `UniqueConstraint` (supported natively in PostgreSQL) and indexes on `(status, -enrolled_at)`, `learner_id`, and `course_id`.

---

### Module 7: Orders & Payments
- **Frontend Consumers:**
  - **Already Active API Calls:** [DashboardOverviewPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/DashboardOverviewPage.tsx) and [RecentActivityTables.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/components/dashboard/RecentActivityTables.tsx) call `GET /api/v1/orders/recent/?range=&limit=10`, plus `GET /api/v1/dashboard/overview/` (`total_revenue`) and `GET /api/v1/dashboard/trends/` (`monthly_revenue`).
  - **Module Page:** `/orders-payments` currently renders [ModulePlaceholderPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/ModulePlaceholderPage.tsx).
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - **Immediately needed by Dashboard:** `GET /api/v1/orders/recent/?range=7d|30d|90d&limit=10`
  - **Needed for Orders & Payments UI:** `GET /api/v1/orders/`, `GET /api/v1/orders/:id/`, `POST /api/v1/orders/:id/refund/` (or `PATCH /api/v1/orders/:id/`), `GET /api/v1/payments/`
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `Order` (`UUIDTimeStampedModel`): `order_number` (unique `CharField(40)`), `learner` (`ForeignKey(Learner)`), `course` (`ForeignKey(Course)`), `enrollment` (`OneToOneField(Enrollment, null=True, blank=True)`), `amount` (`DecimalField(10, 2)`), `currency` (`CharField(3, default="USD")`), `status` (`pending|processing|paid|succeeded|failed|refunded`), `paid_at` (`DateTimeField(null=True, blank=True)`).
  - `PaymentTransaction` (`UUIDTimeStampedModel`): `order` (`ForeignKey(Order, related_name="transactions")`), `provider` (`CharField(50)`), `provider_reference` (`CharField(128)`), `amount`, `currency`, `status`, `metadata` (`JSONField`).
- **Serializers, Views, URL Routes & Permissions:** `OrderSerializer`, `PaymentTransactionSerializer`, `OrderViewSet` (`IsSuperAdmin`), routed at `api/v1/orders/`.
- **Frontend/Backend Response Mismatches:** `RecentActivityTables` & `api.ts` expect numeric `amount` (`typeof === "number"`), `order_number`, `learner_name`, `course_title`, `currency`, `status` (`paid|succeeded|pending|processing|failed|refunded`), `created_at`. Status mapping in `RecentActivityTables` handles `paid`, `succeeded`, `pending`, `processing`, `failed`, `refunded`.
- **PostgreSQL Migration Requirements:** Migration creating `orders_order` and `orders_paymenttransaction` tables with unique index on `order_number`, index on `(status, -created_at)`, and numeric `NUMERIC(10,2)` amounts.

---

### Module 8: Assessments
- **Frontend Consumers:** `/assessments` renders [ModulePlaceholderPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/ModulePlaceholderPage.tsx) (no API client yet).
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - `GET / POST /api/v1/assessments/`
  - `GET / PATCH / DELETE /api/v1/assessments/:id/`
  - `GET / POST /api/v1/assessments/:id/questions/` & `PATCH / DELETE /api/v1/assessments/:id/questions/:question_id/`
  - `GET /api/v1/assessments/:id/attempts/` (learner submissions & scores)
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `Assessment` (`UUIDTimeStampedModel`): `course` (`ForeignKey(Course)`), optional `module` (`ForeignKey(CourseModule, null=True, blank=True)`), `title`, `description`, `passing_score_percent` (`PositiveSmallIntegerField`), `time_limit_minutes` (`PositiveIntegerField(null=True)`), `max_attempts` (`PositiveSmallIntegerField(default=3)`), `status` (`draft|published|archived`).
  - `AssessmentQuestion` (`UUIDTimeStampedModel`): `assessment` (`ForeignKey(Assessment, related_name="questions")`), `question_type` (`mcq|multi_select|true_false|short_answer`), `prompt`, `points`, `order_index`, `options` (`JSONField` or `QuestionOption` child table).
  - `AssessmentAttempt` (`UUIDTimeStampedModel`): `assessment` (`ForeignKey(Assessment)`), `learner` (`ForeignKey(Learner)`), `enrollment` (`ForeignKey(Enrollment)`), `score_percent`, `passed` (`BooleanField`), `submitted_at`, `answers` (`JSONField`).
- **Serializers, Views, URL Routes & Permissions:** `AssessmentViewSet`, `QuestionViewSet`, `AssessmentAttemptReadOnlyViewSet` protected by `IsSuperAdmin`, routed at `api/v1/assessments/`.
- **Frontend/Backend Response Mismatches:** None yet (frontend UI not yet built; design backend contract directly around `course_id` + pagination + status conventions used in Phases 3–7).
- **PostgreSQL Migration Requirements:** Migration creating `assessments_assessment`, `assessments_question`, and `assessments_attempt` tables referencing `courses_course`, `modules_coursemodule`, `learners_learner`, and `enrollments_enrollment`.

---

### Module 9: Certificates
- **Frontend Consumers:** `/certificates` renders [ModulePlaceholderPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/ModulePlaceholderPage.tsx) (no API client yet).
- **Existing API Endpoints & HTTP Methods:** None.
- **Missing API Endpoints:**
  - `GET / POST /api/v1/certificates/templates/` & `GET / PATCH / DELETE /api/v1/certificates/templates/:id/`
  - `GET / POST /api/v1/certificates/` (list issued credentials, manual issuance)
  - `GET /api/v1/certificates/:id/`
  - `POST /api/v1/certificates/:id/revoke/` (or `PATCH` status)
  - *(Optional public verification)* `GET /api/v1/certificates/verify/:certificate_code/`
- **Existing Django Models & DB Tables:** None.
- **Missing Models & Relationships:**
  - `CertificateTemplate` (`UUIDTimeStampedModel`): `name`, `course` (`ForeignKey(Course, null=True, blank=True)`), `title_text`, `body_template`, `signatory_name`, `is_active`.
  - `IssuedCertificate` (`UUIDTimeStampedModel`): `certificate_code` (unique `CharField(64)`), `learner` (`ForeignKey(Learner)`), `course` (`ForeignKey(Course)`), `enrollment` (`OneToOneField(Enrollment)`), `template` (`ForeignKey(CertificateTemplate, null=True)`), `issued_at`, `expires_at` (nullable), `status` (`issued|revoked`), `revoked_at` (nullable), `revocation_reason`, `file_url` / `pdf_file`.
- **Serializers, Views, URL Routes & Permissions:** `CertificateTemplateViewSet`, `IssuedCertificateViewSet` protected by `IsSuperAdmin` (except optional public verification endpoint if explicitly requested later), routed at `api/v1/certificates/`.
- **Frontend/Backend Response Mismatches:** None yet (frontend UI not yet built).
- **PostgreSQL Migration Requirements:** Migration creating `certificates_certificatetemplate` and `certificates_issuedcertificate` tables with unique index on `certificate_code`.

---

### Module 10: Reports
- **Frontend Consumers:** `/reports` renders [ModulePlaceholderPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/ModulePlaceholderPage.tsx) (no API client yet).
- **Existing API Endpoints & HTTP Methods:**
  - `apps.audit` is wired at `/api/v1/audit/` in `config/urls.py`, but `apps/audit/urls.py` has `urlpatterns = []` and `apps/audit/models.py` is empty. No reporting endpoints exist.
- **Missing API Endpoints:**
  - `GET /api/v1/reports/enrollments/?from=&to=&course_id=&status=`
  - `GET /api/v1/reports/completions/?from=&to=&course_id=`
  - `GET /api/v1/reports/revenue/?from=&to=&currency=`
  - `GET /api/v1/reports/learners/?from=&to=&organization=`
  - `GET /api/v1/reports/export/?type=enrollments|completions|revenue|learners&format=csv`
  - `GET /api/v1/audit/logs/` (to activate existing `apps.audit` app)
- **Existing Django Models & DB Tables:** None (`apps/audit/models.py` is a stub).
- **Missing Models & Relationships:**
  - `AuditLog` (`UUIDTimeStampedModel` in `apps.audit`): `actor` (`ForeignKey(settings.AUTH_USER_MODEL)`), `action` (`CharField(64)`), `target_type` (`CharField(64)`), `target_id` (`CharField(64)`), `metadata` (`JSONField`), `ip_address` (`GenericIPAddressField(null=True)`).
  - Optional `ReportExportJob` (`UUIDTimeStampedModel`) if async exports are needed; synchronous CSV streaming views suffice initially.
- **Serializers, Views, URL Routes & Permissions:** `AuditLogReadOnlyViewSet` under `/api/v1/audit/`, `ReportsViewSet` / dedicated report `APIView` classes under `/api/v1/reports/`, all requiring `IsSuperAdmin`.
- **Frontend/Backend Response Mismatches:** None yet (frontend UI not yet built; CSV export views must bypass JSON-only renderer assumptions or return `text/csv` via `HttpResponse` / `StreamingHttpResponse`).
- **PostgreSQL Migration Requirements:** Migration creating `audit_auditlog` table (index on `(target_type, target_id)` and `-created_at`); reporting endpoints query indexed tables from Modules 2, 5, 6, 7, 8, and 9.

---

### Module 11: Settings
- **Frontend Consumers:** `/settings` renders [ModulePlaceholderPage.tsx](file:///C:/Users/rohit%20kumar/.gemini/antigravity/scratch/enterprise-lms-admin/frontend/src/pages/ModulePlaceholderPage.tsx) (no API client yet). `TopNavBar` / `AuthContext` only read `GET /api/v1/auth/me/`.
- **Existing API Endpoints & HTTP Methods:** None (all settings are static environment variables in `config/settings/base.py`; `GET /api/v1/auth/me/` is read-only).
- **Missing API Endpoints:**
  - `GET / PATCH /api/v1/settings/` (global portal settings)
  - *(Optional for Super Admin security settings)* `POST /api/v1/auth/change-password/` and `PATCH /api/v1/auth/me/`
- **Existing Django Models & DB Tables:** Only `accounts_user` (for `full_name` / `email` / `password` of Super Admin). No portal settings table.
- **Missing Models & Relationships:**
  - `PlatformSettings` (`UUIDTimeStampedModel`, singleton pattern enforced via fixed `singleton_key=True` unique constraint): `portal_name` (default `"HRX LMS"`), `support_email`, `default_currency` (`"USD"`), `timezone`, `default_page_size`, `allow_manual_enrollments`, `certificate_auto_issue`, `assessment_default_pass_score`, `session_timeout_minutes`, `updated_by` (`ForeignKey(settings.AUTH_USER_MODEL, null=True)`).
- **Serializers, Views, URL Routes & Permissions:** `PlatformSettingsSerializer` + `PlatformSettingsView` (`RetrieveUpdateAPIView`, `permission_classes = [IsSuperAdmin]`), routed at `api/v1/settings/`.
- **Frontend/Backend Response Mismatches:** None yet (frontend UI not yet built).
- **PostgreSQL Migration Requirements:** Migration creating `settings_platformsettings` (or `core_platformsettings`) singleton table + unique boolean key constraint.

---

## 4. Recommended Implementation & Migration Sequence

To satisfy frontend dependencies cleanly without breaking existing Phases 1–7:
1. **Shared DRF Infrastructure (`apps.core` + `config/settings/base.py`):**
   - Add `StandardPageNumberPagination` (`page_size = 10`, `page_size_query_param = "page_size"`, `max_page_size = 100`) so `?page_size=10` and `?page_size=100` match the frontend.
   - Configure `MEDIA_URL` / `MEDIA_ROOT` and ensure decimal monetary fields serialize as JSON numbers where Dashboard analytics requires `number`.
2. **Wave 1 — Core Catalog & Learners (Unlocks Phases 3, 4, 5, 6 UI):**
   - `categories` -> `courses` -> `modules` -> `learners` (keeping `accounts_user` Super Admin authentication isolated and intact).
3. **Wave 2 — Enrollments, Orders & Dashboard Analytics (Unlocks Phase 7 + Dashboard KPIs, Charts & Tables):**
   - `enrollments` -> `orders` -> `dashboard` (`overview`, `trends`, `enrollments/recent`, `orders/recent`).
4. **Wave 3 — Remaining Placeholder Modules (Phases 8+):**
   - `assessments` -> `certificates` -> `audit` & `reports` -> `settings`.
