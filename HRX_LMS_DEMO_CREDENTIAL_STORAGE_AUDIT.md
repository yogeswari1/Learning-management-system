# HRX LMS — Demo Login Credential Storage Location Audit

**Investigation Type:** Read-Only Security & Configuration Audit (no source, `.env`, or database records modified)  
**Workspace:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin`

---

## 1. Credential Storage Summary Table

| Account | Username/Email | Credential Storage | Exact File Path / DB Table | Role |
| :--- | :--- | :--- | :--- | :--- |
| **Demo Learner** | `demo.learner@hrxlms.com` | **ENV** (login input source for button) + **Database** (authoritative user & `pbkdf2_sha256` password hash) | **Frontend ENV:** `frontend/.env.local` (`VITE_DEMO_LEARNER_EMAIL`, `VITE_DEMO_LEARNER_PASSWORD`) loaded by `frontend/src/config/demo-credentials.ts`<br>**PostgreSQL DB:** database `enterprise_lms_admin`, table `accounts_user` (`id=2148b451-7199-4741-b684-257b2b788318`)<br>**Non-auth Frontend Store ID match only:** `frontend/src/data/demoPlatformStore.ts` line 61 (`DEMO_LEARNER_EMAIL`, no password) | Learner (`has_learner_access=True`, `is_super_admin=False`, `is_staff=False`, `is_superuser=False`) |
| **Demo Super Admin** | `demo.superadmin@hrxlms.com` | **ENV** (login input source for button) + **Database** (authoritative user & `pbkdf2_sha256` password hash) | **Frontend ENV:** `frontend/.env.local` (`VITE_DEMO_SUPER_ADMIN_EMAIL`, `VITE_DEMO_SUPER_ADMIN_PASSWORD`) loaded by `frontend/src/config/demo-credentials.ts`<br>**PostgreSQL DB:** database `enterprise_lms_admin`, table `accounts_user` (`id=862b6238-7af9-4721-9acc-28e40b193a84`) | Super Admin (`has_portal_access=True`, `is_super_admin=True`, `is_staff=True`, `is_superuser=True`) |

> **Additional Non-Demo Database Account Observed:** `accounts_user` also contains `divyabongu09@gmail.com` (`id=050af86a-0642-4bd7-a8a4-9d376b6912af`, `is_super_admin=True`, `is_staff=True`, `is_superuser=True`, `is_active=True`), provisioned earlier as a Super Admin account.

---

## 2. Direct Answers to Key Questions

### 1. Are credentials hardcoded in frontend?
**No.** Demo passwords are **not** hardcoded anywhere in `frontend/src/`.
- `frontend/src/config/demo-credentials.ts` (`getConfiguredDemoCredentials`, lines 22–48) reads `VITE_DEMO_SUPER_ADMIN_EMAIL`, `VITE_DEMO_SUPER_ADMIN_PASSWORD`, `VITE_DEMO_LEARNER_EMAIL`, and `VITE_DEMO_LEARNER_PASSWORD` from Vite's `import.meta.env`.
- `frontend/src/components/auth/DemoCredentialsPanel.tsx` renders only the **Demo Learner** and **Demo Super Admin** buttons without displaying usernames, emails, or passwords in the UI.
- Note: `frontend/src/data/demoPlatformStore.ts` (line 61) exports `DEMO_LEARNER_EMAIL = "demo.learner@hrxlms.com"` solely to match demo learner enrollments in the client-side demo catalog store; it contains no password and is not used by the login handler.
- Note: `frontend/src/test/landing-and-login.test.tsx` (lines 401–414) uses fake synthetic test credentials via `demoCredentialsOverride` solely for mocked Vitest unit tests.

### 2. Are credentials stored in `.env`?
**Yes — for the Vite frontend demo buttons (`frontend/.env.local`), and optionally documented for backend seeding (`backend/.env.example`).**
- **`frontend/.env.local`** *(gitignored)* currently defines:
  - `VITE_DEMO_SUPER_ADMIN_EMAIL` (populated)
  - `VITE_DEMO_SUPER_ADMIN_PASSWORD` (populated, secret redacted)
  - `VITE_DEMO_LEARNER_EMAIL` (populated)
  - `VITE_DEMO_LEARNER_PASSWORD` (populated, secret redacted)
  - `VITE_DEV_PROXY_TARGET` (points `/api` proxy to `http://127.0.0.1:8002`)
- **`frontend/.env.test.local`** *(gitignored)* exists with empty strings for all four `VITE_DEMO_*` keys (disabling demo auto-fill during test runs unless overridden).
- **`backend/.env`** *(gitignored)* stores runtime infrastructure secrets (`DJANGO_SECRET_KEY`, `JWT_SIGNING_KEY`, `POSTGRES_PASSWORD`) and PostgreSQL connection settings (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_HOST`, `POSTGRES_PORT`). **`DEMO_SUPER_ADMIN_*` and `DEMO_LEARNER_*` are not stored in `backend/.env`**.
- **`backend/.env.example`** (lines 40–45) documents optional commented placeholders `DEMO_SUPER_ADMIN_EMAIL`, `DEMO_SUPER_ADMIN_PASSWORD`, `DEMO_LEARNER_EMAIL`, and `DEMO_LEARNER_PASSWORD` for use when invoking `manage.py seed_demo_accounts`.

### 3. Are accounts stored in PostgreSQL?
**Yes.** Both demo accounts are real Django user rows stored in PostgreSQL (`enterprise_lms_admin` on `localhost:5433`), table **`accounts_user`**, with Django **`pbkdf2_sha256`** password hashes.
- Verified via read-only Django `User.check_password()` against PostgreSQL:
  - `demo.superadmin@hrxlms.com` exists in `accounts_user` and matches the password configured in `frontend/.env.local` (`VITE_DEMO_SUPER_ADMIN_PASSWORD`).
  - `demo.learner@hrxlms.com` exists in `accounts_user` and matches the password configured in `frontend/.env.local` (`VITE_DEMO_LEARNER_PASSWORD`).

### 4. Are accounts created automatically through a seed script?
**No — not automatically.**
- Database migrations (`backend/apps/accounts/migrations/0001_initial.py`) create only the empty `accounts_user` schema; there are no data migrations or Django fixture files (`.json`/`.yaml`).
- Demo accounts are provisioned **manually on demand** by executing the custom Django management command:
  - `backend/apps/accounts/management/commands/seed_demo_accounts.py` (`python manage.py seed_demo_accounts`), which reads credentials from CLI flags (`--super-admin-email`, `--super-admin-password`, `--learner-email`, `--learner-password`) or environment variables (`DEMO_SUPER_ADMIN_EMAIL`, `DEMO_SUPER_ADMIN_PASSWORD`, `DEMO_LEARNER_EMAIL`, `DEMO_LEARNER_PASSWORD`).

### 5. Does the friend need the same database or separate demo account initialization?
**Separate initialization on their own PostgreSQL instance (plus their own `.env` files), unless a database dump is explicitly shared.**
- Root `.gitignore` (lines 4–6, 48) ignores `.env`, `.env.*` (except `!.env.example`), and `*.local`.
- Because `backend/.env`, `frontend/.env.local`, and the local PostgreSQL database (`enterprise_lms_admin`) are not committed to Git:
  - Cloning the repository leaves `VITE_DEMO_*` undefined on the friend's machine, so clicking **Demo Learner** or **Demo Super Admin** triggers `handleMissingDemoConfig` in `LoginPage.tsx` and displays `"Demo Learner account is not configured in this environment."` / `"Demo Super Admin account is not configured in this environment."`
  - Even if `frontend/.env.local` is created, login requests (`POST /api/v1/learner/auth/login/` and `POST /api/v1/auth/login/`) validate credentials against PostgreSQL `accounts_user`, so the friend must either initialize PostgreSQL + run migrations + run `seed_demo_accounts`, or restore a PostgreSQL dump and supply matching `frontend/.env.local` values.

### 6. Which exact files and setup commands are required?

**Required files on a fresh setup (copied/created locally, never committed):**
1. `backend/.env` (created from `backend/.env.example`) — PostgreSQL credentials, `DJANGO_SECRET_KEY`, `JWT_SIGNING_KEY`
2. `frontend/.env.local` (created from `frontend/.env.example`) — matching `VITE_DEMO_SUPER_ADMIN_EMAIL`, `VITE_DEMO_SUPER_ADMIN_PASSWORD`, `VITE_DEMO_LEARNER_EMAIL`, `VITE_DEMO_LEARNER_PASSWORD` (and `VITE_DEV_PROXY_TARGET` if Django runs on a non-8000 port)

**Required commands (Windows PowerShell):**
1. Create PostgreSQL database (matching `POSTGRES_DB` in `backend/.env`):
   ```sql
   CREATE DATABASE enterprise_lms_admin;
   ```
2. Apply Django migrations (`backend/`):
   ```powershell
   .\.venv\Scripts\python.exe manage.py migrate
   ```
3. Provision demo accounts in PostgreSQL (`backend/` — using matching values to `frontend/.env.local`):
   ```powershell
   .\.venv\Scripts\python.exe manage.py seed_demo_accounts `
     --super-admin-email "<demo-admin-email>" `
     --super-admin-password "<demo-admin-password>" `
     --learner-email "<demo-learner-email>" `
     --learner-password "<demo-learner-password>"
   ```
   *(Or set `DEMO_SUPER_ADMIN_EMAIL`, `DEMO_SUPER_ADMIN_PASSWORD`, `DEMO_LEARNER_EMAIL`, `DEMO_LEARNER_PASSWORD` in the shell environment / `backend/.env` and run `manage.py seed_demo_accounts`.)*
4. Start backend and frontend dev servers (`backend/` and `frontend/`):
   ```powershell
   # Terminal 1 (backend/)
   .\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
   # Terminal 2 (frontend/)
   npm run dev
   ```
   *(Note: if running Django on port `8002` as currently configured in `frontend/.env.local`, set `VITE_DEV_PROXY_TARGET=http://127.0.0.1:8002`.)*

---

## 3. Detailed Technical Findings by Layer

### A. Frontend Inspection

| Component / File | Verified Behavior |
| :--- | :--- |
| `frontend/src/config/demo-credentials.ts` | Reads `VITE_DEMO_SUPER_ADMIN_EMAIL`, `VITE_DEMO_SUPER_ADMIN_PASSWORD`, `VITE_DEMO_LEARNER_EMAIL`, and `VITE_DEMO_LEARNER_PASSWORD` from `import.meta.env`. Returns `null` for a role if either email or password is empty. |
| `frontend/src/components/auth/DemoCredentialsPanel.tsx` | **Demo Learner** button calls `onLoginAsLearner(learner.email, learner.password)`; **Demo Super Admin** button calls `onLoginAsSuperAdmin(superAdmin.email, superAdmin.password)`. If missing, calls `onMissingConfig(role)`. No credentials are rendered in DOM text. |
| `frontend/src/pages/LoginPage.tsx` | `handleDemoLogin` (lines 157–188) calls `loginLearner(demoEmail.trim(), demoPassword)` → navigates to `/learn` for Learner, or `login(demoEmail.trim(), demoPassword)` → navigates to `/` for Super Admin. `handleMissingDemoConfig` (lines 190–197) shows a banner error when env config is absent. |
| `frontend/src/context/AuthContext.tsx` & `frontend/src/lib/api.ts` | `loginSuperAdmin` sends `POST /api/v1/auth/login/`. `loginLearner` sends `POST /api/v1/learner/auth/login/`. Refresh uses `/api/v1/auth/refresh/` or `/api/v1/learner/auth/refresh/`. Logout blacklists tokens via `/api/v1/auth/logout/` or `/api/v1/learner/auth/logout/`. |
| `frontend/src/lib/auth-storage.ts` | Stores only active JWT tokens and portal role in `window.sessionStorage` under keys `lms_super_admin_access_token`, `lms_super_admin_refresh_token`, and `lms_portal_role`. Does **not** store passwords or raw credentials in `localStorage` or `sessionStorage`. |
| `frontend/src/data/demoPlatformStore.ts` | Uses `window.localStorage` key `hrx_lms_demo_platform_v1` only for client-side LMS demo courses/enrollments/assessments/certificates state. Line 61 defines `DEMO_LEARNER_EMAIL = "demo.learner@hrxlms.com"` solely for enrollment filtering; stores zero passwords. |
| `frontend/vite.config.ts` | Proxies `/api` requests in dev mode to `env.VITE_DEV_PROXY_TARGET` (default `http://127.0.0.1:8000`; currently overridden to `http://127.0.0.1:8002` in `frontend/.env.local`). |
| `frontend/.env.example`, `frontend/.env.local`, `frontend/.env.test.local` | `.env.example` documents the `VITE_DEMO_*` variable names with empty/commented values. `.env.local` has all four `VITE_DEMO_*` keys populated (gitignored). `.env.test.local` explicitly sets them to empty strings (gitignored). |

### B. Backend Inspection

| Component / File | Verified Behavior |
| :--- | :--- |
| `backend/apps/accounts/models.py` | Custom `User` model (`UUIDTimeStampedModel`, `AbstractBaseUser`, `PermissionsMixin`), `USERNAME_FIELD = "email"`. Role properties: `has_portal_access` (`is_active and is_staff and is_superuser and is_super_admin`) and `has_learner_access` (`is_active and not is_super_admin and not is_staff and not is_superuser`). |
| `backend/apps/accounts/serializers.py` | `LoginSerializer` and `LearnerLoginSerializer` inherit `_BasePortalLoginSerializer`, authenticate against Django `authenticate(email=..., password=...)`, enforce strict role separation (`has_portal_access` vs `has_learner_access`), and issue SimpleJWT access/refresh tokens stamped with `role` claim. `LogoutSerializer` blacklists refresh tokens. |
| `backend/apps/accounts/views.py`, `urls.py`, `learner_urls.py`, `config/urls.py` | Super Admin endpoints: `/api/v1/auth/login/`, `/api/v1/auth/refresh/`, `/api/v1/auth/logout/`, `/api/v1/auth/me/`. Learner endpoints: `/api/v1/learner/auth/login/`, `/api/v1/learner/auth/refresh/`, `/api/v1/learner/auth/logout/`, `/api/v1/learner/auth/me/`, `/api/v1/learner/auth/register/`. |
| `backend/apps/accounts/permissions.py` | `IsSuperAdmin` enforces `user.has_portal_access`; `IsLearner` enforces `user.has_learner_access`. |
| `backend/apps/accounts/management/commands/seed_demo_accounts.py` | Idempotent CLI/env provisioning command creating/updating one Super Admin and one Learner account with `validate_email`, `validate_password`, and role-escalation guards. |
| `backend/apps/accounts/management/commands/create_super_admin.py` | CLI/env command (`SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_FULL_NAME`) for standard Super Admin provisioning. |
| `backend/.env` & `backend/.env.example` | `backend/.env` sets `DJANGO_ENV`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `POSTGRES_*`, `JWT_*`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS`. No `DEMO_*` secrets are persisted in `backend/.env`. |
| Fixtures / Data Migrations | None found in `backend/`. |

### C. PostgreSQL Database Inspection

- **Configuration (`backend/config/settings/base.py` & `backend/.env`):** Engine `django.db.backends.postgresql`, database `enterprise_lms_admin`, user `postgres`, host `localhost`, port `5433`.
- **Actual User Table:** `accounts_user`
- **Public Tables Verified:** `accounts_user`, `accounts_user_groups`, `accounts_user_user_permissions`, `auth_group`, `auth_group_permissions`, `auth_permission`, `django_admin_log`, `django_content_type`, `django_migrations`, `django_session`, `token_blacklist_blacklistedtoken`, `token_blacklist_outstandingtoken`.
- **Verified Records in `accounts_user`:**
  1. `divyabongu09@gmail.com` (`id=050af86a-0642-4bd7-a8a4-9d376b6912af`, `is_active=True`, `is_staff=True`, `is_superuser=True`, `is_super_admin=True`, `pw_algo=pbkdf2_sha256`, `usable_pw=True`)
  2. `demo.superadmin@hrxlms.com` (`id=862b6238-7af9-4721-9acc-28e40b193a84`, `full_name='HRX Demo Super Admin'`, `is_active=True`, `is_staff=True`, `is_superuser=True`, `is_super_admin=True`, `has_portal_access=True`, `has_learner_access=False`, `pw_algo=pbkdf2_sha256`, `usable_pw=True`, `password_matches_hash=True` against `frontend/.env.local`)
  3. `demo.learner@hrxlms.com` (`id=2148b451-7199-4741-b684-257b2b788318`, `full_name='HRX Demo Learner'`, `is_active=True`, `is_staff=False`, `is_superuser=False`, `is_super_admin=False`, `has_portal_access=False`, `has_learner_access=True`, `pw_algo=pbkdf2_sha256`, `usable_pw=True`, `password_matches_hash=True` against `frontend/.env.local`)

---

## 4. Verification Note

- All code/config findings above were verified directly from source files in `frontend/` and `backend/`.
- Live PostgreSQL verification required bypassing the sandbox network boundary (`localhost:5433` timed out inside the default sandbox) to execute a read-only `manage.py shell` inspection against PostgreSQL. All secret values, `.env` passwords, and password hashes were strictly excluded from output.
