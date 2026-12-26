import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  LifeBuoy,
  RefreshCw,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { SaBarChart, SaDonutChart, SaLineChart } from "@/super-admin/components/SaCharts";
import {
  SaBadge,
  SaButton,
  SaKpiCard,
  SaNoticeBanner,
  SaPageHeader,
  SaSourceBadge,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import {
  exportRowsToCsv,
  fetchLiveDashboardSummary,
  tryFetchLiveDashboardOverview,
  type LiveDashboardSummary,
  type LiveDashboardSummaryPayload,
} from "@/super-admin/services/superAdminApi";
import {
  consumeStorageRecoveryNotice,
  saActions,
  saSelectors,
  useSaStore,
} from "@/super-admin/store/superAdminStore";

export function SuperAdminDashboardPage() {
  const store = useSaStore();
  const navigate = useNavigate();
  const [live, setLive] = useState<LiveDashboardSummary>({ isLive: false });
  const [liveSummary, setLiveSummary] = useState<LiveDashboardSummaryPayload | null>(null);
  const [liveSummaryError, setLiveSummaryError] = useState<string | null>(null);
  const [liveRange, setLiveRange] = useState<"7d" | "30d" | "90d" | "year" | "all">("30d");
  const [liveMarket, setLiveMarket] = useState<"all" | "individual" | "organization">("all");
  const [checking, setChecking] = useState(false);
  const [recoveryMsg] = useState<string | null>(() => consumeStorageRecoveryNotice());

  const loadLiveSummary = async (
    range: "7d" | "30d" | "90d" | "year" | "all",
    market: "all" | "individual" | "organization"
  ) => {
    const res = await fetchLiveDashboardSummary({ range, market });
    if (res.ok && res.data) {
      setLiveSummary(res.data);
      setLiveSummaryError(null);
    } else {
      setLiveSummary(null);
      setLiveSummaryError(res.error ?? "Live backend summary unavailable.");
    }
  };

  const checkLive = async () => {
    setChecking(true);
    const [data] = await Promise.all([
      tryFetchLiveDashboardOverview(),
      loadLiveSummary(liveRange, liveMarket),
    ]);
    setLive(data);
    setChecking(false);
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      tryFetchLiveDashboardOverview(),
      fetchLiveDashboardSummary({ range: liveRange, market: liveMarket }),
    ]).then(([overview, summaryRes]) => {
      if (!active) return;
      setLive(overview);
      if (summaryRes.ok && summaryRes.data) {
        setLiveSummary(summaryRes.data);
        setLiveSummaryError(null);
      } else {
        setLiveSummary(null);
        setLiveSummaryError(summaryRes.error ?? null);
      }
    });
    void saActions.syncLiveOrganizations();
    return () => {
      active = false;
    };
  }, [liveRange, liveMarket]);

  const handleExportLiveSummary = () => {
    if (!liveSummary) return;
    exportRowsToCsv(
      `hrx-dashboard-summary-${liveRange}-${liveMarket}.csv`,
      ["Section", "Metric", "Value"],
      [
        ["Platform", "Total Users", liveSummary.platform.total_users],
        ["Platform", "Active Users", liveSummary.platform.active_users],
        ["Platform", "Total Learners", liveSummary.platform.total_learners],
        ["Platform", "Total Instructors", liveSummary.platform.total_instructors],
        ["Platform", "Published Courses", liveSummary.platform.published_courses],
        ["Platform", "Completion Rate (%)", liveSummary.platform.completion_rate],
        ["Individual Marketplace", "Individual Learners", liveSummary.individual_marketplace.individual_learners],
        ["Individual Marketplace", "Gross Course Sales", liveSummary.individual_marketplace.gross_course_sales],
        ["Individual Marketplace", "Gross Subscription Sales", liveSummary.individual_marketplace.gross_subscription_sales],
        ["Organization Learning", "Active Organizations", liveSummary.organization_learning.active_organizations],
        ["Organization Learning", "Purchased Seats", liveSummary.organization_learning.purchased_seats],
        ["Organization Learning", "Used Seats", liveSummary.organization_learning.used_seats],
        ["Organization Learning", "Gross Team Sales", liveSummary.organization_learning.gross_team_sales],
        ["Financial", "Gross Transaction Value", liveSummary.financial.gross_transaction_value],
        ["Financial", "Pending Payments Value", liveSummary.financial.pending_payments_value],
        ["Financial", "Currency", liveSummary.financial.currency],
      ]
    );
  };

  // ALL statistics derived dynamically from current prototype store via centralized selector
  const metrics = saSelectors.getDashboardMetrics(store);
  const dualMetrics = saSelectors.getDualMarketMetrics(store);
  const activeRole = saSelectors.getActiveRole(store);

  const pendingCourseReviews = Math.max(0, metrics.pendingApprovals - metrics.pendingOrganizations);
  const expiringOrExpiredSubs = metrics.expiringSubscriptions + metrics.expiredSubscriptions;

  // Action Center: show only genuinely actionable items backed by current store data
  const actionCenterItems = [
    {
      id: "course-reviews",
      label: "Pending Course Reviews",
      detail: "Submitted or under-review courses awaiting governance decision",
      count: pendingCourseReviews,
      to: "/super-admin/courses",
      tone: "violet" as const,
      icon: BookOpen,
    },
    {
      id: "org-approvals",
      label: "Pending Organization Approvals",
      detail: "Tenant registrations awaiting activation or rejection",
      count: metrics.pendingOrganizations,
      to: "/super-admin/organizations",
      tone: "warning" as const,
      icon: Building2,
    },
    {
      id: "support-tickets",
      label: "Open or Escalated Complaints",
      detail: "Unresolved support tickets needing admin follow-up",
      count: metrics.openTickets,
      to: "/super-admin/support",
      tone: "danger" as const,
      icon: LifeBuoy,
    },
    {
      id: "expiring-subs",
      label: "Expiring / Expired Subscriptions",
      detail: "Simulated plan renewals requiring attention",
      count: expiringOrExpiredSubs,
      to: "/super-admin/subscriptions",
      tone: "warning" as const,
      icon: CreditCard,
    },
    {
      id: "security-reviews",
      label: "Unreviewed Security Events",
      detail: "Flagged access or permission events pending sign-off",
      count: metrics.pendingSecurityReviews,
      to: "/super-admin/security",
      tone: "danger" as const,
      icon: ShieldAlert,
    },
    {
      id: "unread-notifications",
      label: "Unread Notifications (Sim)",
      detail: "Simulated announcement delivery records not yet acknowledged",
      count: metrics.unreadNotifications,
      to: "/super-admin/announcements",
      tone: "info" as const,
      icon: Bell,
    },
  ].filter((item) => item.count > 0);

  const planDistribution = store.plans.map((p) => ({
    label: p.tier,
    value: store.subscriptions.filter((s) => s.tier === p.tier).length,
  }));

  const orgComparison = store.organizations.map((o) => {
    const st = saSelectors.getOrganizationStats(store, o.id);
    return {
      label: o.logoInitials,
      value: st.totalUsers,
      secondary: st.courses,
    };
  });

  // Compute registration distribution by month from actual user records
  const monthBuckets = new Map<string, { students: number; instructors: number }>();
  for (const u of store.users) {
    const ym = (u.registrationDate || "2026-12").slice(0, 7);
    const cur = monthBuckets.get(ym) ?? { students: 0, instructors: 0 };
    if (u.role === "student") cur.students += 1;
    if (u.role === "instructor") cur.instructors += 1;
    monthBuckets.set(ym, cur);
  }
  const sortedMonths = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6);

  // Reconciled Course Enrollment chart derived strictly from actual store.enrollments records
  const courseEnrollmentData = store.courses.map((c) => {
    const actualRecords = store.enrollments.filter((e) => e.courseId === c.id);
    const avgProgress =
      actualRecords.length > 0
        ? Math.round(actualRecords.reduce((acc, r) => acc + r.progressPct, 0) / actualRecords.length)
        : 0;
    return {
      id: c.id,
      code: c.courseCode.replace("CRS-", ""),
      title: c.title,
      recordedEnrollments: actualRecords.length,
      completedCount: actualRecords.filter((e) => e.status === "completed").length,
      avgProgress,
      catalogEstimate: c.enrollmentCount,
    };
  });

  return (
    <div className="space-y-6">
      {/* 1. Dashboard Header & Data-Source Indicator */}
      <SaPageHeader
        title="Super Admin Dashboard"
        description="Action-oriented governance overview derived dynamically from shared prototype records and optional Django read-only APIs."
        actions={
          <>
            {activeRole && (
              <Link
                to="/super-admin/roles"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Role: {activeRole.name}
              </Link>
            )}
            <SaButton variant="outline" onClick={() => void checkLive()} disabled={checking}>
              <RefreshCw className={`size-3.5 ${checking ? "animate-spin" : ""}`} />
              Refresh Live Check
            </SaButton>
          </>
        }
      />

      {recoveryMsg && (
        <SaNoticeBanner tone="warning" title="Storage Recovered">
          {recoveryMsg}
        </SaNoticeBanner>
      )}

      <SaNoticeBanner
        tone={live.isLive ? "success" : "info"}
        title={live.isLive ? "Hybrid Data Mode (Live API + Prototype Store)" : "Prototype Store Active"}
      >
        {live.isLive
          ? `Connected to live Django API (/api/v1/admin/lms/dashboard/overview/): ${live.totalLearners ?? 0} live learners and ${live.totalCourses ?? 0} live courses detected. Live financial and dual-market metrics appear in the Live Platform Summary panel below.`
          : "All KPI cards, Action Center items, and charts below are computed from the centralized localStorage prototype store. No live backend metrics are fabricated."}
      </SaNoticeBanner>

      {/* Live Backend Dual-Market & Financial Summary (Strictly Real PostgreSQL Data) */}
      <section aria-label="Live Backend Platform Summary" className="sa-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Live Platform, Market & Financial Summary</h2>
              <SaBadge tone={liveSummary ? "success" : "neutral"}>
                {liveSummary ? "PostgreSQL Live" : "Unavailable"}
              </SaBadge>
            </div>
            <p className="text-xs text-slate-500">
              Separates Individual Marketplace from Organization Learning and keeps GTV, pending, failed, rejected, and refunded totals distinct.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Live dashboard date range"
              value={liveRange}
              onChange={(e) => setLiveRange(e.target.value as "7d" | "30d" | "90d" | "year" | "all")}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="year">Last 12 months</option>
              <option value="all">All time</option>
            </select>
            <select
              aria-label="Live dashboard market filter"
              value={liveMarket}
              onChange={(e) => setLiveMarket(e.target.value as "all" | "individual" | "organization")}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Markets</option>
              <option value="individual">Individual Marketplace</option>
              <option value="organization">Organization Learning</option>
            </select>
            <SaButton variant="outline" onClick={handleExportLiveSummary} disabled={!liveSummary}>
              Export CSV
            </SaButton>
          </div>
        </div>
        {liveSummaryError && !liveSummary && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
            Live backend summary could not be loaded: {liveSummaryError}
          </div>
        )}
        {liveSummary && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Platform Users & Courses</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{liveSummary.platform.total_users} users</p>
              <p className="mt-1 text-[11px] text-slate-600">{liveSummary.platform.published_courses}/{liveSummary.platform.total_courses} published · {liveSummary.platform.completion_rate}% completion</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Individual Marketplace</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{liveSummary.individual_marketplace.individual_learners} learners</p>
              <p className="mt-1 text-[11px] text-emerald-900">Courses: {liveSummary.financial.currency} {liveSummary.individual_marketplace.gross_course_sales}</p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-800">Organization Learning</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{liveSummary.organization_learning.active_organizations}/{liveSummary.organization_learning.total_organizations} orgs</p>
              <p className="mt-1 text-[11px] text-indigo-900">Seats: {liveSummary.organization_learning.used_seats}/{liveSummary.organization_learning.purchased_seats}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-800">Financial Overview</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{liveSummary.financial.currency} {liveSummary.financial.gross_transaction_value}</p>
              <p className="mt-1 text-[11px] text-amber-900">Pending: {liveSummary.financial.currency} {liveSummary.financial.pending_payments_value}</p>
            </div>
          </div>
        )}
      </section>

      {/* 2. Compact Action Center (Prioritized Above Analytics) */}
      <section aria-label="Action Center" className="sa-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Action Center</h2>
            <p className="text-xs text-slate-500">Pending administrative items requiring review or follow-up</p>
          </div>
          <SaBadge tone={actionCenterItems.length > 0 ? "warning" : "success"}>
            {actionCenterItems.reduce((sum, item) => sum + item.count, 0)} Total Open
          </SaBadge>
        </div>

        {actionCenterItems.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>All clear — there are no pending administrative actions right now.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {actionCenterItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className="mt-0.5 size-4 shrink-0 text-slate-600 group-hover:text-indigo-600" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{item.label}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{item.detail}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <SaBadge tone={item.tone}>{item.count}</SaBadge>
                    <ArrowRight className="size-3.5 text-slate-400 group-hover:text-indigo-600" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Essential KPI Cards */}
      <section aria-label="Platform overview metrics" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <SaKpiCard
          label="Total Organizations"
          value={metrics.totalOrganizations}
          sublabel={`${metrics.activeOrganizations} active · ${metrics.inactiveOrganizations} inactive`}
          icon={Building2}
          tone="accent"
          onClick={() => navigate("/super-admin/organizations")}
        />
        <SaKpiCard
          label="Total Instructors"
          value={metrics.totalInstructors}
          sublabel="Derived from Users directory"
          icon={GraduationCap}
          tone="violet"
          onClick={() => navigate("/super-admin/users")}
        />
        <SaKpiCard
          label="Total Students"
          value={metrics.totalStudents}
          sublabel={live.isLive && live.totalLearners !== undefined ? `Live API: ${live.totalLearners}` : "Derived from Users directory"}
          icon={Users}
          tone="info"
          badge={live.isLive ? <SaBadge tone="success">Live+{metrics.totalStudents}</SaBadge> : undefined}
          onClick={() => navigate("/super-admin/users")}
        />
        <SaKpiCard
          label="Total Courses"
          value={metrics.totalCourses}
          sublabel={live.isLive && live.totalCourses !== undefined ? `Live API: ${live.totalCourses}` : "Derived from Courses catalog"}
          icon={BookOpen}
          tone="accent"
          onClick={() => navigate("/super-admin/courses")}
        />
        <SaKpiCard
          label="Active Courses"
          value={metrics.activeCourses}
          sublabel="Published courses"
          icon={CheckCircle2}
          tone="success"
          onClick={() => navigate("/super-admin/courses")}
        />
        <SaKpiCard
          label="Pending Approvals"
          value={metrics.pendingApprovals}
          sublabel={`${metrics.pendingOrganizations} orgs + ${pendingCourseReviews} courses`}
          icon={AlertTriangle}
          tone="warning"
          onClick={() => navigate("/super-admin/organizations")}
        />
        <SaKpiCard
          label="Active Subscriptions"
          value={metrics.activeSubscriptions}
          sublabel={`${metrics.expiringSubscriptions} expiring soon (sim)`}
          icon={CreditCard}
          tone="success"
          onClick={() => navigate("/super-admin/subscriptions")}
        />
        <SaKpiCard
          label="Expired Subscriptions"
          value={metrics.expiredSubscriptions}
          sublabel="Needs simulated renewal"
          icon={XCircle}
          tone="danger"
          onClick={() => navigate("/super-admin/subscriptions")}
        />
        <SaKpiCard
          label="Open Support Tickets"
          value={metrics.openTickets}
          sublabel="Unresolved requests"
          icon={LifeBuoy}
          tone="warning"
          onClick={() => navigate("/super-admin/support")}
        />
        <SaKpiCard
          label="Certificates Issued"
          value={metrics.certificatesIssued}
          sublabel={`${metrics.certificatesRevoked} revoked`}
          icon={Award}
          tone="violet"
          onClick={() => navigate("/super-admin/certificates")}
        />
      </section>

      {/* 3b. Dual-Market Snapshot (Disjoint Counts, No Double-Counting) */}
      <section aria-label="Dual-Market Snapshot" className="sa-surface space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Dual-Market Snapshot</h2>
            <p className="text-xs text-slate-500">
              Separates Individual Marketplace from Organization Learning without double-counting learners or mixing enrollments with assignments.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SaBadge tone="info">Prototype Store</SaBadge>
            <Link to="/super-admin/analytics" className="text-xs font-semibold text-indigo-600 hover:underline">
              Full Analytics →
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Distinct Learners</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{dualMetrics.totalDistinctLearners}</p>
            <p className="mt-1 text-[11px] text-slate-600">
              {dualMetrics.individualLearners} individual · {dualMetrics.organizationLearners} org · {dualMetrics.dualMarketLearners} both
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Canonical Courses</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{metrics.totalCourses}</p>
            <p className="mt-1 text-[11px] text-slate-600">
              {dualMetrics.marketplaceOnlyCourses} marketplace · {dualMetrics.organizationOnlyCourses} org · {dualMetrics.sharedCourses} shared
              {dualMetrics.unspecifiedMarketCourses > 0 ? ` · ${dualMetrics.unspecifiedMarketCourses} unspec.` : ""}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">Marketplace Enrollments</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{dualMetrics.individualEnrollments}</p>
            <p className="mt-1 text-[11px] text-emerald-900">
              Access: {dualMetrics.marketplaceActiveAccess} active · {dualMetrics.marketplaceExpiredAccess} expired · {dualMetrics.marketplaceRevokedAccess} revoked
            </p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-800">Org Course Assignments</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{dualMetrics.courseAssignments}</p>
            <p className="mt-1 text-[11px] text-indigo-900">
              {dualMetrics.activeCourseAssignments} active · {dualMetrics.completedCourseAssignments} completed · {dualMetrics.cancelledCourseAssignments} cancelled
            </p>
          </div>
        </div>
      </section>

      {/* 4. Institutional Analytics Charts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Registration Cohorts</h2>
              <p className="text-xs text-slate-500">Grouped by registration month from User Directory</p>
            </div>
            <SaBadge tone="info">Computed</SaBadge>
          </div>
          <SaLineChart
            ariaLabel="Student and instructor registration trends"
            primaryLabel="Students"
            secondaryLabel="Instructors"
            data={sortedMonths.map(([label, counts]) => ({
              label,
              value: counts.students,
              secondary: counts.instructors,
            }))}
          />
        </div>

        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Users by Organization</h2>
              <p className="text-xs text-slate-500">Computed from active relational user assignments</p>
            </div>
            <SaBadge tone="info">Computed</SaBadge>
          </div>
          <SaBarChart
            ariaLabel="Users by organization"
            barColor="#4F46E5"
            data={orgComparison}
          />
        </div>

        <div className="sa-surface p-5">
          <h2 className="text-sm font-bold text-slate-900">Subscription Tiers (Simulated)</h2>
          <p className="mb-3 text-xs text-slate-500">Organization distribution by assigned plan</p>
          <SaDonutChart ariaLabel="Subscription distribution" data={planDistribution} />
        </div>

        <div className="sa-surface p-5">
          <h2 className="text-sm font-bold text-slate-900">Account Status</h2>
          <p className="mb-3 text-xs text-slate-500">Centralized directory breakdown</p>
          <SaDonutChart
            ariaLabel="User status breakdown"
            data={[
              { label: "Active", value: metrics.activeUsers, color: "#059669" },
              { label: "Inactive", value: metrics.inactiveUsers, color: "#94A3B8" },
              { label: "Suspended", value: metrics.suspendedUsers, color: "#DC2626" },
            ]}
          />
        </div>
      </section>

      {/* 5. Academic Performance & Reconciled Enrollment Data */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Prototype Enrollment Records by Course</h2>
              <p className="text-xs text-slate-500">
                Counted strictly from {store.enrollments.length} linked prototype enrollment record(s)
              </p>
            </div>
            <SaBadge tone="info">Reconciled</SaBadge>
          </div>
          <SaBarChart
            ariaLabel="Recorded course enrollments"
            barColor="#7C3AED"
            data={courseEnrollmentData.map((c) => ({
              label: c.code,
              value: c.recordedEnrollments,
            }))}
          />
          <p className="mt-2 text-[11px] text-slate-400">
            Note: Illustrative catalog totals on course cards are excluded here to prevent conflicting figures.
          </p>
        </div>

        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Academic Progress (Recorded Enrollments)</h2>
              <p className="text-xs text-slate-500">Average learner progress % from linked enrollment rows</p>
            </div>
            <SaBadge tone="info">Computed</SaBadge>
          </div>
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr><th>Course</th><th>Records</th><th>Completed</th><th>Avg Progress</th></tr>
              </thead>
              <tbody>
                {courseEnrollmentData.map((row) => (
                  <tr key={row.id}>
                    <td className="max-w-[210px] truncate font-medium text-slate-900">{row.title}</td>
                    <td>{row.recordedEnrollments}</td>
                    <td>{row.completedCount}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-indigo-600" style={{ width: `${row.avgProgress}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-slate-700">{row.avgProgress}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. Recent Administrative Activity & Summaries */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="sa-surface p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Administrative Activity</h2>
            <Link to="/super-admin/audit-logs" className="text-xs font-semibold text-indigo-600 hover:underline">
              Full Audit Log →
            </Link>
          </div>
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr><th>Audit ID</th><th>Action</th><th>Entity</th><th>Source</th><th>Time</th></tr>
              </thead>
              <tbody>
                {store.auditLogs.slice(0, 6).map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono text-[11px] text-slate-500">{log.auditCode}</td>
                    <td className="font-mono text-[11px] font-semibold text-indigo-700">{log.action}</td>
                    <td className="max-w-[200px] truncate">{log.affectedEntity}</td>
                    <td><SaSourceBadge source={log.source} /></td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{log.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="sa-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Organizations Snapshot</h2>
            <Link to="/super-admin/organizations" className="text-xs font-semibold text-indigo-600 hover:underline">
              Manage →
            </Link>
          </div>
          <div className="space-y-2">
            {store.organizations.slice(0, 4).map((org) => {
              const st = saSelectors.getOrganizationStats(store, org.id);
              return (
                <div key={org.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white" style={{ backgroundColor: org.logoColor }}>
                      {org.logoInitials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{org.name}</p>
                      <p className="text-[11px] text-slate-500">{st.instructors} inst · {st.students} stu · {st.courses} courses</p>
                    </div>
                  </div>
                  <SaStatusBadge status={org.status} />
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
