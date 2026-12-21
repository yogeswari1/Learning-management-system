# HRX LMS — Read-Only Local vs. Vercel Code Sync Audit

**Audit Type:** Strictly Read-Only Comparison (no source files, configs, servers, database, or Git state modified)  
**Local Project Path:** `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin`  
**Deployed Frontend URL:** `https://learning-management-system-f4h7.vercel.app/`

---

## 1. Executive Summary

Your local `frontend/` source code in `C:\Users\rohit kumar\.gemini\antigravity\scratch\enterprise-lms-admin` **already matches the exact Git commit currently deployed on Vercel (`a3adeef`)** and serves the latest HRX LMS UI on **`http://localhost:5173/`**.

The mismatch you observed locally is **not** caused by missing HRX LMS UI code on disk — it comes from how the local URLs and ports behave on this machine:
1. **IPv6-only Vite binding (`::1:5173` vs `127.0.0.1:5173`):** The running Vite process (`PID 20276`) is bound **only to IPv6 `::1:5173`**, so `http://localhost:5173/` returns `HTTP 200`, whereas **`http://127.0.0.1:5173/` refuses connections (`000`)**.
2. **Legacy app running on `http://127.0.0.1:8001/`:** An unrelated Python/Django server (`PID 26048`, `manage.py runserver 127.0.0.1:8001 --noreload`) is actively serving an older dark-themed `<title>Online Learning Platform</title>` site on port `8001`.
3. **Django API port (`127.0.0.1:8002`) has no frontend UI:** Visiting `http://127.0.0.1:8002/` directly returns Django's `404`; the React UI is only served by Vite on `http://localhost:5173/`.
4. **Unpulled remote commit on GitHub (`4a6419c`):** `git ls-remote origin` shows GitHub `origin/main` moved ahead to `4a6419c3f0094ba4dca2a359d73da73ede5b2bb4`, though the currently live Vercel bundle (`dpl_AJtRLF6G8WDmeadr2DPF4xzjJ5uT`) is still built from `a3adeef`.

---

## 2. Git Commit & Repository Comparison

| Check | Observed Value |
| :--- | :--- |
| **Live Vercel Deployed Commit (`VITE_VERCEL_GIT_COMMIT_SHA`)** | `a3adeef9e18159bab839193a4954f6f63d2da473` (`main`, *"Configure Render backend and Vercel SPA deployment"*, deployment `dpl_AJtRLF6G8WDmeadr2DPF4xzjJ5uT`, `Last-Modified: Sat, 19 Dec 2026 04:27:44 GMT`) |
| **Local Workspace `HEAD` Commit** | `a3adeef9e18159bab839193a4954f6f63d2da473` (**Exact match** with live Vercel commit) |
| **Local Current Branch & Tracking** | `main` tracking `origin/main` |
| **Repository Remote (`origin`)** | `https://github.com/yogeswari1/Learning-management-system.git` (identical repo to Vercel's connected GitHub repository) |
| **Remote `origin/main` Head (`git ls-remote origin`)** | `4a6419c3f0094ba4dca2a359d73da73ede5b2bb4` *(newer unpulled commit on GitHub, not yet deployed into the current live Vercel bundle `dpl_AJtRLF6G8WDmeadr2DPF4xzjJ5uT`)* |
| **Local `frontend/` Diff vs `HEAD` (`a3adeef`)** | `0` modified files, `0` untracked files (`git diff HEAD -- frontend` and `git ls-files --others --exclude-standard frontend` both empty) |

---

## 3. Source Code & Built Bundle Comparison (Local vs. Vercel)

### A. Verified Latest UI Code Exists Locally & Is Served by Vite (`localhost:5173`)
- `frontend/src/pages/learner/LearnerDashboardPage.tsx` contains `Popular Courses` (lines 604–609) followed immediately below by `My Learning Summary` (lines 625–629). Live HTTP check on `http://localhost:5173/src/pages/learner/LearnerDashboardPage.tsx` confirmed `SUMMARY_BELOW_POPULAR: True` (`29356 < 30160`).
- `frontend/src/data/sampleData/catalog.ts` contains updated domain course titles (`Complete Web Development Bootcamp`, `Java Programming and Advanced Concepts`, `Modern JavaScript & React Architecture`, `Backend Web Development with Django`, `AWS Cloud Computing`, `DevOps Engineering Fundamentals`). Live HTTP check on `http://localhost:5173/src/data/sampleData/catalog.ts` confirmed `VITE_SERVES_BOOTCAMP: True`.

### B. Live Vercel Production Bundle vs. Local `frontend/dist/`
- **Vercel Live Assets:** `/assets/index-CnCb_-2j.js` (`1,065,841` bytes) and `/assets/index-kWAa-qTp.css` (`79,843` bytes).
- **Local `frontend/dist/assets/` (`18-12-2026 19:20:10`):** `index-DK3QAkty.js` (`1,064,424` bytes) and `index-jTGL3TYz.css` (`79,841` bytes).
- **Verified Diff Findings:**
  - **UI & CSS:** Zero CSS rule or UI component additions/removals exist between Vercel and local `dist` (the 2-byte CSS difference is only Linux vs. Windows floating-point rounding in Tailwind's `oklab()` color serialization).
  - **JS String Differences:** All strings unique to Vercel's bundle are build-time environment variables and Vercel telemetry:
    - `VITE_API_BASE_URL=https://hrx-lms-backend.onrender.com` (vs local `VITE_DEV_PROXY_TARGET`)
    - `VITE_DEMO_LEARNER_EMAIL` / `VITE_DEMO_SUPER_ADMIN_*`
    - `VITE_VERCEL_*` metadata constants
    - Vercel Speed Insights / Analytics script tokens
  - Both bundles share the exact updated course names (`Complete Web Development Bootcamp`) and dashboard strings (`My Learning Summary`).

---

## 4. Vite Preview URL, Startup Configuration & Local Server State

### A. Active Local Processes & Ports Observed
| Address : Port | PID | Process / Command | Observed Response |
| :--- | :--- | :--- | :--- |
| `[::1]:5173` (`localhost:5173`) | `20276` | `node ...enterprise-lms-admin\frontend\node_modules\.bin\..\vite\bin\vite.js` | `HTTP 200` — Serves HRX LMS Vite dev HTML + live `frontend/src/` |
| `127.0.0.1:5173` | *(none)* | Not bound to IPv4 | **`000` (Connection Refused)** |
| `127.0.0.1:8002` | `27940` | `python.exe manage.py runserver 127.0.0.1:8002` | `/` → `404`; `/api/v1/health/` → `HTTP 200` (also proxied cleanly via `http://localhost:5173/api/v1/health/`) |
| `127.0.0.1:8001` | `26048` | `python.exe manage.py runserver 127.0.0.1:8001 --noreload` | `HTTP 200` — **Unrelated legacy app (`<title>Online Learning Platform</title>`)** |

### B. Vite Configuration (`frontend/vite.config.ts`) & Env (`frontend/.env.local`)
- `server.port`: `5173`, `strictPort: true` (no `server.host` configured, causing Node/Vite on Windows to bind only IPv6 `::1` when started via plain `npm run dev` without `--host`).
- `/api` proxy target: `VITE_DEV_PROXY_TARGET=http://127.0.0.1:8002` from `frontend/.env.local` (plus `VITE_DEMO_*` credentials for local one-click demo login).

---

## 5. Exact Reasons for Mismatch & Safest Recommendations

1. **Always open `http://localhost:5173/` (not `127.0.0.1:5173`, `127.0.0.1:8001`, or `127.0.0.1:8002`):**
   - Because Vite is currently bound only to `::1:5173`, `http://localhost:5173/` reaches HRX LMS while `http://127.0.0.1:5173/` fails, `http://127.0.0.1:8001/` opens a separate legacy LMS, and `http://127.0.0.1:8002/` is the Django API-only port.
   - *(Safest optional launch improvement without touching code: run `npm run dev -- --host` inside `frontend/` whenever you want both `http://localhost:5173/` and `http://127.0.0.1:5173/` to work.)*
2. **Hard-refresh the browser (`Ctrl + Shift + R`) on `http://localhost:5173/`:**
   - Clears any previously cached Vite modules or old browser tab state without altering any files.
3. **Sync the newer GitHub commit (`4a6419c`) only after manual review:**
   - Before pulling `4a6419c` from `origin/main`, run `git fetch origin` and `git log HEAD..origin/main --stat` to review what changed on GitHub, then pull explicitly with `git pull --ff-only origin main`.
4. **Stop the unrelated port `8001` process (`PID 26048`) if no longer needed:**
   - Prevents accidentally mistaking `http://127.0.0.1:8001/` for HRX LMS. Also prefer running HRX LMS backend (`8002`) via `backend\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8002` rather than global Python.
