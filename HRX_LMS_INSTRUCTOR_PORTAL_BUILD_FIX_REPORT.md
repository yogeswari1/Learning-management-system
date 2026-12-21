# HRX LMS — Instructor Portal Build Fix Report

**Date:** 2026-12-19
**Scope:** Replace unsupported `asChild` usage in Instructor Portal pages without modifying shared Button behavior or unrelated pages.

## Changes Made

All affected links now use React Router `Link` directly and the existing `buttonVariants` helper for equivalent button styling, variant, size, and custom classes. The shared Button component was not changed.

| File | Changes |
|---|---|
| `frontend/src/pages/instructor/InstructorCoursesPage.tsx` | Replaced `asChild` on create, empty-state create, edit, and curriculum links. |
| `frontend/src/pages/instructor/InstructorCourseWizardPage.tsx` | Replaced `asChild` on Back to Courses and Curriculum Builder links. |
| `frontend/src/pages/instructor/InstructorDashboardPage.tsx` | Replaced `asChild` on curriculum, create course, start first course, and both “View all” links; removed the now-unused `Button` import. |
| `frontend/src/pages/instructor/InstructorCurriculumPage.tsx` | Replaced `asChild` on Create New Course link. |
| `frontend/src/pages/instructor/InstructorOperationsPages.tsx` | Replaced `asChild` on resource shortcut links. |

No `asChild` usages remain under `frontend/src/pages/instructor/`.

## Errors Fixed

- TypeScript TS2322: `asChild` was not assignable to the shared Button’s `@base-ui/react/button` props.
- TypeScript TS6133: Removed the unused `Button` import from `InstructorDashboardPage.tsx` after converting all Button-wrapped links in that file.

## Validation Results

| Check | Result |
|---|---|
| `npx tsc -p tsconfig.app.json --pretty false` | **Passed** |
| `npm run lint` | **Passed** with existing warnings in shared UI and Instructor data-loading effects; no new unused-import warning remains. |
| `npx vitest run --maxWorkers=1` | **Passed** — 12 test files, 60 tests. |
| `npm run build` | **Passed** — TypeScript project build and Vite production build completed. Vite emitted its existing large-chunk advisory (>500 kB). |

An earlier parallel test run hit existing 5-second test timeouts under concurrent validation. The affected file passed when run alone, and the complete suite subsequently passed with a single worker. No test configuration or test code was changed.
