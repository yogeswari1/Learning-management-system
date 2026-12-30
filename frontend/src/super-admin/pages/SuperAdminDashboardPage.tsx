import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  GraduationCap,
  IndianRupee,
  LifeBuoy,
  Megaphone,
  Percent,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
  Wallet,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { SaDonutChart, SaStackedBarChart } from "@/super-admin/components/SaCharts";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaDrawer,
  SaEmptyState,
  SaKpiCard,
  SaNoticeBanner,
  SaPageHeader,
  SaStatusBadge,
  saCn,
} from "@/super-admin/components/SaPrimitives";
import { exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import {
  consumeStorageRecoveryNotice,
  saActions,
  saSelectors,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaAdminAlertItem,
  SaDateRangeKey,
  SaPermissionCategory,
} from "@/super-admin/types";
import { formatInr, formatNumberIn } from "@/super-admin/utils/currency";

type ActivityTab =
  | "audit"
  | "transactions"
  | "courses"
  | "organizations"
  | "subscriptions"
  | "users";

interface QuickActionDef {
  id: string;
  label: string;
  description: string;
  to: string;
  icon: typeof Users;
  permissionCategory: SaPermissionCategory;
}

const RANGE_LABELS: Record<SaDateRangeKey, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
  all: "All time",
};

const CHANNEL_LABELS: Record<string, string> = {
  individual_course: "Individual Course",
  individual_subscription: "Individual Subscription",
  org_subscription: "Org Subscription",
};

const QUICK_ACTIONS: readonly QuickActionDef[] = [
  { id: "qa-users", label: "Manage Users", description: "Learners, admins & status", to: "/super-admin/users", icon: Users, permissionCategory: "users" },
  { id: "qa-instructors", label: "Manage Instructors", description: "Faculty & creator roster", to: "/super-admin/users?role=instructor", icon: UserCheck, permissionCategory: "users" },
  { id: "qa-courses", label: "Manage Courses", description: "Reviews & catalog status", to: "/super-admin/courses", icon: BookOpen, permissionCategory: "courses" },
  { id: "qa-orgs", label: "Manage Organizations", description: "Approvals & tenants", to: "/super-admin/organizations", icon: Building2, permissionCategory: "organizations" },
  { id: "qa-finance", label: "Review Financial Activity", description: "Team payments & invoices", to: "/super-admin/team-payments", icon: IndianRupee, permissionCategory: "subscriptions" },
  { id: "qa-subs", label: "Manage Subscriptions", description: "Plans, renewals & billing", to: "/super-admin/subscriptions", icon: CreditCard, permissionCategory: "subscriptions" },
  { id: "qa-roles", label: "Roles & Permissions", description: "15-category RBAC matrix", to: "/super-admin/roles", icon: ShieldCheck, permissionCategory: "roles" },
  { id: "qa-audit", label: "Audit Logs", description: "Action history trail", to: "/super-admin/audit-logs", icon: Activity, permissionCategory: "auditLogs" },
  { id: "qa-announcements", label: "Announcements", description: "Platform broadcasts", to: "/super-admin/announcements", icon: Megaphone, permissionCategory: "announcements" },
  { id: "qa-settings", label: "Platform Settings", description: "Global configuration", to: "/super-admin/settings", icon: Settings, permissionCategory: "settings" },
];

function getAlertIcon(category: SaAdminAlertItem["category"]) {
  switch (category) {
    case "courses":
      return BookOpen;
    case "organizations":
      return Building2;
    case "financial":
      return Wallet;
    case "users":
      return UserX;
    case "subscriptions":
      return CreditCard;
    case "support":
      return LifeBuoy;
    case "security":
      return ShieldAlert;
    default:
      return Bell;
  }
}

function StatusRow({
  label,
  count,
  total,
  barColor,
}: {
  label: string;
  count: number;
  total: number;
  barColor: string;
}) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-bold text-slate-900">
          {formatNumberIn(count)} <span className="font-normal text-slate-500">({pct}%)</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}

interface UnifiedActivityRow {
  id: string;
  activity: string;
  relatedRecord: string;
  actor: string;
  date: string;
  status: string;
  detail?: string;
}

export function SuperAdminDashboardPage() {
  const store = useSaStore();
  const navigate = useNavigate();

  const [dateRange, setDateRange] = useState<SaDateRangeKey>("all");
  const [marketFilter, setMarketFilter] = useState<"all" | "individual" | "organization">("all");
  const [activityTab, setActivityTab] = useState<ActivityTab>("audit");
  const [activitySearch, setActivitySearch] = useState("");
  const [queueDrawer, setQueueDrawer] = useState<
    "refunds" | "payouts" | "failed_payments" | "pending_payments" | null
  >(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [recoveryMsg] = useState<string | null>(() => consumeStorageRecoveryNotice());

  const dashboard = useMemo(
    () => saSelectors.getExecutiveDashboardData(store, { range: dateRange, market: marketFilter }),
    [store, dateRange, marketFilter]
  );

  const activeRole = saSelectors.getActiveRole(store);
  const canResetDemo = saSelectors.can(store, "data", "create");
  const canExport = saSelectors.can(store, "analytics", "export");

  const { kpis, financial, trends, activity, alerts, metrics, dualMetrics, scoped, payoutAudit } = dashboard;
  const totalAlertsOpen = alerts.reduce((sum, item) => sum + item.count, 0);

  // Operational Status Counts derived strictly from market-scoped store records
  const userStatusBreakdown = useMemo(() => {
    const active = scoped.users.filter((u) => u.status === "active").length;
    const inactive = scoped.users.filter((u) => u.status === "inactive").length;
    const suspended = scoped.users.filter((u) => u.status === "suspended").length;
    return { active, inactive, suspended, total: scoped.users.length };
  }, [scoped.users]);

  const courseStatusBreakdown = useMemo(() => {
    const published = scoped.courses.filter((c) => c.status === "published").length;
    const pending = scoped.courses.filter((c) => c.status === "pending_approval").length;
    const underReview = scoped.courses.filter((c) => c.status === "under_review").length;
    const draft = scoped.courses.filter((c) => c.status === "draft").length;
    const reported = scoped.courses.filter((c) => c.status === "reported").length;
    return { published, pending, underReview, draft, reported, total: scoped.courses.length };
  }, [scoped.courses]);

  const orgStatusBreakdown = useMemo(() => {
    const active = scoped.organizations.filter((o) => o.status === "active").length;
    const pending = scoped.organizations.filter((o) => o.status === "pending").length;
    const inactive = scoped.organizations.filter((o) => o.status === "inactive").length;
    const rejected = scoped.organizations.filter((o) => o.status === "rejected").length;
    return { active, pending, inactive, rejected, total: scoped.organizations.length };
  }, [scoped.organizations]);

  const securityBreakdown = useMemo(() => {
    const pending = store.securityEvents.filter((e) => e.reviewStatus === "pending_review").length;
    const high = store.securityEvents.filter((e) => e.severity === "high").length;
    const blocked = store.securityEvents.filter((e) => e.status === "blocked").length;
    const reviewed = store.securityEvents.filter((e) => e.reviewStatus === "reviewed").length;
    return { pending, high, blocked, reviewed, total: store.securityEvents.length };
  }, [store.securityEvents]);

  const visibleQuickActions = QUICK_ACTIONS.filter((qa) =>
    saSelectors.can(store, qa.permissionCategory, "view")
  );

  // Build standardized Recent Activity rows (Activity, Related Record, Administrator, Date, Status)
  const activityRowsByTab: Record<ActivityTab, UnifiedActivityRow[]> = useMemo(() => {
    const auditRows: UnifiedActivityRow[] = activity.recentAuditLogs.map((a) => ({
      id: a.id,
      activity: a.action,
      relatedRecord: a.affectedEntity,
      actor: a.performedBy,
      date: a.timestamp,
      status: a.status,
      detail: a.module,
    }));

    const transactionRows: UnifiedActivityRow[] = activity.recentTransactions.map((t) => ({
      id: t.id,
      activity: `${CHANNEL_LABELS[t.channel] ?? t.channel} · ${formatInr(t.grossAmountUsd)}`,
      relatedRecord: `${t.referenceCode} — ${t.payerName}`,
      actor: "Simulated Billing",
      date: t.occurredAt,
      status: t.status,
      detail: t.description,
    }));

    const courseRows: UnifiedActivityRow[] = [
      ...activity.pendingCourseApprovals,
      ...activity.recentPublishedCourses,
    ]
      .slice(0, 10)
      .map((c) => ({
        id: c.id,
        activity: c.status === "published" ? "Course Published" : "Course Review Pending",
        relatedRecord: `${c.courseCode} — ${c.title}`,
        actor: c.instructorName,
        date: c.updatedAt,
        status: c.status,
        detail: `${c.category} · ${formatInr(c.price)}`,
      }));

    const orgRows: UnifiedActivityRow[] = activity.recentOrganizations.map((o) => ({
      id: o.id,
      activity: "Organization Registration",
      relatedRecord: `${o.code} — ${o.name}`,
      actor: o.contactPerson,
      date: o.registrationDate,
      status: o.status,
      detail: o.planName,
    }));

    const subRows: UnifiedActivityRow[] = activity.recentSubscriptions.map((s) => ({
      id: s.id,
      activity: `Subscription ${s.action} · ${formatInr(s.amountUsd)}`,
      relatedRecord: `${s.organizationName} (${s.toPlan})`,
      actor: s.performedBy,
      date: s.timestamp,
      status: s.action === "expired" ? "expired" : "completed",
      detail: s.notes,
    }));

    const userRows: UnifiedActivityRow[] = activity.recentUsers.map((u) => ({
      id: u.id,
      activity: `${u.roleLabel} Registered`,
      relatedRecord: `${u.userCode} — ${u.fullName}`,
      actor: u.organizationName,
      date: u.registrationDate,
      status: u.status,
      detail: u.email,
    }));

    return {
      audit: auditRows,
      transactions: transactionRows,
      courses: courseRows,
      organizations: orgRows,
      subscriptions: subRows,
      users: userRows,
    };
  }, [activity]);

  const q = activitySearch.trim().toLowerCase();
  const visibleActivityRows = useMemo(
    () =>
      activityRowsByTab[activityTab].filter(
        (r) =>
          !q ||
          `${r.activity} ${r.relatedRecord} ${r.actor} ${r.status} ${r.detail ?? ""}`
            .toLowerCase()
            .includes(q)
      ),
    [activityRowsByTab, activityTab, q]
  );

  const handleExportCsv = () => {
    // Raw unformatted numeric values + separate Unit/Currency column for Excel/BI compatibility
    // (formula-injection neutralization is enforced inside exportRowsToCsv)
    exportRowsToCsv(
      `hrx-super-admin-dashboard-inr-${dateRange}-${marketFilter}.csv`,
      ["Section", "Metric", "Value", "Unit / Currency", "Scope"],
      [
        ["Executive KPI", "Total Registered Users", kpis.totalRegisteredUsers, "Count", marketFilter],
        ["Executive KPI", "Active Learners", kpis.activeLearners, "Count", marketFilter],
        ["Executive KPI", "Total Instructors", kpis.totalInstructors, "Count", marketFilter],
        ["Executive KPI", "Total Organizations", kpis.totalOrganizations, "Count", marketFilter],
        ["Executive KPI", "Published Courses", kpis.publishedCourses, "Count", marketFilter],
        ["Executive KPI", "Pending Course Reviews", kpis.pendingCourseReviews, "Count", marketFilter],
        ["Executive KPI", "Enrollments in Range", kpis.enrollmentsInRange, "Count", `${RANGE_LABELS[dateRange]} (${marketFilter})`],
        ["Financial (Simulated)", "Gross Completed Transaction Value", financial.totalRevenue, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Current Month Completed Revenue", financial.monthlyRevenue, "INR", dashboard.currentMonthYm],
        ["Financial (Simulated)", "Individual Course Revenue", financial.individualCourseRevenue, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Individual Subscription Revenue", financial.individualSubscriptionRevenue, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Organization Subscription Revenue", financial.orgSubscriptionRevenue, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Platform Commission (Net Retained)", financial.netRetainedRevenue, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Instructor Earnings", financial.instructorEarnings, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Processed Refund Requests", financial.processedRefundAmount, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Refunded Transactions", financial.refundedTransactionsAmount, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Refund Reconciliation Delta", financial.refundReconciliationDelta, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Pending Refunds Amount", financial.pendingRefundsAmount, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Pending Refund Exposure (On Completed Txns)", financial.atRiskPendingRefundAmount, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Pending Manual Transfers Amount", financial.pendingAmount, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Failed Payments Amount", financial.failedAmount, "INR", RANGE_LABELS[dateRange]],
        ["Financial (Simulated)", "Outstanding Instructor Payouts", financial.outstandingPayouts, "INR", RANGE_LABELS[dateRange]],
        ["Operations", "Open Administrative Alerts (Distinct)", totalAlertsOpen, "Count", "Platform Backlog"],
        ["Dual-Market", "Distinct Learners", dualMetrics.totalDistinctLearners, "Count", "Platform"],
        ["Dual-Market", "Marketplace Enrollments", dualMetrics.individualEnrollments, "Count", "Prototype Store"],
        ["Dual-Market", "Org Course Assignments", dualMetrics.courseAssignments, "Count", "Prototype Store"],
        ...trends.revenueTrend.map((r) => [
          "Revenue Trend",
          r.label,
          r.total,
          "INR",
          `Individual Courses=${r.individualCourse}; Individual Subscriptions=${r.individualSub}; Org Subscriptions=${r.orgSub}`,
        ]),
      ]
    );
  };

  const handleConfirmReset = () => {
    saActions.resetDemoState(store.adminPreferences.displayName || "Super Admin");
    setResetConfirmOpen(false);
    setDateRange("all");
    setMarketFilter("all");
    setActivitySearch("");
  };

  const ACTIVITY_TABS: { key: ActivityTab; label: string }[] = [
    { key: "audit", label: "Admin Actions" },
    { key: "transactions", label: "Transactions (INR)" },
    { key: "courses", label: "Courses" },
    { key: "organizations", label: "Organizations" },
    { key: "subscriptions", label: "Subscriptions" },
    { key: "users", label: "Users" },
  ];

  const periodRangeHint = dashboard.startIso
    ? `${dashboard.startIso} to ${dashboard.endIso}`
    : "Full prototype history";

  return (
    <div className="space-y-6">
      {/* 1. Command Center Header & Global Filters */}
      <SaPageHeader
        eyebrow="HRX Global Super Admin · Platform Administration"
        title="Executive Dashboard"
        description="Operational command center for pending approvals, quick administrative actions, platform status, and simulated INR revenue."
        actions={
          <>
            <select
              aria-label="Dashboard date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as SaDateRangeKey)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#6D28D9] focus:outline-none"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="12m">Last 12 months</option>
              <option value="all">All time</option>
            </select>
            <select
              aria-label="Dashboard market filter"
              value={marketFilter}
              onChange={(e) =>
                setMarketFilter(e.target.value as "all" | "individual" | "organization")
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#6D28D9] focus:outline-none"
            >
              <option value="all">All Markets</option>
              <option value="individual">Individual Marketplace</option>
              <option value="organization">Organization Learning</option>
            </select>
            {canExport && (
              <SaButton variant="outline" onClick={handleExportCsv}>
                <Download className="size-3.5" />
                Export CSV
              </SaButton>
            )}
            {canResetDemo && (
              <SaButton variant="outline" onClick={() => setResetConfirmOpen(true)}>
                <RotateCcw className="size-3.5" />
                Reset Demo Data
              </SaButton>
            )}
          </>
        }
      />

      {recoveryMsg && (
        <SaNoticeBanner tone="warning" title="Storage Recovered">
          {recoveryMsg}
        </SaNoticeBanner>
      )}

      <SaNoticeBanner tone="info" title="Simulated Prototype Data · INR (₹)">
        All operational metrics and Indian Rupee financial figures are derived from the centralized browser store (no backend API calls, no real payments, and no live server health telemetry). Active window: <strong>{RANGE_LABELS[dateRange]}</strong> ({periodRangeHint}) · Market: <strong>{marketFilter === "all" ? "All Markets" : marketFilter === "individual" ? "Individual Marketplace" : "Organization Learning"}</strong>.
      </SaNoticeBanner>

      {/* 2. Executive KPI Cards (8 Clean, Scannable Core Indicators) */}
      <section aria-label="Executive Overview KPIs" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SaKpiCard
          label="Total Registered Users"
          value={formatNumberIn(kpis.totalRegisteredUsers)}
          sublabel={`${kpis.newUsersInRange} joined in selected window`}
          icon={Users}
          tone="accent"
          onClick={() => navigate("/super-admin/users")}
        />
        <SaKpiCard
          label="Active Learners"
          value={formatNumberIn(kpis.activeLearners)}
          sublabel={`${formatNumberIn(kpis.totalStudentsScoped)} learner(s) in market filter`}
          icon={UserCheck}
          tone="info"
          onClick={() => navigate("/super-admin/users")}
        />
        <SaKpiCard
          label="Total Instructors"
          value={formatNumberIn(kpis.totalInstructors)}
          sublabel="Faculty & course creators"
          icon={GraduationCap}
          tone="violet"
          onClick={() => navigate("/super-admin/users?role=instructor")}
        />
        <SaKpiCard
          label="Total Organizations"
          value={formatNumberIn(kpis.totalOrganizations)}
          sublabel={
            marketFilter === "individual"
              ? "Not applicable to Individual Marketplace"
              : `${kpis.activeOrganizations} active · ${kpis.pendingOrganizations} pending`
          }
          icon={Building2}
          tone="accent"
          onClick={() => navigate("/super-admin/organizations")}
        />
        <SaKpiCard
          label="Published Courses"
          value={formatNumberIn(kpis.publishedCourses)}
          sublabel={`${kpis.totalCoursesScoped} course(s) in market filter`}
          icon={BookOpen}
          tone="success"
          onClick={() => navigate("/super-admin/courses")}
        />
        <SaKpiCard
          label="Pending Course Reviews"
          value={formatNumberIn(kpis.pendingCourseReviews)}
          sublabel="Awaiting governance decision"
          icon={AlertTriangle}
          tone={kpis.pendingCourseReviews > 0 ? "warning" : "success"}
          onClick={() => navigate("/super-admin/courses")}
        />
        <SaKpiCard
          label="Total Platform Revenue"
          value={formatInr(kpis.totalPlatformRevenue)}
          sublabel={`${RANGE_LABELS[dateRange]} · ${financial.completedCount} completed`}
          icon={IndianRupee}
          tone="success"
          badge={<SaBadge tone="warning">Sim</SaBadge>}
        />
        <SaKpiCard
          label="Current Month Revenue"
          value={formatInr(kpis.monthlyRevenue)}
          sublabel={`Month: ${dashboard.currentMonthYm} (simulated)`}
          icon={TrendingUp}
          tone="violet"
        />
      </section>

      {/* 3. Administrative Action Center (Primary Operational Priority) */}
      <section aria-label="Action Center" className="sa-surface p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Administrative Action Center</h2>
            <p className="text-xs text-slate-500">
              Pending tasks synchronized with the top navigation notification bell
            </p>
          </div>
          <SaBadge tone={alerts.length > 0 ? "warning" : "success"}>
            {totalAlertsOpen} Total Open
          </SaBadge>
        </div>

        {alerts.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>All clear — no pending administrative tasks right now.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {alerts.map((item) => {
              const Icon = getAlertIcon(item.category);
              if (item.queueType) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQueueDrawer(item.queueType ?? null)}
                    className="group flex w-full cursor-pointer flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition-colors hover:border-[#6D28D9]/40 hover:bg-[#F5F3FF]/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="size-4 shrink-0 text-slate-600 group-hover:text-[#6D28D9]" />
                      <SaBadge tone={item.tone}>{item.count}</SaBadge>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{item.label}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                        {item.detail}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9]">
                      Preview queue <ArrowRight className="size-3" />
                    </span>
                  </button>
                );
              }
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className="group flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-[#6D28D9]/40 hover:bg-[#F5F3FF]/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="size-4 shrink-0 text-slate-600 group-hover:text-[#6D28D9]" />
                    <SaBadge tone={item.tone}>{item.count}</SaBadge>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{item.detail}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9]">
                    Open module <ArrowRight className="size-3" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Quick Administrative Actions (Role-Permission Gated) */}
      <section aria-label="Quick Actions" className="sa-surface p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Quick Actions</h2>
            <p className="text-xs text-slate-500">
              Shortcuts filtered by active role permissions ({activeRole?.name ?? "Super Admin"})
            </p>
          </div>
          <Link
            to="/super-admin/roles"
            className="text-xs font-semibold text-[#6D28D9] hover:underline"
          >
            Manage Roles →
          </Link>
        </div>

        {visibleQuickActions.length === 0 ? (
          <SaEmptyState
            icon={Shield}
            title="No permitted shortcuts"
            description="Your current preview role does not have view permissions for quick action modules."
          />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {visibleQuickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.id}
                  to={qa.to}
                  className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition-all hover:border-[#6D28D9]/50 hover:bg-[#F5F3FF]/50 hover:shadow-xs"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9] group-hover:bg-[#6D28D9] group-hover:text-white">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      {qa.label}
                    </span>
                    <span className="block truncate text-[10px] text-slate-500">
                      {qa.description}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Operational Status & Platform Overview (Controls over Charts) */}
      <section aria-label="Platform Overview and Operational Status" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {/* User Account Status */}
        <div className="sa-surface flex flex-col justify-between p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">User Account Status</h3>
              <Users className="size-4 text-[#6D28D9]" />
            </div>
            <div className="space-y-2.5">
              <StatusRow label="Active" count={userStatusBreakdown.active} total={userStatusBreakdown.total} barColor="#059669" />
              <StatusRow label="Inactive" count={userStatusBreakdown.inactive} total={userStatusBreakdown.total} barColor="#94A3B8" />
              <StatusRow label="Suspended" count={userStatusBreakdown.suspended} total={userStatusBreakdown.total} barColor="#DC2626" />
            </div>
          </div>
          <Link to="/super-admin/users" className="mt-3 text-[11px] font-semibold text-[#6D28D9] hover:underline">
            View Users Directory →
          </Link>
        </div>

        {/* Course Publishing Status */}
        <div className="sa-surface flex flex-col justify-between p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Course Publishing</h3>
              <BookOpen className="size-4 text-[#6D28D9]" />
            </div>
            <div className="space-y-2.5">
              <StatusRow label="Published" count={courseStatusBreakdown.published} total={courseStatusBreakdown.total} barColor="#059669" />
              <StatusRow label="Pending / Review" count={courseStatusBreakdown.pending + courseStatusBreakdown.underReview} total={courseStatusBreakdown.total} barColor="#D97706" />
              <StatusRow label="Draft" count={courseStatusBreakdown.draft} total={courseStatusBreakdown.total} barColor="#94A3B8" />
              <StatusRow label="Reported" count={courseStatusBreakdown.reported} total={courseStatusBreakdown.total} barColor="#DC2626" />
            </div>
          </div>
          <Link to="/super-admin/courses" className="mt-3 text-[11px] font-semibold text-[#6D28D9] hover:underline">
            Review Course Queue →
          </Link>
        </div>

        {/* Organization Verification */}
        <div className="sa-surface flex flex-col justify-between p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Organization Status</h3>
              <Building2 className="size-4 text-[#6D28D9]" />
            </div>
            <div className="space-y-2.5">
              <StatusRow label="Active" count={orgStatusBreakdown.active} total={orgStatusBreakdown.total} barColor="#059669" />
              <StatusRow label="Pending Verification" count={orgStatusBreakdown.pending} total={orgStatusBreakdown.total} barColor="#D97706" />
              <StatusRow label="Inactive" count={orgStatusBreakdown.inactive} total={orgStatusBreakdown.total} barColor="#94A3B8" />
              <StatusRow label="Rejected" count={orgStatusBreakdown.rejected} total={orgStatusBreakdown.total} barColor="#DC2626" />
            </div>
          </div>
          <Link to="/super-admin/organizations" className="mt-3 text-[11px] font-semibold text-[#6D28D9] hover:underline">
            Manage Organizations →
          </Link>
        </div>

        {/* Subscription Status */}
        <div className="sa-surface flex flex-col justify-between p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Subscription Status</h3>
              <CreditCard className="size-4 text-[#6D28D9]" />
            </div>
            <div className="space-y-2.5">
              <StatusRow label="Active / Trial" count={scoped.activeSubscriptions} total={scoped.subscriptionsCount} barColor="#059669" />
              <StatusRow label="Expiring Soon" count={scoped.expiringSubscriptions} total={scoped.subscriptionsCount} barColor="#D97706" />
              <StatusRow label="Expired" count={scoped.expiredSubscriptions} total={scoped.subscriptionsCount} barColor="#DC2626" />
            </div>
          </div>
          <Link to="/super-admin/subscriptions" className="mt-3 text-[11px] font-semibold text-[#6D28D9] hover:underline">
            Manage Subscriptions →
          </Link>
        </div>

        {/* Security Event Summary */}
        <div className="sa-surface flex flex-col justify-between p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900">Security Events (Sim)</h3>
              <ShieldAlert className="size-4 text-red-600" />
            </div>
            <div className="space-y-2.5">
              <StatusRow label="Pending Review" count={securityBreakdown.pending} total={securityBreakdown.total} barColor="#D97706" />
              <StatusRow label="High Severity" count={securityBreakdown.high} total={securityBreakdown.total} barColor="#DC2626" />
              <StatusRow label="Blocked" count={securityBreakdown.blocked} total={securityBreakdown.total} barColor="#7C3AED" />
              <StatusRow label="Reviewed" count={securityBreakdown.reviewed} total={securityBreakdown.total} barColor="#059669" />
            </div>
          </div>
          <Link to="/super-admin/security" className="mt-3 text-[11px] font-semibold text-[#6D28D9] hover:underline">
            Open Security Monitor →
          </Link>
        </div>
      </section>

      {/* 6. Financial Summary Panel (Compact INR Breakdown) */}
      <section aria-label="Financial Overview" className="sa-surface space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Financial Summary (INR)</h2>
              <SaBadge tone="warning">Simulated Data</SaBadge>
              <SaBadge tone="info">{RANGE_LABELS[dateRange]}</SaBadge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Computed from {(store.transactions ?? []).length} transactions, {(store.refundRequests ?? []).length} refund records, and {(store.instructorPayouts ?? []).length} payout records. Full financial workflows arrive in Phase 2.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {financial.hasRefundReconciliationMismatch && (
              <SaBadge tone="danger">
                Refund Mismatch: {formatInr(financial.refundReconciliationDelta)}
              </SaBadge>
            )}
            {!payoutAudit.allValid && (
              <SaBadge tone="danger">
                Payout Issues: {payoutAudit.invalidCount}
              </SaBadge>
            )}
            <SaButton variant="outline" size="sm" onClick={() => setQueueDrawer("failed_payments")}>
              Failed ({activity.failedPayments.length})
            </SaButton>
            <SaButton variant="outline" size="sm" onClick={() => setQueueDrawer("pending_payments")}>
              Pending Transfers ({activity.pendingPayments.length})
            </SaButton>
            <SaButton variant="outline" size="sm" onClick={() => setQueueDrawer("refunds")}>
              Refund Queue ({financial.pendingRefundsCount})
            </SaButton>
            <SaButton variant="outline" size="sm" onClick={() => setQueueDrawer("payouts")}>
              Payout Queue ({kpis.pendingPayoutsCount})
            </SaButton>
            <Link
              to="/super-admin/team-payments"
              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-2.5 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#EDE9FE]"
            >
              Team Payments <ArrowRight className="size-3" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Individual Courses</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900">{formatInr(financial.individualCourseRevenue)}</p>
            <p className="text-[11px] text-slate-500">30% platform / 70% instructor</p>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-teal-800 uppercase">Individual Subscriptions</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900">{formatInr(financial.individualSubscriptionRevenue)}</p>
            <p className="text-[11px] text-teal-900">Personal plans (sim)</p>
          </div>
          <div className="rounded-xl border border-violet-200 bg-[#F5F3FF] p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-[#5B21B6] uppercase">Org Subscriptions</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900">{formatInr(financial.orgSubscriptionRevenue)}</p>
            <p className="text-[11px] text-[#5B21B6]">Enterprise team plans (sim)</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-emerald-800 uppercase">Total Completed</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900">{formatInr(financial.totalRevenue)}</p>
            <p className="text-[11px] text-emerald-900">All-time: {formatInr(financial.allTimeRevenue)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-bold uppercase">Platform Commission</span>
              <Percent className="size-3.5 text-[#6D28D9]" />
            </div>
            <p className="mt-1 text-base font-extrabold text-slate-900">{formatInr(financial.platformCommission)}</p>
            <p className="text-[11px] text-slate-500">{financial.commissionSharePct}% retained share</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-bold uppercase">Instructor Earnings</span>
              <GraduationCap className="size-3.5 text-emerald-600" />
            </div>
            <p className="mt-1 text-base font-extrabold text-slate-900">{formatInr(financial.instructorEarnings)}</p>
            <p className="text-[11px] text-slate-500">{financial.instructorSharePct}% creator pool</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-bold uppercase">Refund Reconciliation</span>
              <RotateCcw className="size-3.5 text-red-600" />
            </div>
            <p className="mt-1 text-base font-extrabold text-slate-900">{formatInr(financial.processedRefundAmount)}</p>
            <p className="text-[11px] text-slate-500">
              Refunded txns: {formatInr(financial.refundedTransactionsAmount)} · Pending: {formatInr(financial.pendingRefundsAmount)}
            </p>
            {financial.hasRefundReconciliationMismatch && (
              <p className="mt-0.5 text-[10px] font-bold text-red-700">
                Delta: {formatInr(financial.refundReconciliationDelta)} (mismatch detected)
              </p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-bold uppercase">Outstanding Payouts</span>
              <Wallet className="size-3.5 text-amber-600" />
            </div>
            <p className="mt-1 text-base font-extrabold text-slate-900">{formatInr(financial.outstandingPayouts)}</p>
            <p className="text-[11px] text-slate-500">
              Paid: {formatInr(financial.paidPayouts)} · Failed/Pending txns: {financial.failedCount}/{financial.pendingCount}
            </p>
          </div>
        </div>
      </section>

      {/* 7. Dual-Market Snapshot (Compact, Disjoint Counts) */}
      <section aria-label="Dual-Market Snapshot" className="sa-surface space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Dual-Market Snapshot</h2>
            <p className="text-xs text-slate-500">
              Disjoint counts separating Individual Marketplace from Organization Learning (no double-counting).
            </p>
          </div>
          <Link to="/super-admin/analytics" className="text-xs font-semibold text-[#6D28D9] hover:underline">
            Full Analytics →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Distinct Learners</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{dualMetrics.totalDistinctLearners}</p>
            <p className="mt-1 text-[11px] text-slate-600">
              {dualMetrics.individualLearners} individual · {dualMetrics.organizationLearners} org · {dualMetrics.dualMarketLearners} both
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Canonical Courses</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{metrics.totalCourses}</p>
            <p className="mt-1 text-[11px] text-slate-600">
              {dualMetrics.marketplaceOnlyCourses} marketplace · {dualMetrics.organizationOnlyCourses} org · {dualMetrics.sharedCourses} shared
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-emerald-800 uppercase">Marketplace Enrollments</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{dualMetrics.individualEnrollments}</p>
            <p className="mt-1 text-[11px] text-emerald-900">
              {dualMetrics.marketplaceActiveAccess} active · {dualMetrics.marketplaceExpiredAccess} expired · {dualMetrics.marketplaceRevokedAccess} revoked
            </p>
          </div>
          <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-3.5">
            <p className="text-[11px] font-bold tracking-wide text-[#5B21B6] uppercase">Org Course Assignments</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{dualMetrics.courseAssignments}</p>
            <p className="mt-1 text-[11px] text-[#5B21B6]">
              {dualMetrics.activeCourseAssignments} active · {dualMetrics.completedCourseAssignments} completed · {dualMetrics.cancelledCourseAssignments} cancelled
            </p>
          </div>
        </div>
      </section>

      {/* 8. Searchable Recent Activity Table (Standardized Columns) */}
      <section aria-label="Recent Activity" className="sa-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Recent Activity</h2>
            <p className="text-xs text-slate-500">
              Searchable activity log across governance actions, INR transactions, courses, organizations, and users
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-3.5 text-slate-400" />
            <input
              type="text"
              aria-label="Search recent activity"
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
              placeholder="Search activity, record, admin..."
              className="sa-input pl-8"
            />
          </div>
        </div>

        <div className="sa-nav-scroll flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2">
          {ACTIVITY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActivityTab(tab.key)}
              className={saCn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors",
                activityTab === tab.key
                  ? "bg-[#6D28D9] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {visibleActivityRows.length === 0 ? (
          <SaEmptyState
            icon={Receipt}
            title="No matching activity"
            description="No records match the current tab, filter window, or search query."
          />
        ) : (
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Related Record</th>
                  <th>Administrator</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleActivityRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <p className="font-semibold text-slate-900">{row.activity}</p>
                      {row.detail && (
                        <p className="max-w-[240px] truncate text-[11px] text-slate-500">
                          {row.detail}
                        </p>
                      )}
                    </td>
                    <td className="max-w-[260px] truncate text-xs text-slate-700">
                      {row.relatedRecord}
                    </td>
                    <td className="text-xs text-slate-600">{row.actor}</td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{row.date}</td>
                    <td>
                      <SaStatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Award className="size-3.5 text-[#6D28D9]" />
            Showing {visibleActivityRows.length} of {activityRowsByTab[activityTab].length} record(s) ({RANGE_LABELS[dateRange]}) · Certificates: {metrics.certificatesIssued} issued / {metrics.certificatesRevoked} revoked
          </span>
          <Link to="/super-admin/audit-logs" className="font-semibold text-[#6D28D9] hover:underline">
            View Full Audit Logs →
          </Link>
        </div>
      </section>

      {/* 9. Focused Revenue Visualizations Only (Charts Do Not Dominate) */}
      <section aria-label="Revenue Insights" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="sa-surface p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Revenue Trend by Source (INR)</h2>
              <p className="text-xs text-slate-500">
                Completed simulated revenue ·{" "}
                {dateRange === "7d"
                  ? "Daily buckets (last 7 days)"
                  : dateRange === "30d"
                    ? "5-day intervals (last 30 days)"
                    : `Monthly buckets (${RANGE_LABELS[dateRange]})`}
              </p>
            </div>
            <Link
              to="/super-admin/analytics"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              More Charts in Analytics →
            </Link>
          </div>
          <SaStackedBarChart
            ariaLabel="Revenue trends by source in INR"
            valuePrefix="₹"
            series={[
              { key: "orgSub", label: "Org Subscriptions", color: "#6D28D9" },
              { key: "individualSub", label: "Individual Subscriptions", color: "#0D9488" },
              { key: "individualCourse", label: "Individual Courses", color: "#4F46E5" },
            ]}
            data={trends.revenueTrend.map((r) => ({
              label: r.label,
              values: {
                orgSub: r.orgSub,
                individualSub: r.individualSub,
                individualCourse: r.individualCourse,
              },
            }))}
          />
        </div>

        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Revenue Mix (INR)</h2>
              <p className="text-xs text-slate-500">{RANGE_LABELS[dateRange]} share</p>
            </div>
            <SaBadge tone="warning">Sim</SaBadge>
          </div>
          <SaDonutChart
            ariaLabel="Revenue source distribution in INR"
            valuePrefix="₹"
            centerValue={formatInr(financial.totalRevenue, { maximumFractionDigits: 0 })}
            centerLabel="Total INR"
            data={trends.revenueSourceDistribution}
          />
        </div>
      </section>

      {/* Read-Only Preview Drawer for Pending Financial Queues */}
      <SaDrawer
        open={queueDrawer !== null}
        title={
          queueDrawer === "refunds"
            ? "Pending Refund Requests (Preview)"
            : queueDrawer === "payouts"
              ? "Pending Instructor Payouts (Preview)"
              : queueDrawer === "failed_payments"
                ? "Failed Payments (Preview)"
                : "Pending Manual Transfers (Preview)"
        }
        subtitle="Read-only preview · Approve, reject, retry, and settlement actions will be implemented in Phase 2 (Financial Management)."
        onClose={() => setQueueDrawer(null)}
        footer={
          <>
            <SaButton variant="outline" onClick={() => setQueueDrawer(null)}>
              Close
            </SaButton>
            <Link
              to={
                queueDrawer === "refunds"
                  ? "/super-admin/subscriptions"
                  : queueDrawer === "payouts"
                    ? "/super-admin/users?role=instructor"
                    : "/super-admin/team-payments"
              }
              onClick={() => setQueueDrawer(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6]"
            >
              {queueDrawer === "refunds"
                ? "Open Subscriptions"
                : queueDrawer === "payouts"
                  ? "Open Instructors"
                  : "Open Team Payments"}
              <ArrowRight className="size-3.5" />
            </Link>
          </>
        }
      >
        {queueDrawer === "refunds" && (
          <div className="space-y-3">
            <SaNoticeBanner tone="warning" title="Simulated Preview · Phase 2 Pending">
              No payment gateway refund is executed here. Approval and rejection workflows will be added in Financial Management.
            </SaNoticeBanner>
            {activity.pendingRefunds.length === 0 ? (
              <SaEmptyState
                icon={CheckCircle2}
                title="No pending refunds"
                description="All simulated refund requests are resolved."
              />
            ) : (
              activity.pendingRefunds.map((ref) => (
                <div
                  key={ref.id}
                  className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-bold text-[#6D28D9]">
                        {ref.refundCode} · {ref.transactionRef}
                      </p>
                      <p className="font-semibold text-slate-900">{ref.learnerName}</p>
                      <p className="text-[11px] text-slate-500">{ref.learnerEmail}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-slate-900">
                        {formatInr(ref.amountUsd)}
                      </p>
                      <SaStatusBadge status={ref.status} />
                    </div>
                  </div>
                  {ref.courseTitle && (
                    <p className="text-[11px] font-medium text-slate-700">{ref.courseTitle}</p>
                  )}
                  <p className="text-[11px] text-slate-600">{ref.reason}</p>
                  <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock className="size-3" /> Requested {ref.requestedAt}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {queueDrawer === "payouts" && (
          <div className="space-y-3">
            <SaNoticeBanner tone="warning" title="Simulated Preview · Phase 2 Pending">
              No bank transfer occurs here. Full payout processing arrives in Financial Management.
            </SaNoticeBanner>
            {activity.pendingPayouts.length === 0 ? (
              <SaEmptyState
                icon={CheckCircle2}
                title="No pending payouts"
                description="All simulated instructor payouts are settled."
              />
            ) : (
              activity.pendingPayouts.map((pay) => (
                <div
                  key={pay.id}
                  className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-bold text-[#6D28D9]">
                        {pay.payoutCode} · {pay.periodLabel}
                      </p>
                      <p className="font-semibold text-slate-900">{pay.instructorName}</p>
                      <p className="text-[11px] text-slate-500">{pay.instructorEmail}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-slate-900">
                        {formatInr(pay.netPayoutUsd)}
                      </p>
                      <SaStatusBadge status={pay.status} />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {pay.coursesSold} sale(s) · Gross {formatInr(pay.grossSalesUsd)} · Fee{" "}
                    {formatInr(pay.platformFeeUsd)} · Method: {pay.method.replace(/_/g, " ")}
                  </p>
                  {pay.transactionIds && pay.transactionIds.length > 0 && (
                    <p className="font-mono text-[10px] text-slate-500">
                      Source txns: {pay.transactionIds.join(", ")}
                    </p>
                  )}
                  <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock className="size-3" /> Scheduled {pay.scheduledDate}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {(queueDrawer === "failed_payments" || queueDrawer === "pending_payments") && (
          <div className="space-y-3">
            <SaNoticeBanner tone="warning" title="Simulated Preview · Phase 2 Pending">
              These payment records are excluded from completed platform revenue until resolved or verified.
            </SaNoticeBanner>
            {(queueDrawer === "failed_payments"
              ? activity.failedPayments
              : activity.pendingPayments
            ).length === 0 ? (
              <SaEmptyState
                icon={CheckCircle2}
                title={
                  queueDrawer === "failed_payments"
                    ? "No failed payments"
                    : "No pending manual transfers"
                }
                description="All simulated payment records in this queue are clear for the selected market."
              />
            ) : (
              (queueDrawer === "failed_payments"
                ? activity.failedPayments
                : activity.pendingPayments
              ).map((tx) => (
                <div
                  key={tx.id}
                  className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] font-bold text-[#6D28D9]">
                        {tx.referenceCode}
                      </p>
                      <p className="font-semibold text-slate-900">{tx.payerName}</p>
                      <p className="text-[11px] text-slate-500">{tx.payerEmail}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-slate-900">
                        {formatInr(tx.grossAmountUsd)}
                      </p>
                      <SaStatusBadge status={tx.status} />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-700">{tx.description}</p>
                  <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock className="size-3" /> {tx.occurredAt} · {tx.paymentMethod.replace(/_/g, " ")}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </SaDrawer>

      {/* Controlled Reset Demo Data Confirmation */}
      <SaConfirmDialog
        open={resetConfirmOpen}
        title="Reset Prototype Demo Data?"
        message="This will restore the HRX Global Super Admin localStorage store to its initial INR seeded records (including demo transactions, refunds, and payouts). Student, Instructor, and Business Admin portals are unaffected."
        confirmLabel="Reset Demo Data"
        tone="danger"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
      />
    </div>
  );
}
