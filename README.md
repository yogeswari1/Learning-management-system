# Enterprise LMS Super Admin Portal

Foundational architecture and Super Admin authentication for the Enterprise LMS Super Admin Portal.

## Technology Stack

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + shadcn/ui + React Router
- **Backend:** Python 3.12 + Django 5 + Django REST Framework + SimpleJWT
- **Database:** PostgreSQL
- **Version Control:** Git

## Project Structure

```text
enterprise-lms-admin/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/
│   │   ├── __init__.py
│   │   ├── asgi.py
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── settings/
│   │       ├── __init__.py
│   │       ├── base.py
│   │       ├── dev.py
│   │       └── prod.py
│   └── apps/
│       ├── __init__.py
│       ├── core/           # Health check endpoint & shared abstract base models
│       ├── accounts/       # Custom User model, JWT Super Admin auth, create_super_admin command
│       ├── organizations/  # Future enterprise tenant management module
│       └── audit/          # Future platform audit logging module
└── frontend/
    ├── .env.example
    ├── components.json
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── vite.config.ts
    ├── vitest.config.ts
    └── src/
        ├── main.tsx
        ├── index.css
        ├── App.tsx         # Router and AuthProvider setup
        ├── components/
        │   ├── ProtectedRoute.tsx
        │   └── ui/         # shadcn/ui components
        ├── context/
        │   └── AuthContext.tsx
        ├── lib/
        │   ├── api.ts      # Typed API client with automatic JWT refresh
        │   ├── auth-storage.ts
        │   └── utils.ts
        ├── pages/
        │   ├── LoginPage.tsx
        │   └── PortalStatusPage.tsx
        └── test/
            ├── setup.ts
            └── auth.test.tsx
```

---

## Authentication API Endpoints

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login/` | Public | Authenticate active Super Admin, return JWT `access`, `refresh`, and `user` |
| `POST` | `/api/v1/auth/refresh/` | Public | Rotate refresh token and return new `access` and `refresh` tokens |
| `POST` | `/api/v1/auth/logout/` | Super Admin (`Bearer`) | Blacklist refresh token to prevent further refreshes |
| `GET` | `/api/v1/auth/me/` | Super Admin (`Bearer`) | Return authenticated Super Admin profile |
| `GET` | `/api/v1/health/` | Public | Live API and PostgreSQL connectivity check |

Public Super Admin registration is intentionally disabled.

---

## Windows Setup Guide (PowerShell)

### 1. Prerequisites

Ensure the following tools are installed on Windows:
- Python 3.12+
- Node.js 22+ (includes npm)
- PostgreSQL 16+ (or PostgreSQL 19)
- Git

### 2. PostgreSQL Database Setup

1. Ensure the PostgreSQL Windows service is running (for example `postgresql-x64-19`).
2. Check which port PostgreSQL listens on (default `5432`; on some Windows installs it may be `5433`).
3. Open **SQL Shell (`psql`)** or PowerShell and create the database:

```powershell
psql -U postgres -h localhost -p 5432
```

Inside `psql`:

```sql
CREATE DATABASE enterprise_lms_admin;
\q
```

### 3. Backend Setup (Django + DRF + JWT)

```powershell
cd backend

# Create and activate virtual environment (skip creation if .venv already exists)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r requirements.txt

# Create local environment file and configure PostgreSQL & JWT secrets
Copy-Item .env.example .env
# Edit backend\.env to set DJANGO_SECRET_KEY, JWT_SIGNING_KEY, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_PORT, etc.

# Verify Django configuration and apply database migrations
python manage.py check
python manage.py migrate

# Provision the Super Admin account (interactive prompt or via env vars with --noinput)
python manage.py create_super_admin
# Or standard Django superuser workflow:
# python manage.py createsuperuser

# Start the Django development server (http://127.0.0.1:8000)
python manage.py runserver
```

### 4. Frontend Setup (React + Vite + Tailwind + shadcn/ui)

Open a second PowerShell terminal:

```powershell
cd frontend

# Install Node dependencies
npm install

# Create local environment file
Copy-Item .env.example .env

# Start the Vite development server (http://localhost:5173)
npm run dev
```

### 5. Portal URL

- **Super Admin Portal (Frontend):** `http://localhost:5173` (unauthenticated users are redirected to `http://localhost:5173/login`)
- **Backend API Base:** `http://127.0.0.1:8000/api/v1/`

## Quality & Test Commands

```powershell
# Backend checks and unit/integration tests (requires PostgreSQL access for Django test DB)
cd backend
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py test

# Frontend lint, tests, and production build
cd frontend
npm run lint
npm test
npm run build
```

---

## Coding Exercises & Judge0 Configuration

The LMS includes Udemy-style Coding Exercises integrated into the Learner Course Player (`/learn/courses/:courseId/play`) and Super Admin management (`/coding-exercises`) using Monaco Editor (`@monaco-editor/react`) and Judge0.

### 1. Database Migrations

```powershell
cd backend
.\venv\Scripts\python.exe manage.py makemigrations coding_exercises
.\venv\Scripts\python.exe manage.py migrate
```

### 2. Judge0 Environment Variables (`backend/.env`)

Configure either a self-hosted Judge0 CE instance or RapidAPI Judge0:

```env
# Self-hosted Judge0 CE example:
JUDGE0_API_URL=http://localhost:2358
JUDGE0_API_KEY=your-judge0-auth-token-if-enabled
JUDGE0_TIMEOUT_SECONDS=20

# OR RapidAPI Judge0 CE example:
# JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
# JUDGE0_API_KEY=your-rapidapi-key
# JUDGE0_API_HOST=judge0-ce.p.rapidapi.com
```

### 3. Supported Languages

- Python 3 (`python` -> Judge0 ID `71`)
- JavaScript Node.js (`javascript` -> Judge0 ID `63`)
- Java OpenJDK (`java` -> Judge0 ID `62`)
- TypeScript (`typescript` -> Judge0 ID `74`)
- C++ (`cpp` -> Judge0 ID `54`), C (`c` -> Judge0 ID `50`), Go (`go` -> Judge0 ID `60`)

