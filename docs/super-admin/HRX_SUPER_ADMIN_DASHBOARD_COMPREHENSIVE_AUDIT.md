# HRX LMS – Global Super Admin Dashboard Comprehensive Audit & Improvement Plan

**Audit Date:** 2026-12-30  
**Scope:** Read-only audit and planning for the Global Super Admin Dashboard (`frontend/src/super-admin/`)  
**Status:** Audit complete — **NO source code files were modified**  
**Benchmark References:** Udemy Business, Docebo, Moodle, Canvas LMS (public documentation only)

---

## 1. Executive Summary

The HRX Global Super Admin portal currently provides a clean, brand-consistent two-row horizontal navigation shell (`#171717` utility bar, `#6D28D9` Deep Violet active indicators, 7 logical groups, breadcrumbs, and zero "Classic Admin" wording) paired with a functional, INR-standardized (`₹`, `Intl.NumberFormat('en-IN')`) Executive Dashboard powered by a centralized `useSyncExternalStore` prototype store persisted in `localStorage` (`hrx_super_admin_console_v2`).

All current automated checks pass (`tsc -b` exit 0, `oxlint src/super-admin` 0 errors / 4 pre-existing warnings, production build passing, 31/31 Super Admin Vitest tests passing).

However, a deep line-by-line audit of code, data relationships, filters, role gating, exports, and accessibility uncovered **6 critical (P0) issues** and **8 essential (P1) operational gaps** that should be resolved before promoting this dashboard as an enterprise-grade Global Super Admin command center:

- **Top P0 Findings:**
  1. **Double-counted alert item:** `usr-ins-3` (Vikramjeet Singh) is counted twice in `saSelectors.getAdminAlerts()` (both *Instructor Verification Review* and *Suspended / Restricted Accounts*), inflating `Total Open` from 18 distinct items to 19.
  2. **Missing payment alerts:** Failed payment `txn-22` (Solstice Cloud Labs, ₹14,999.00) and pending manual transfer `txn-32` (Nexus Skill Foundry, ₹14,999.00) never appear in the Action Center or Financial Summary cards.
  3. **Reconciliation bugs in demo financial data:** `pay-5` (Dec 2026, `on_hold`, ₹4,499.00 gross) maps to `txn-19`, which was in **October 2026** and already **refunded** (`ref-1`). `pay-2` (Priya Subramanian, Nov 2026, ₹8,498.00 gross) has **no matching completed transactions in November 2026** (her sales occurred in Sept and Oct).
  4. **Inconsistent filter application:** Date range (`7d`, `30d`, `90d`, `12m`, `all`) and market filters (`all`, `individual`, `organization`) do not update KPIs, Operational Status panels, pending refund/payout queues, non-transaction Recent Activity tabs, or the `revenueTrend` month axis (`7d` still displays 6 monthly bars).
  5. **Internal `*Usd` field names storing INR values:** `grossAmountUsd`, `platformCommissionUsd`, `instructorEarningUsd`, `amountUsd`, `monthlyPriceUsd`, `monthlyFeeUsd`, `grossSalesUsd`, `platformFeeUsd`, and `netPayoutUsd` store INR figures, creating serious confusion for Phase 2 and JSON backup consumers.
  6. **CSV export limitations:** `handleExportCsv()` exports pre-formatted strings (`"₹11,24,977.00"`) that cannot be summed in Excel/BI tools, lacks formula-injection escaping in `exportRowsToCsv()`, mixes schemas in one `Value` column, and omits pending/failed payment metrics and operational breakdowns.

**Overall Readiness Assessment:** Visually mature and functionally wired for a frontend-only prototype, **but needs a focused P0 correctness + P1 operational polish pass** before or alongside Phase 2 (Financial Management).

---

## 2. Existing Dashboard Architecture

| Layer | File | Key Responsibilities |
| --- | --- | --- |
| Route & Auth Guard | `frontend/src/App.tsx` (read-only) | Mounts `<SuperAdminLayout>` at `/super-admin` inside `<ProtectedRoute allowedRole="super_admin">`. |
| Layout & Navigation | `frontend/src/super-admin/layouts/SuperAdminLayout.tsx` | 3-row header: dark `#171717` utility bar (`BrandLogo`, `Global Super Admin` badge, active role pill, alerts bell, profile dropdown), `#FFFFFF` 7-section nav bar, `h-9` breadcrumb bar. Mobile accordion drawer. Footer notes simulated INR prototype mode. |
| Dashboard View | `frontend/src/super-admin/pages/SuperAdminDashboardPage.tsx` (1,125 lines) | Header + filters (`dateRange`, `marketFilter`), CSV export, Reset Demo Data dialog, 8 KPI cards, Action Center, 10 Quick Actions, 5 Operational Status cards, Financial Summary (INR), Dual-Market Snapshot, searchable Recent Activity table (6 tabs), 2 Revenue charts, Read-only Refund/Payout preview drawers. |
| State & Selectors | `frontend/src/super-admin/store/superAdminStore.ts` (3,922 lines) | `useSyncExternalStore` store persisted to `localStorage` key `hrx_super_admin_console_v2` (`SA_STORAGE_VERSION = 2`). Non-destructive migrations: `normalizeDualMarketData()`, `normalizeAcademicLinks()`, `normalizeFinancialData()`. Key selectors: `getDashboardMetrics()`, `getDualMarketMetrics()`, `getAdminAlerts()`, `getExecutiveDashboardData()`, `can()`. |
| Seed Data | `frontend/src/super-admin/data/demoData.ts` | Seeds 6 orgs, 17 users, 5 teams, 17 memberships, 6 roles, 7 courses, 9 enrollments, 3 assignments, 4 plans, 6 org subscriptions, 3 sub history entries, 32 financial transactions, 4 refund requests, 5 instructor payouts, 4 tickets, 3 announcements, 2 notifications, 4 certificates, 4 audit logs, 4 security events, 1 backup. |
| Currency Utility | `frontend/src/super-admin/utils/currency.ts` | `formatInr()`, `formatNumberIn()`, `formatCurrency()` using `Intl.NumberFormat('en-IN')`. Zero external exchange-rate APIs. |
| Charts | `frontend/src/super-admin/components/SaCharts.tsx` | Custom SVG/CSS charts: `SaBarChart`, `SaStackedBarChart`, `SaLineChart`, `SaDonutChart`. |
| Primitives & CSV | `SaPrimitives.tsx`, `superAdminApi.ts` | Reusable badges, KPI cards, drawers, confirm dialogs, empty states, toasts, and `exportRowsToCsv()`. |
| Styling | `frontend/src/super-admin/styles/super-admin.css` | Strictly scoped under `.sa-portal`; zero leakage to other portals. |

**Data Flow Trace:**
`demoData.ts` → `loadState()` (with corruption fallback + USD→INR demo upgrade) → `useSaStore()` → `saSelectors.getExecutiveDashboardData()` + `saSelectors.getAdminAlerts()` → `SuperAdminDashboardPage.tsx` & `SuperAdminLayout.tsx`.

---

## 3. Complete Existing Dashboard Content Inventory

| # | Section / Item | Source Function / Lines | Useful? | Store-Connected? | Math Correct? | Filter-Responsive? | Interactive? | Duplicate? | Classification |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Header & Global Controls (`dateRange`, `marketFilter`, `Export CSV`, `Reset Demo Data`) | `SuperAdminDashboardPage.tsx:379-433` | Yes | Yes | N/A | Controls filters | Yes | No | **IMPROVE** (add Org filter, honest export schema, clarify Reset scope) |
| 2 | Simulated Prototype Notice Banner | `SuperAdminDashboardPage.tsx:441-443` | Yes | Static + filter summary | Yes | Yes | No | No | **KEEP** |
| 3 | Executive Overview KPIs (8 cards) | `SuperAdminDashboardPage.tsx:446-511` | Yes | Yes | Mostly (see §4) | Partial (only Revenue obeys range/market) | 6 navigate; 2 revenue cards static | No | **IMPROVE** (add deltas, enrollments, completion rate, active instructors, clickable revenue) |
| 4 | Administrative Action Center (10 alert types) | `SuperAdminDashboardPage.tsx:514-580`, `getAdminAlerts()` | Yes | Yes | **NO** (`usr-ins-3` double-counted; missing payment failures/pending transfers) | No (always current backlog) | Yes (links / drawers) | Matches header bell (intentional 1:1) | **IMPROVE** (fix double-count, add Failed Payments & Pending Transfers, respect RBAC) |
| 5 | Quick Actions (10 shortcuts) | `SuperAdminDashboardPage.tsx:583-623` | Yes | Permission-gated | N/A | No | Yes (`Review Financial Activity` hits live-API-only `/team-payments`) | Slight overlap with nav | **IMPROVE** (route financial shortcut cleanly in prototype mode; split permission check) |
| 6 | Operational Status: User Account Status | `SuperAdminDashboardPage.tsx:627-642` | Yes | Yes | Yes | No | Link to `/users` | No | **KEEP** (consider adding role breakdown tooltip/summary) |
| 7 | Operational Status: Course Publishing | `SuperAdminDashboardPage.tsx:644-660` | Yes | Yes | Yes | No | Link to `/courses` | No | **KEEP** |
| 8 | Operational Status: Organization Status | `SuperAdminDashboardPage.tsx:662-678` | Yes | Yes | Yes | No | Link to `/organizations` | No | **KEEP** |
| 9 | Operational Status: Subscription Status | `SuperAdminDashboardPage.tsx:680-695` | Yes | Yes | Uses `Date.now()` instead of `asOfIso` | No | Link to `/subscriptions` | No | **IMPROVE** (pass `asOfIso` into `computeSubscriptionStatus`) |
| 10 | Operational Status: Security Events (Sim) | `SuperAdminDashboardPage.tsx:697-713` | Yes | Yes | Yes | No | Link to `/security` | No | **KEEP** |
| 11 | Financial Summary (INR) | `SuperAdminDashboardPage.tsx:716-800` | Yes | Yes | **NO** (payout/refund reconciliation issues; missing pending/failed payment totals & net retained revenue) | Partial (channels/totals filtered; pending queues unfiltered) | Queue drawers + Team Payments link | Partial overlap with KPI revenue cards (intentional breakdown) | **IMPROVE** (add GTV, Net Retained, Pending/Failed Value, Payment Success Rate, RBAC mask) |
| 12 | Dual-Market Snapshot | `SuperAdminDashboardPage.tsx:803-848` | Yes | Yes | Yes (disjoint sums) | No | Link to `/analytics` | Mirrors Analytics tab summary | **KEEP** (compact executive snapshot is valuable) |
| 13 | Searchable Recent Activity Table (6 tabs) | `SuperAdminDashboardPage.tsx:851-931` | Yes | Yes | Yes | Only `Transactions` tab obeys date/market | Search + tab switch; **no row click-through or pagination** | `Admin Actions` previews `AuditLogsPage` | **IMPROVE** (row drill-down links, `"Showing X of Y"`, apply filters consistently) |
| 14 | Revenue Trend by Source (INR) Stacked Bar | `SuperAdminDashboardPage.tsx:934-966` | Yes | Yes | **Axis bug:** `7d` shows 6 monthly bars | Market yes; `7d` range misleading | Hover-only tooltip (no keyboard focus) | No | **IMPROVE** (day buckets for `7d`/`30d` or label clearly; keyboard tooltip) |
| 15 | Revenue Mix (INR) Donut | `SuperAdminDashboardPage.tsx:968-988` | Yes | Yes | Yes | Yes | None (no segment tooltips or drill-down) | No | **IMPROVE** (add hover/focus tooltips & click filter) |
| 16 | Read-Only Refund & Payout Queue Drawers | `SuperAdminDashboardPage.tsx:991-1111` | Yes | Yes | Underlying payout data bug (`pay-2`, `pay-5`) | Unfiltered current queue | Open/close + link | No | **KEEP** (clearly marks Phase 2 pending; fix seed data) |
| 17 | Reset Demo Data Confirmation Dialog | `SuperAdminDashboardPage.tsx:1114-1122` | Yes | Yes | Yes | Resets filters | Confirm/cancel + toast | No | **KEEP** |
| 18 | Backup & Platform Governance Status | *Missing* | High value | `store.backups` exists | N/A | N/A | N/A | No | **ADD** (simulated backup timestamp, record count, checksum, link to Data Management) |
| 19 | Top Courses / Learning Adoption & Completion | *Missing on Dashboard* | High value | `store.enrollments` exists | N/A | N/A | N/A | Exists in Analytics | **ADD** (compact top courses & completion rate KPI) |
| 20 | Payment Failure / Manual Verification Summary | *Missing* | Critical | `txn-22`, `txn-32` exist | N/A | N/A | N/A | No | **ADD** (Action Center alerts + Financial Summary metrics) |

---

## 4. KPI-by-KPI Audit

Current values verified against default INR seed (`asOfIso = 2026-12-30`):

| KPI Card | Current Value | Derivation | Issue / Accuracy | Recommendation |
| --- | --- | --- | --- | --- |
| Total Registered Users | `17` (`newUsersInRange` sublabel) | `s.users.length` | Main number ignores `dateRange`; no previous-period delta | **IMPROVE** — add delta vs prior period; keep total clear |
| Active Learners | `7` (`8` total students) | `role === "student" && status === "active"` | Accurate count, **not** engagement-based (no recent activity check) | **IMPROVE** — label clearly as "Active Accounts" or add recent-login basis |
| Total Instructors | `5` | `role === "instructor"` | Missing active (`4`) vs suspended (`1`) split | **IMPROVE** — show `4 active · 1 suspended` sublabel |
| Total Organizations | `6` (`3 active · 2 pending`) | `s.organizations.length` | Accurate; ignores `dateRange` (expected for stock KPI) | **KEEP** |
| Published Courses | `3` (`7 total`) | `status === "published"` | Accurate | **KEEP** |
| Pending Course Reviews | `2` | `pending_approval` + `under_review` | Accurate; note `reported` (`1`) course is not included in sublabel | **IMPROVE** — mention `1 reported` in sublabel |
| Total Platform Revenue | `₹11,24,977.00` (all-time completed) | `sum(completedTxns.grossAmountUsd)` | Accurate for completed txns; **not clickable**; includes ₹17,998 of completed orders that have **pending refund requests** (`ref-2`, `ref-3`); ignores RBAC masking | **IMPROVE** — distinguish GTV vs Net Retained, show at-risk refund note, enforce RBAC |
| Current Month Revenue | Computed for `2026-12` | `currentMonthCompleted` (`txn-25`..`txn-31`) = `₹2,30,494.00` | Accurate for Dec 2026; **ignores `dateRange` without explicit note**; no MoM % comparison | **IMPROVE** — add MoM % vs Nov 2026 (`₹1,81,997.00`, +26.6%) and label independent of date filter |

**Missing High-Value KPIs:**
- Total Enrollments & Enrollments in Range (`9` total prototype rows; `enrollmentsInRange` is already returned by `getExecutiveDashboardData()` at line 1134, **unused in JSX!**)
- Course Completion Rate % (derived from `store.enrollments`)
- Active Instructors (`4` active)
- Payment Success Rate % (`29 / 32 = 90.6%` including pending/refunded, or `29 / 30 = 96.7%` excluding pending/refunded — definition must be explicit!)

---

## 5. Chart-by-Chart Audit

| Chart | Component | Data Source | Issues Found | Classification |
| --- | --- | --- | --- | --- |
| Revenue Trend by Source (INR) | `SaStackedBarChart` | `trends.revenueTrend` | 1) **`monthCount` bug**: `range="7d"` and `range="30d"` both render 6 monthly bars (`superAdminStore.ts:965`).<br>2) Hover-only tooltip — inaccessible via keyboard/touch.<br>3) No Y-axis scale ticks.<br>4) Bar colors use `#4F46E5` for Individual Courses while brand accent is `#6D28D9` (fine, distinct).<br>5) No click-to-drill-down to transactions. | **IMPROVE** |
| Revenue Mix (INR) | `SaDonutChart` | `trends.revenueSourceDistribution` | 1) Donut segments have no hover/focus tooltip.<br>2) `centerValue` uses `{ maximumFractionDigits: 0 }` (now fixed from `RangeError`), dropping paise inconsistently with adjacent legend.<br>3) No click-to-filter by channel. | **IMPROVE** |

*Note:* The 6 other charts previously on the dashboard were relocated/deferred to `AnalyticsReportsPage.tsx` (which currently lacks Revenue Trend, Course Publishing Trend, and Subscription Trend charts — see §12).

---

## 6. Administrative Action Audit

| Alert / Quick Action | Source / Target | Working? | Gap / Risk |
| --- | --- | --- | --- |
| Pending Course Approvals (`2`) | `getAdminAlerts()` → `/super-admin/courses` | Yes | Links to courses page (no `?status=pending_review` pre-filter). |
| Instructor Verification Review (`1`) | `getAdminAlerts()` → `/super-admin/users?role=instructor` | **Double-counts `usr-ins-3`** | Overlaps identically with *Suspended / Restricted Accounts* (`1`). Deduplicate or define distinct pending-onboarding status. |
| Organizations Awaiting Verification (`2`) | `getAdminAlerts()` → `/super-admin/organizations` | Yes | No `?status=pending` pre-filter. |
| Pending Refund Requests (`2`, `₹17,998.00`) | Read-only drawer → `/super-admin/subscriptions` | Preview only | Honest Phase 2 label; action workflow not yet built. |
| Pending Instructor Payouts (`3`, `₹12,597.20`) | Read-only drawer → `/super-admin/users?role=instructor` | Preview only | Honest Phase 2 label; **`pay-5` is a refunded Oct sale incorrectly scheduled for Dec payout.** |
| Suspended / Restricted Accounts (`1`) | `getAdminAlerts()` → `/super-admin/users` | Yes | Same account as Instructor Verification Review; no `?status=suspended` pre-filter. |
| Unreviewed Security Events (`2`) | `getAdminAlerts()` → `/super-admin/security` | Yes | Good. |
| Open or Escalated Complaints (`3`) | `getAdminAlerts()` → `/super-admin/support` | Yes | Good. |
| Expiring / Expired Subscriptions (`2`) | `getAdminAlerts()` → `/super-admin/subscriptions` | Yes | Uses `Date.now()` instead of `asOfIso`. |
| Platform Notifications (Sim) (`1`) | `getAdminAlerts()` → `/super-admin/announcements` | Yes | Good. |
| **Failed Payments (`1`, `₹14,999.00`)** | *Missing* | **Missing** | `txn-22` (Solstice Cloud Labs) is invisible in Action Center. |
| **Pending Manual Payments (`1`, `₹14,999.00`)** | *Missing* | **Missing** | `txn-32` (Nexus Skill Foundry) is invisible in Action Center. |
| Quick Action: `Review Financial Activity` | `/super-admin/team-payments` | **Degraded in prototype mode** | `TeamPaymentsPage` is live-API-only (no prototype fallback); shows API error/empty state offline. |

---

## 7. Filter and Export Audit

### Filters
| Filter | Implemented? | Works Correctly? | Gap |
| --- | --- | --- | --- |
| Date Range (`7d`, `30d`, `90d`, `12m`, `all`) | Yes | **Partial** | Updates financial totals and `recentTransactions`, but leaves `revenueTrend` as 6-month bars on `7d`/`30d`, leaves KPI stock counts / Action Center / Operational Status / 5 of 6 Activity tabs unfiltered, and uses UTC `todayIsoDate()` instead of IST. |
| Market (`all`, `individual`, `organization`) | Yes | **Partial** | Filters transactions/refunds/revenue charts cleanly, but does NOT filter KPIs, Action Center, Dual-Market Snapshot, Operational Status, or non-transaction Activity tabs. |
| Organization | Missing | — | Useful for isolating tenant health, pending items, and org revenue (`org-hrx-core`, `org-veridian`, etc.). |
| Course | Missing | — | Lower priority on Dashboard; better suited to `AnalyticsReportsPage` / Course Governance. |
| User Type / Role | Missing on Dashboard | — | Useful on Recent Activity → Users tab. |
| Payment Status (`completed`, `pending`, `failed`, `refunded`) | Missing | — | Needed for Financial Summary / Transactions tab (Phase 2). |

### CSV Export (`SuperAdminDashboardPage.tsx:312-343` & `superAdminApi.ts:1061-1075`)
- **Format issue:** Writes formatted INR strings (`"₹11,24,977.00"`) rather than raw numeric values (`1124977.00`) with a separate `Currency` column (`INR`).
- **Schema mixing:** Single `Value` column mixes user counts, percentages, and currency strings.
- **Security gap:** `exportRowsToCsv()` does not sanitize CSV formula-injection characters (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Missing fields:** Omits Pending Payments, Failed Payments, Payment Success Rate, `enrollmentsInRange`, Completion Rate, and Operational Status counts.
- **Hardcoded concatenations:** `Course:₹... IndSub:₹... OrgSub:₹...` inside the `Scope` column.
- **Filter honesty:** Does export respect `dateRange` and `marketFilter`? **Yes** for financial rows; filename includes `${dateRange}-${marketFilter}`.

---

## 8. Data-Source and Calculation Audit

### Confirmed Calculations & Seed Verification (`demoData.ts`, `asOfIso = 2026-12-30`)
- **Organizations:** 6 total (3 active, 1 inactive, 2 pending, 0 rejected) — verified.
- **Users:** 17 total (1 super_admin, 3 org_admin, 5 instructor [4 active, 1 suspended], 8 student [7 active, 1 inactive]) — verified.
- **Courses:** 7 total (3 published, 1 pending_approval, 1 under_review, 1 reported, 1 draft) — verified.
- **Enrollments:** 9 total (5 `organization_assigned`, 4 `individual_marketplace` [3 active, 1 expired]) — verified.
- **Transactions:** 32 total (29 completed = `₹11,24,977.00`, 1 pending `txn-32` = `₹14,999.00`, 1 failed `txn-22` = `₹14,999.00`, 1 refunded `txn-19` = `₹4,499.00`).
- **Commission / Earnings Split (Completed):** Platform Commission = `₹8,74,162.00` (78%) + Instructor Earnings = `₹2,50,815.00` (22%) = `₹11,24,977.00` — **exact match**.
- **Refunds:** 4 records (2 pending = `₹17,998.00`, 1 processed = `₹4,499.00`, 1 rejected = `₹4,999.00`).
- **Instructor Payouts:** 5 records (2 paid = `₹9,447.90`, 2 pending + 1 on_hold = `₹12,597.20`).

### Confirmed Data & Logic Defects
1. **Payout Reconciliation Defect (`demoData.ts`):**
   - `pay-5` (`Vikramjeet Singh`, Dec 2026, ₹4,499.00 gross, ₹3,149.30 net, `on_hold`) references a `crs-104` sale (`txn-19`) from **2026-10-20** that was **already refunded** (`ref-1`, processed `2026-10-26`).
   - `pay-2` (`Priya Subramanian`, Nov 2026, 2 courses, ₹8,498.00 gross) has **zero matching completed transactions in Nov 2026** (`txn-12` was Sept 9, `txn-17` was Oct 18).
2. **Double-Counted Alert (`superAdminStore.ts:764-820`):** `usr-ins-3` increments both `instructor-verification` and `suspended-accounts` → `19 Total Open` instead of `18` distinct items.
3. **Refund Aggregation Mask (`superAdminStore.ts:949-951`):** `Math.max(processedRefundAmount, sumGross(refundedTxns))` silently masks inconsistencies between `refundRequests` and `transactions`.
4. **Non-Deterministic Date Comparison (`superAdminStore.ts:740`, `validation.ts:24-34`):** `computeSubscriptionStatus()` calls `Date.now()` instead of accepting `asOfIso`.
5. **Misleading Property Names (`types/index.ts`, `demoData.ts`, `superAdminStore.ts`):** INR values stored in `*Usd` fields (`grossAmountUsd`, `monthlyPriceUsd`, `amountUsd`, etc.).
6. **Hardcoded Commission Policy Labels (`SuperAdminDashboardPage.tsx:744`):** `"30% platform / 70% instructor"` is hardcoded in JSX instead of read from a centralized policy constant.
7. **Unused Calculated Metric (`superAdminStore.ts:1134`):** `kpis.enrollmentsInRange` is computed and returned, never rendered on the Dashboard.
8. **Outdated Course Catalog Estimates (`demoData.ts`):** `crs-101.enrollmentCount = 642` vs 4 linked rows in `store.enrollments`. (Correctly excluded from Dashboard Dual-Market Snapshot, but worth documenting clearly.)

### Prototype vs. Live / Simulated Transparency
- **Calculated from prototype store:** All KPI counts, financial totals, dual-market counts, operational status bars, Activity tables.
- **Simulated telemetry / status:** `securityEvents`, `backups` (`isSimulated: true`), `notifications` (`isSimulated: true`), financial ledger (`isSimulated: true`).
- **Live-API-only (fail in frontend-only mode):** `TeamPaymentsPage`, `TeamPlanPricingPage`, `PaymentSettingsPage`, `SaLiveDirectoryPanels`, `SaLiveOpsAndCommercialPanels`, `SaTeamReviewsPanel`.

---

## 9. Functional Test Results (Read-Only Verification)

Commands executed against the current unmodified repository:

| Command | Result | Details |
| --- | --- | --- |
| `npx tsc -b` | **PASS** (`TSC_EXIT=0`) | Zero TypeScript errors. |
| `npx oxlint src/super-admin` | **PASS** (`LINT_EXIT=0`) | 0 errors, 4 pre-existing warnings (`SaPrimitives.tsx:16`, `TeamPaymentsPage.tsx:81`, `TeamPlanPricingPage.tsx:81`, `TeamPlanPricingPage.tsx:388`). |
| `npx vitest run src/test/super-admin-dashboard-phase1.test.tsx` | **PASS** (prior verified run: 5/5) | INR formatting, financial invariants, 7-section nav without Classic Admin, alert sync, KPIs/Quick Actions/status/queues/search/filters, Subscriptions INR. |
| `npx vitest run src/test/super-admin-console.test.tsx` | **PASS** (prior verified run: 26/26) | Full 16-module Super Admin console verified end-to-end. |
| `git status -s` | **Clean of new audit edits** | No source files modified during this audit task. |

*(No browser screenshots captured — `/super-admin` is gated by `ProtectedRoute` with no backend or demo credentials provisioned in this frontend-only environment.)*

---

## 10. Benchmark Comparison with Leading LMS Platforms

*(Based strictly on publicly documented capabilities — no claims about private internal consoles.)*

| Platform | Publicly Documented Capability | Value to Admins | Current HRX Equivalent | HRX Gap | Recommended Improvement |
| --- | --- | --- | --- | --- | --- |
| **Udemy Business** | User Adoption Funnel, User Activity Dashboard, Skill Insights Hub, Course & Path Insights, Ratings & Reviews, Enterprise CSV/scheduled exports | Tracks activation, engagement, skill alignment, and ROI | Dual-Market Snapshot & Analytics tabs | No adoption funnel, active-vs-inactive engagement trend, learning path stats, or ratings sentiment on Dashboard | Add Adoption & Completion summary card + Top Courses snapshot; expand Analytics with cohort engagement |
| **Docebo** | Insights ready-to-use & custom widget dashboards, Custom Reports with scheduled email delivery (CSV/Excel), event-driven Notifications App | Eliminates manual reporting and enables proactive exception alerts | Fixed Executive Dashboard + on-demand CSV export + simulated announcements | No scheduled report config, no customizable KPI widgets, no automated alert rules | Prototype scheduled report configuration UI in Analytics (P3) & notification triggers preview (P2) |
| **Moodle** | Site Admin Logs & Live Logs, Security Overview diagnostic checklist, Automated Backup setup, Config Changes audit, Performance Overview | Centralized governance, security posture, and disaster-recovery readiness | Audit Logs, Security Events, Data Management backups (not surfaced on Dashboard) | **No backup status or security posture checklist on Dashboard**; no config-change diff summary | Surface Simulated Backup Health & Security Posture card on Dashboard (P1) |
| **Canvas LMS** | Admin Analytics (Overview / Course / Student tabs), sub-account/term filtering, drill-down directly into courses, table CSV exports | Moves smoothly from macro KPIs down to flagged courses/students | Date/market filters, clickable KPIs to list pages, Activity tabs | No Organization (sub-account) filter on Dashboard, no flagged low-completion/reported course drill-down | Add Organization filter, pre-filtered deep links (`?status=pending`), and clickable Activity rows (P1) |

**Public Documentation Sources:**
- Udemy Business Insights & Reporting: https://business-support.udemy.com/hc/en-us/articles/115005535907-Accessing-Insights-and-Reporting (via official Udemy Business docs)
- Udemy Business Skill Insights: https://business-support.udemy.com/hc/en-us/articles/4403871083799-Skills-Insights-Hub
- Docebo Insights & Custom Dashboards: https://help.docebo.com/hc/en-us/articles/14722854016018-Managing-Custom-Dashboards-in-Insights
- Docebo Scheduled Reports: https://help.docebo.com/hc/en-us/articles/360020124699-Creating-and-Managing-Custom-Reports
- Moodle Logs & Site Reports: https://docs.moodle.org/en/Logs and https://docs.moodle.org/en/Reports
- Moodle Security Overview: https://docs.moodle.org/en/Security_overview
- Moodle Automated Backup Setup: https://docs.moodle.org/en/Automated_backup_setup
- Canvas Admin Analytics: https://community.canvaslms.com/t5/Admin-Guide/What-is-Admin-Analytics/ta-p/531214

---

## 11. Missing Functionality (Aligned to the 6 Ideal Responsibilities)

1. **Platform Overview:** Missing Total Enrollments, Enrollments in Range, Course Completion Rate %, Active Instructors count.
2. **Administrative Action Center:** Missing Failed Payments alert (`txn-22`), Pending Manual Payment Verification alert (`txn-32`), pre-filtered deep links (`?status=pending`, `?status=suspended`).
3. **Financial Overview:** Missing Gross Transaction Value (GTV), Net Retained Revenue (`GTV − Refunds − Instructor Earnings`), Pending/Failed payment amounts, Payment Success Rate %, and *Disputed / Pending-Refund Revenue* callout. Missing RBAC masking for non-financial preview roles.
4. **Learning & Adoption Insights:** Missing top-performing courses, average completion progress, org adoption ratio (`used seats / purchased seats`), and enrollment trends on Dashboard (or seamless link to upgraded Analytics).
5. **Platform Health & Governance:** Missing latest simulated Backup Status card (`store.backups[0]`), checksum indicator, and governance summary (pending config/role updates).
6. **Recent Activity & Quick Actions:** Missing row click-through links to related records, `"Showing latest 8 of X"` pagination indicator, and prototype fallback for `Team Payments` link.

---

## 12. Duplicate and Unnecessary Content Assessment

- **Keep:** Dual-Market Snapshot (concise executive summary distinct from deep Analytics); Header Bell ↔ Action Center 1:1 parity.
- **Deduplicate:** `usr-ins-3` appearing as two separate counts inside `getAdminAlerts()` (either exclude suspended instructors from *Instructor Verification Review* or combine clearly with distinct sub-tag).
- **Relocate / Consolidate:**
  - Add the removed `Course Publishing Trend` and `Subscription Trend` charts into `AnalyticsReportsPage.tsx` (currently missing there!).
  - Keep `SuperAdminDashboardPage.tsx` focused on operational decisions + 2 revenue charts (or 1 revenue trend + 1 compact enrollment/completion summary).

---

## 13. Recommended Final Dashboard Structure

1. **Header & Context Toolbar:** `Executive Dashboard` heading, **Date Range**, **Market**, and **Organization** filters, `Export Summary CSV` (raw numeric + INR), `Reset Demo Data` (confirmed). Compact `Simulated Prototype Data · INR (₹)` strip showing exact active filter scope.
2. **Tier 1 — Executive KPIs (2 rows × 4):**
   - *Platform:* Total Users (+delta), Active Learners (+adoption %), Active / Total Instructors, Published / Total Courses (+completion %).
   - *Commercial (RBAC-gated):* Gross Transaction Value (`₹`, +delta), Current Month Revenue (`₹`, +MoM %), Net Retained Revenue (`₹`), Payment Success Rate (%).
3. **Tier 2 — Administrative Action Center (Prioritized & Deduplicated):**
   - Course Approvals, Org Verifications, Failed Payments, Pending Manual Transfers, Pending Refunds (preview), Pending Payouts (preview), Suspended Accounts, Security Events, Open Complaints, Expiring Subscriptions, Notifications. Deep-linked with query params.
4. **Tier 3 — Quick Actions (Role-Gated & Prototype-Safe):**
   - Same 10 shortcuts, with Financial Activity routing to the Phase 2 prototype Financial Management module once built (or clearly badged until then).
5. **Tier 4 — Financial Overview (3 Separate Channels + Consolidated):**
   - Individual Courses | Individual Subscriptions | Organization Plans | Consolidated GTV, Platform Commission, Instructor Pool, Refunds (Processed vs Pending), Outstanding Payouts, Failed/Pending Payments.
6. **Tier 5 — Platform Operations, Learning Adoption & Governance:**
   - 6 compact cards: User Account Status, Course Publishing Status, Organization Verification, Subscription Status, Security Events (Sim), **Backup & Governance Status (Sim)** + **Learning Adoption Snapshot** (Top Courses & Org Seat Utilization).
7. **Tier 6 — Focused Charts (2 Compact Visuals):**
   - Revenue Trend by Source (`day`/week buckets for `7d`/`30d`, `month` for `90d`/`12m`/`all`) + Revenue Mix Donut (with keyboard-accessible tooltips & drill-down).
8. **Tier 7 — Searchable Recent Activity Table:**
   - Tabs: Admin Actions, Transactions, Courses, Organizations, Subscriptions, Users — with filter parity, row click-through links, and `"Showing X of Y"` footer.

---

## 14. Priority-Wise Improvement Roadmap

| Priority | Item | Effort | Phase |
| --- | --- | --- | --- |
| **P0** | Deduplicate `usr-ins-3` count in `getAdminAlerts()` | Small | Pre-Phase 2 Polish |
| **P0** | Fix `pay-2` and `pay-5` demo reconciliation in `demoData.ts` | Small | Pre-Phase 2 Polish |
| **P0** | Add Failed Payments (`txn-22`) & Pending Manual Transfers (`txn-32`) to Action Center & Financial Summary | Small | Pre-Phase 2 / Phase 2 |
| **P0** | Fix `revenueTrend` bucket granularity for `7d`/`30d` & remove `Math.max` refund mask | Medium | Pre-Phase 2 Polish |
| **P0** | Neutralize CSV formula injection & add raw numeric columns in `exportRowsToCsv()` / `handleExportCsv()` | Small | Pre-Phase 2 Polish |
| **P0** | Rename `*Usd` schema keys to `*Inr` (with safe migration shim) | Medium | Start of Phase 2 |
| **P1** | Surface `enrollmentsInRange`, Completion Rate %, Active Instructors, GTV vs Net Retained, Payment Success Rate % | Medium | Phase 1.5 / Phase 2 |
| **P1** | Enforce RBAC masking on financial KPIs/Summary/Refund/Payout queues for non-financial preview roles | Small | Phase 1.5 |
| **P1** | Add Organization filter, pre-filtered deep links (`?status=...`), and clickable Recent Activity rows + count footer | Medium | Phase 1.5 |
| **P1** | Surface simulated Backup Status card (`store.backups`) | Small | Phase 1.5 |
| **P1** | Pass `asOfIso` (IST-aware helper) to `computeSubscriptionStatus()` | Small | Phase 1.5 |
| **P1** | Keyboard/focus tooltips & `<title>`/`sr-only` data summary in `SaCharts.tsx` | Medium | Phase 1.5 |
| **P1** | Add prototype fallback or clear status for `TeamPayments`, `TeamPlanPricing`, `PaymentSettings` | Medium | Phase 2 |
| **P2** | Previous-period delta badges (`vs prior 30d / MoM %`) on KPIs | Medium | Phase 8 |
| **P2** | Learning Adoption Snapshot (Top Courses, Seat Utilization, Org Adoption) | Medium | Phase 8 |
| **P2** | Restore Course Publishing & Subscription Trends inside `AnalyticsReportsPage.tsx` | Small | Phase 8 |
| **P3** | Scheduled report configuration prototype UI & customizable KPI widget order | Large | Phase 10/11 |

---

## 15. Exact Files Expected to Change in Future Implementation

- `frontend/src/super-admin/data/demoData.ts` (fix `pay-2`/`pay-5`, add recent Dec 20–30 audit entries, centralize commission policy constants)
- `frontend/src/super-admin/types/index.ts` (rename `*Usd` → `*Inr` in Phase 2 migration, optional alert sub-tags)
- `frontend/src/super-admin/store/superAdminStore.ts` (deduplicate `getAdminAlerts()`, add failed/pending payment alerts, fix `revenueTrend` buckets, fix `Math.max` refund mask, add `asOfIso` IST date helper, previous-period deltas, backup summary selector)
- `frontend/src/super-admin/utils/validation.ts` (`computeSubscriptionStatus()` accepting optional `asOfIso`)
- `frontend/src/super-admin/services/superAdminApi.ts` (CSV formula-injection escaping in `exportRowsToCsv()`)
- `frontend/src/super-admin/pages/SuperAdminDashboardPage.tsx` (Tier 1–7 improvements, RBAC masking, Org filter, clickable rows, backup card, raw-numeric CSV)
- `frontend/src/super-admin/components/SaCharts.tsx` (keyboard/touch tooltips, donut segment tooltips, Y-axis ticks, accessible summary)
- `frontend/src/super-admin/pages/CoursesPage.tsx`, `OrganizationsPage.tsx`, `UsersPage.tsx` (accept `?status=` query params for pre-filtered deep links)
- `frontend/src/super-admin/pages/AnalyticsReportsPage.tsx` (host relocated publishing/subscription trend charts)
- `frontend/src/test/super-admin-dashboard-phase1.test.tsx` (add regression tests for deduplicated alerts, payment alerts, payout math, `7d` chart buckets, RBAC masking, CSV safety)

---

## 16. Risks and Dependencies

- **Renaming `*Usd` keys** breaks old JSON backups unless a migration shim maps legacy `*Usd` keys → `*Inr` on `loadState()` and `validateBackupJson()`. Plan carefully at the start of Phase 2.
- **IST vs UTC boundary** causes 5.5-hour date mismatch around midnight; standardize on a single `todayIstIsoDate()` helper across store and tests.
- **Test coupling:** Existing `super-admin-console.test.tsx` asserts exact Action Center totals and `Total Open` parity with Header Bell; fixing the `usr-ins-3` double-count updates `Total Open` automatically across both surfaces (keeps parity!).
- **Live-API-only pages** (`TeamPayments`, `TeamPlanPricing`, `PaymentSettings`) remain non-functional offline until Phase 2 adds prototype mode adapters.

---

## 17. Testing Strategy for Next Implementation

1. **Unit / Store Invariant Tests:** Verify alert deduplication (no user counted twice), failed/pending payment alert counts, `pay-1..5` sum matching exact monthly completed non-refunded sales, `Math.max` removed (true processed refunds vs refunded transactions), `7d`/`30d` trend bucket counts, IST date helper, and `computeSubscriptionStatus(renewal, status, noticeDays, asOfIso)`.
2. **RBAC UI Tests:** Preview `Academic Governance Reviewer` and verify financial KPIs, Financial Overview, and Refund/Payout queues are masked/hidden.
3. **CSV Safety Tests:** Verify formula characters (`=`, `+`, `-`, `@`) are escaped and numeric columns export unformatted numbers + `Currency` column.
4. **Accessibility Tests:** Verify keyboard `Tab`/`focus` triggers chart tooltips in `SaCharts.tsx`.
5. **Regression Checks:** `tsc -b`, `oxlint src/super-admin`, `vite build`, full Vitest suites (`super-admin-dashboard-phase1.test.tsx`, `super-admin-console.test.tsx`), and `git status` confirming zero changes outside `frontend/src/super-admin/` & tests.

---

## 18. Final Recommendations & Open Questions

**Recommended Next Step:** Run a quick, focused **Pre-Phase 2 P0/P1 Dashboard Hardening pass** (fixes alert double-count, payout reconciliation, missing payment alerts, `7d` chart buckets, RBAC masking, CSV safety, and backup status card) **before** building Phase 2 (Financial Management). Alternatively, roll the `*Usd` → `*Inr` schema rename and payment failure/pending transfer workflows straight into Phase 2.

**Open Questions for Your Decision:**
1. Should **Instructor Verification Review** represent a separate onboarding status (new `verificationStatus` field) or merge into **Suspended / Restricted Accounts**?
2. Should **Pre-Phase 2 P0/P1 Dashboard fixes** be done as a standalone task first, or combined with the start of **Phase 2 – Financial Management**?
3. When previewing non-financial roles (e.g., *Academic Governance Reviewer*), should financial cards be **hidden completely** or shown as **"Restricted by role permissions"** placeholders?
4. Do you want `*Usd` internal TypeScript keys renamed to `*Inr` with a migration shim for old backups, starting in Phase 2?
