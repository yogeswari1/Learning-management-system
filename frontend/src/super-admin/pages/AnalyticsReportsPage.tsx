import { useMemo, useState } from "react";
import { BarChart3, Download, Printer } from "lucide-react";

import { SaBarChart, SaDonutChart } from "@/super-admin/components/SaCharts";
import {
  SaBadge,
  SaButton,
  SaEmptyState,
  SaNoticeBanner,
  SaPageHeader,
} from "@/super-admin/components/SaPrimitives";
import { SaLiveAnalyticsFunnelPanel } from "@/super-admin/components/SaLiveOpsAndCommercialPanels";
import { exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import { saSelectors, useSaPermission, useSaStore } from "@/super-admin/store/superAdminStore";
import { computeSubscriptionStatus } from "@/super-admin/utils/validation";

type ReportTab =
  | "dual_market"
  | "users"
  | "organizations"
  | "teams"
  | "courses"
  | "enrollments"
  | "academic"
  | "subscriptions"
  | "support"
  | "certificates";

type MarketFilter = "all" | "individual" | "organization";

const TABS: readonly { key: ReportTab; label: string }[] = [
  { key: "dual_market", label: "Dual-Market" },
  { key: "users", label: "Users" },
  { key: "organizations", label: "Organizations" },
  { key: "teams", label: "Teams" },
  { key: "courses", label: "Courses" },
  { key: "enrollments", label: "Enrollments" },
  { key: "academic", label: "Academic" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "support", label: "Support" },
  { key: "certificates", label: "Certificates" },
];

function inDateRange(dateStr: string | undefined, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!dateStr) return false;
  const part = dateStr.slice(0, 10);
  if (from && part < from) return false;
  if (to && part > to) return false;
  return true;
}

function matchesOrgFilter(entityOrgId: string | undefined, orgFilter: string): boolean {
  if (orgFilter === "all") return true;
  if (orgFilter === "__independent__") return !entityOrgId;
  return entityOrgId === orgFilter;
}

export function AnalyticsReportsPage() {
  const store = useSaStore();
  const canExport = useSaPermission("analytics", "export");
  const [tab, setTab] = useState<ReportTab>("dual_market");
  const [orgFilter, setOrgFilter] = useState("all");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const noticeDays = store.settings.notifications.subscriptionExpiryNoticeDays || 30;
  const dualMetrics = saSelectors.getDualMarketMetrics(store);
  const orgNameById = useMemo(
    () => new Map(store.organizations.map((o) => [o.id, o.name])),
    [store.organizations]
  );

  const filteredOrgs = useMemo(
    () =>
      store.organizations.filter(
        (o) =>
          (orgFilter === "all" || o.id === orgFilter) &&
          (statusFilter === "all" || o.status === statusFilter) &&
          inDateRange(o.registrationDate, dateFrom, dateTo)
      ),
    [store.organizations, orgFilter, statusFilter, dateFrom, dateTo]
  );

  const filteredUsers = useMemo(
    () =>
      store.users.filter((u) => {
        if (!matchesOrgFilter(u.organizationId, orgFilter)) return false;
        if (marketFilter === "individual" && u.learnerType !== "individual" && u.learnerType !== "both") return false;
        if (marketFilter === "organization" && u.role === "student" && u.learnerType !== "organization" && u.learnerType !== "both") return false;
        if (statusFilter !== "all" && u.status !== statusFilter) return false;
        if (!inDateRange(u.registrationDate, dateFrom, dateTo)) return false;
        return true;
      }),
    [store.users, orgFilter, marketFilter, statusFilter, dateFrom, dateTo]
  );

  const filteredCourses = useMemo(
    () =>
      store.courses.filter((c) => {
        if (!matchesOrgFilter(c.organizationId, orgFilter)) return false;
        if (
          marketFilter === "individual" &&
          c.marketAvailability !== "marketplace_only" &&
          c.marketAvailability !== "both"
        ) return false;
        if (
          marketFilter === "organization" &&
          c.marketAvailability !== "organization_only" &&
          c.marketAvailability !== "both"
        ) return false;
        if (statusFilter !== "all" && c.status !== statusFilter) return false;
        if (!inDateRange(c.createdAt, dateFrom, dateTo)) return false;
        return true;
      }),
    [store.courses, orgFilter, marketFilter, statusFilter, dateFrom, dateTo]
  );

  const filteredEnrollments = useMemo(
    () =>
      store.enrollments.filter((e) => {
        if (!matchesOrgFilter(e.organizationId, orgFilter)) return false;
        if (marketFilter === "individual" && e.source !== "individual_marketplace") return false;
        if (marketFilter === "organization" && e.source !== "organization_assigned") return false;
        if (statusFilter !== "all" && e.status !== statusFilter) return false;
        if (!inDateRange(e.enrolledAt, dateFrom, dateTo)) return false;
        return true;
      }),
    [store.enrollments, orgFilter, marketFilter, statusFilter, dateFrom, dateTo]
  );

  const filteredAssignments = useMemo(
    () =>
      store.courseAssignments.filter((a) => {
        if (marketFilter === "individual") return false;
        if (orgFilter === "__independent__") return false;
        if (orgFilter !== "all" && a.organizationId !== orgFilter) return false;
        if (statusFilter !== "all" && a.status !== statusFilter) return false;
        if (!inDateRange(a.createdAt, dateFrom, dateTo)) return false;
        return true;
      }),
    [store.courseAssignments, orgFilter, marketFilter, statusFilter, dateFrom, dateTo]
  );

  const filteredTeams = useMemo(() => {
    if (orgFilter === "__independent__" || marketFilter === "individual") return [];
    const targetOrgs = orgFilter === "all" ? store.organizations : store.organizations.filter((o) => o.id === orgFilter);
    return targetOrgs.flatMap((org) => {
      const ov = saSelectors.getOrganizationLearningOverview(store, org.id);
      return ov.teamSummaries
        .filter((ts) => statusFilter === "all" || ts.team.status === statusFilter)
        .filter((ts) => inDateRange(ts.team.createdAt, dateFrom, dateTo))
        .map((ts) => ({
          ...ts,
          organizationName: org.name,
          organizationInitials: org.logoInitials,
        }));
    });
  }, [store, orgFilter, marketFilter, statusFilter, dateFrom, dateTo]);

  const filteredSubs = useMemo(
    () =>
      store.subscriptions
        .map((s) => ({
          ...s,
          effectiveStatus: computeSubscriptionStatus(s.renewalDate, s.status, noticeDays),
        }))
        .filter(
          (s) =>
            (orgFilter === "all" || s.organizationId === orgFilter) &&
            (statusFilter === "all" || s.effectiveStatus === statusFilter)
        ),
    [store.subscriptions, orgFilter, statusFilter, noticeDays]
  );

  const filteredTickets = useMemo(
    () =>
      store.tickets.filter(
        (t) =>
          matchesOrgFilter(t.organizationId, orgFilter) &&
          (statusFilter === "all" || t.status === statusFilter) &&
          inDateRange(t.createdAt, dateFrom, dateTo)
      ),
    [store.tickets, orgFilter, statusFilter, dateFrom, dateTo]
  );

  const filteredCerts = useMemo(
    () =>
      store.certificates.filter(
        (c) =>
          matchesOrgFilter(c.organizationId, orgFilter) &&
          (marketFilter === "individual" ? c.completionRoute === "individual_marketplace" : marketFilter === "organization" ? c.completionRoute === "organization_assigned" : true) &&
          (statusFilter === "all" || c.status === statusFilter) &&
          inDateRange(c.issuedAt, dateFrom, dateTo)
      ),
    [store.certificates, orgFilter, marketFilter, statusFilter, dateFrom, dateTo]
  );

  // Reconciled course stats strictly from filteredEnrollments (never illustrative catalog counts)
  const reconciledCourseRows = useMemo(
    () =>
      filteredCourses.map((c) => {
        const linked = filteredEnrollments.filter((e) => e.courseId === c.id);
        const completed = linked.filter((e) => e.status === "completed").length;
        const avgProgress =
          linked.length > 0
            ? Math.round(linked.reduce((acc, r) => acc + r.progressPct, 0) / linked.length)
            : 0;
        const completionPct = linked.length > 0 ? Math.round((completed / linked.length) * 100) : 0;
        return {
          course: c,
          recordedEnrollments: linked.length,
          completed,
          avgProgress,
          completionPct,
        };
      }),
    [filteredCourses, filteredEnrollments]
  );

  const exportCurrent = () => {
    if (tab === "dual_market") {
      exportRowsToCsv(
        "hrx-dual-market-summary.csv",
        ["Metric", "Category", "Value", "Note"],
        [
          ["Total Distinct Learners", "Users", dualMetrics.totalDistinctLearners, "Disjoint sum (no double-counting)"],
          ["Individual Learners", "Users", dualMetrics.individualLearners, "learnerType=individual"],
          ["Organization Learners", "Users", dualMetrics.organizationLearners, "learnerType=organization"],
          ["Both-Market Learners", "Users", dualMetrics.dualMarketLearners, "learnerType=both"],
          ["Marketplace-Only Courses", "Courses", dualMetrics.marketplaceOnlyCourses, "Canonical records"],
          ["Organization-Only Courses", "Courses", dualMetrics.organizationOnlyCourses, "Canonical records"],
          ["Shared Courses (Both)", "Courses", dualMetrics.sharedCourses, "Single canonical record"],
          ["Individual Enrollments", "Enrollments", dualMetrics.individualEnrollments, "source=individual_marketplace"],
          ["Organization-Assigned Enrollments", "Enrollments", dualMetrics.organizationAssignedEnrollments, "source=organization_assigned"],
          ["Marketplace Active Access", "Access", dualMetrics.marketplaceActiveAccess, "Computed"],
          ["Marketplace Expired Access", "Access", dualMetrics.marketplaceExpiredAccess, "Computed"],
          ["Marketplace Revoked Access", "Access", dualMetrics.marketplaceRevokedAccess, "Computed"],
          ["Active Memberships", "Memberships", dualMetrics.activeMemberships, "status=active"],
          ["Former Memberships", "Memberships", dualMetrics.formerMemberships, "status=left"],
          ["Total Org Course Assignments", "Assignments", dualMetrics.courseAssignments, "Separate from enrollments"],
          ["Completed Org Assignments", "Assignments", dualMetrics.completedCourseAssignments, "status=completed"],
          ["Cancelled Org Assignments", "Assignments", dualMetrics.cancelledCourseAssignments, "History preserved"],
        ]
      );
    } else if (tab === "users") {
      exportRowsToCsv(
        "hrx-users-report.csv",
        ["ID", "Name", "Role", "Organization", "Market", "Status", "Registered"],
        filteredUsers.map((u) => [
          u.userCode,
          u.fullName,
          u.roleLabel,
          u.organizationId ? u.organizationName : "Individual Marketplace",
          u.learnerType ?? "N/A",
          u.status,
          u.registrationDate,
        ])
      );
    } else if (tab === "organizations") {
      exportRowsToCsv(
        "hrx-orgs-report.csv",
        ["Code", "Name", "Status", "Plan", "Users", "Courses", "Active Memberships", "Former Memberships", "Assignments", "Avg Org Progress %"],
        filteredOrgs.map((o) => {
          const st = saSelectors.getOrganizationStats(store, o.id);
          const ov = saSelectors.getOrganizationLearningOverview(store, o.id);
          return [
            o.code,
            o.name,
            o.status,
            o.planName,
            st.totalUsers,
            st.courses,
            ov.activeMemberships,
            ov.formerMemberships,
            ov.totalAssignments,
            ov.averageProgressPct ?? "N/A",
          ];
        })
      );
    } else if (tab === "teams") {
      exportRowsToCsv(
        "hrx-teams-report.csv",
        ["Organization", "Team", "Status", "Active Members", "Assigned Courses", "Active Assignments", "Completed Assignments"],
        filteredTeams.map((ts) => [
          ts.organizationName,
          ts.team.name,
          ts.team.status,
          ts.memberCount,
          ts.assignmentsCount,
          ts.activeAssignmentsCount,
          ts.completedAssignmentsCount,
        ])
      );
    } else if (tab === "courses" || tab === "academic") {
      exportRowsToCsv(
        "hrx-courses-report.csv",
        ["Code", "Title", "Org", "Market Availability", "Visibility", "Status", "Linked Enrollments", "Completed", "Avg Progress %"],
        reconciledCourseRows.map((r) => [
          r.course.courseCode,
          r.course.title,
          r.course.organizationName,
          r.course.marketAvailability ?? "unspecified",
          r.course.visibility ?? "unspecified",
          r.course.status,
          r.recordedEnrollments,
          r.completed,
          r.avgProgress,
        ])
      );
    } else if (tab === "enrollments") {
      exportRowsToCsv(
        "hrx-enrollments-report.csv",
        ["Student", "Course", "Source", "Organization", "Access Status", "Expires", "Progress %", "Status", "Enrolled At"],
        filteredEnrollments.map((e) => [
          e.studentName,
          e.courseTitle,
          e.source,
          e.organizationId ? (orgNameById.get(e.organizationId) ?? e.organizationId) : "Individual Marketplace",
          saSelectors.getEffectiveEnrollmentAccessStatus(e),
          e.accessExpiresAt ?? "No expiry",
          e.progressPct,
          e.status,
          e.enrolledAt,
        ])
      );
    } else if (tab === "subscriptions") {
      exportRowsToCsv(
        "hrx-subscriptions-report.csv",
        ["Org", "Plan", "Effective Status", "Renewal"],
        filteredSubs.map((s) => [s.organizationName, s.planName, s.effectiveStatus, s.renewalDate])
      );
    } else if (tab === "support") {
      exportRowsToCsv(
        "hrx-support-report.csv",
        ["Ticket", "Subject", "Priority", "Status", "Assigned"],
        filteredTickets.map((t) => [t.ticketCode, t.subject, t.priority, t.status, t.assignedTo])
      );
    } else {
      exportRowsToCsv(
        "hrx-certificates-report.csv",
        ["Code", "Student", "Course", "Completion Route", "Status", "Issued"],
        filteredCerts.map((c) => [c.certificateCode, c.studentName, c.courseTitle, c.completionRoute ?? "unspecified", c.status, c.issuedAt])
      );
    }
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Analytics & Reports"
        description="Dual-market dynamic reports calculated directly from the local prototype store with market, organization, and date filters plus enriched CSV exports."
        actions={
          <>
            <SaButton variant="outline" onClick={() => window.print()}>
              <Printer className="size-3.5" /> Print Report
            </SaButton>
            {canExport && (
              <SaButton onClick={exportCurrent}>
                <Download className="size-3.5" /> Export CSV
              </SaButton>
            )}
          </>
        }
      />

      <SaLiveAnalyticsFunnelPanel />

      <SaNoticeBanner tone="info" title="Computed From Prototype Store (No Fabricated Metrics)">
        Distinct learners, memberships, enrollments, course assignments, and access entitlements are counted separately without double-counting. Live engagement events, payment transactions, and historical trend snapshots are unavailable in this local prototype dataset.
      </SaNoticeBanner>

      <div className="sa-surface space-y-3 p-4 sa-no-print">
        <div className="sa-nav-scroll flex gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => { setTab(t.key); setStatusFilter("all"); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${tab === t.key ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select aria-label="Filter report by market" className="sa-select" value={marketFilter} onChange={(e) => setMarketFilter(e.target.value as MarketFilter)}>
            <option value="all">All Markets</option>
            <option value="individual">Individual Marketplace</option>
            <option value="organization">Organization Learning</option>
          </select>
          <select aria-label="Filter report by organization" className="sa-select" value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)}>
            <option value="all">All Organizations</option>
            <option value="__independent__">Individual Marketplace (No Org)</option>
            {store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <select aria-label="Filter report by status" className="sa-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="published">Published</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="issued">Issued</option>
            <option value="revoked">Revoked</option>
            <option value="expiring">Expiring</option>
            <option value="expired">Expired</option>
          </select>
          <input type="date" aria-label="Filter from date" className="sa-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <input type="date" aria-label="Filter to date" className="sa-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>

      {/* Dynamic Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Orgs</p><p className="text-xl font-bold text-slate-900">{filteredOrgs.length}</p></div>
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Users</p><p className="text-xl font-bold text-slate-900">{filteredUsers.length}</p></div>
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Enrollments</p><p className="text-xl font-bold text-slate-900">{filteredEnrollments.length}</p></div>
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Assignments</p><p className="text-xl font-bold text-slate-900">{filteredAssignments.length}</p></div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {tab === "dual_market" && (
          <>
            <div className="sa-surface p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">Distinct Learners by Market ({dualMetrics.totalDistinctLearners})</h2>
                <SaBadge tone="info">No double-counting</SaBadge>
              </div>
              <SaDonutChart ariaLabel="Distinct learners by market" data={[
                { label: "Individual Only", value: dualMetrics.individualLearners, color: "#059669" },
                { label: "Organization Only", value: dualMetrics.organizationLearners, color: "#4F46E5" },
                { label: "Both Markets", value: dualMetrics.dualMarketLearners, color: "#7C3AED" },
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Canonical Courses by Market Availability</h2>
              <SaDonutChart ariaLabel="Canonical courses by market" data={[
                { label: "Marketplace Only", value: dualMetrics.marketplaceOnlyCourses, color: "#059669" },
                { label: "Organization Only", value: dualMetrics.organizationOnlyCourses, color: "#0284C7" },
                { label: "Both (Shared)", value: dualMetrics.sharedCourses, color: "#7C3AED" },
                ...(dualMetrics.unspecifiedMarketCourses > 0
                  ? [{ label: "Unspecified", value: dualMetrics.unspecifiedMarketCourses, color: "#94A3B8" }]
                  : []),
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Individual Marketplace Access Entitlements</h2>
              <SaBarChart ariaLabel="Marketplace access status" data={[
                { label: "Active", value: dualMetrics.marketplaceActiveAccess, color: "#059669" },
                { label: "Expiring", value: dualMetrics.marketplaceExpiringAccess, color: "#D97706" },
                { label: "Expired", value: dualMetrics.marketplaceExpiredAccess, color: "#64748B" },
                { label: "Revoked", value: dualMetrics.marketplaceRevokedAccess, color: "#DC2626" },
              ]} />
              <p className="mt-2 text-[11px] text-slate-500">
                Avg progress (individual): <strong>{dualMetrics.individualAvgProgressPct !== null ? `${dualMetrics.individualAvgProgressPct}%` : "N/A"}</strong> · Completed: <strong>{dualMetrics.individualCompletedEnrollments}</strong>
              </p>
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Organization Course Assignments ({dualMetrics.courseAssignments})</h2>
              <SaBarChart ariaLabel="Org assignments by status" data={[
                { label: "Assigned", value: dualMetrics.assignedCourseAssignments, color: "#D97706" },
                { label: "In Prog", value: dualMetrics.inProgressCourseAssignments, color: "#4F46E5" },
                { label: "Completed", value: dualMetrics.completedCourseAssignments, color: "#059669" },
                { label: "Cancelled", value: dualMetrics.cancelledCourseAssignments, color: "#64748B" },
              ]} />
              <p className="mt-2 text-[11px] text-slate-500">
                Memberships: <strong>{dualMetrics.activeMemberships}</strong> active / <strong>{dualMetrics.formerMemberships}</strong> former · Org avg progress: <strong>{dualMetrics.organizationAvgProgressPct !== null ? `${dualMetrics.organizationAvgProgressPct}%` : "N/A"}</strong>
              </p>
            </div>
          </>
        )}
        {tab === "users" && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Users by Role ({filteredUsers.length})</h2>
              <SaDonutChart ariaLabel="Users by role" data={[
                { label: "Students", value: filteredUsers.filter((u) => u.role === "student").length, color: "#0284C7" },
                { label: "Instructors", value: filteredUsers.filter((u) => u.role === "instructor").length, color: "#7C3AED" },
                { label: "Org Admins", value: filteredUsers.filter((u) => u.role === "org_admin").length, color: "#4F46E5" },
                { label: "Super Admins", value: filteredUsers.filter((u) => u.role === "super_admin").length, color: "#059669" },
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Account Status</h2>
              <SaBarChart ariaLabel="Account status counts" data={[
                { label: "Active", value: filteredUsers.filter((u) => u.status === "active").length, color: "#059669" },
                { label: "Inactive", value: filteredUsers.filter((u) => u.status === "inactive").length, color: "#64748B" },
                { label: "Suspended", value: filteredUsers.filter((u) => u.status === "suspended").length, color: "#DC2626" },
              ]} />
            </div>
          </>
        )}
        {tab === "organizations" && (
          filteredOrgs.length === 0 ? (
            <div className="lg:col-span-2"><SaEmptyState icon={BarChart3} title="No matching organizations" description="Adjust filters or date range." /></div>
          ) : (
            <>
              <div className="sa-surface p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">Active Memberships per Organization</h2>
                <SaBarChart ariaLabel="Active memberships per org" data={filteredOrgs.map((o) => ({ label: o.logoInitials, value: saSelectors.getOrganizationLearningOverview(store, o.id).activeMemberships }))} />
              </div>
              <div className="sa-surface p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">Course Assignments per Organization</h2>
                <SaBarChart ariaLabel="Assignments per org" barColor="#7C3AED" data={filteredOrgs.map((o) => ({ label: o.logoInitials, value: saSelectors.getOrganizationLearningOverview(store, o.id).totalAssignments }))} />
              </div>
            </>
          )
        )}
        {tab === "teams" && (
          filteredTeams.length === 0 ? (
            <div className="lg:col-span-2"><SaEmptyState icon={BarChart3} title="No matching teams" description="Clear the Individual Marketplace filter or adjust date/status filters." /></div>
          ) : (
            <>
              <div className="sa-surface p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">Active Members by Team ({filteredTeams.length})</h2>
                <SaBarChart ariaLabel="Members by team" data={filteredTeams.map((ts) => ({ label: ts.team.name.slice(0, 10), value: ts.memberCount }))} />
              </div>
              <div className="sa-surface p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">Assigned Courses by Team</h2>
                <SaBarChart ariaLabel="Assignments by team" barColor="#0D9488" data={filteredTeams.map((ts) => ({ label: ts.team.name.slice(0, 10), value: ts.assignmentsCount }))} />
              </div>
            </>
          )
        )}
        {(tab === "courses" || tab === "academic") && (
          reconciledCourseRows.length === 0 ? (
            <div className="lg:col-span-2"><SaEmptyState icon={BarChart3} title="No matching courses" description="Adjust market, organization, or date filters." /></div>
          ) : (
            <>
              <div className="sa-surface p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Linked Enrollment Records by Course</h2>
                  <SaBadge tone="info">Reconciled</SaBadge>
                </div>
                <SaBarChart ariaLabel="Linked enrollments by course" barColor="#4F46E5" data={reconciledCourseRows.map((r) => ({ label: r.course.courseCode.replace("CRS-", ""), value: r.recordedEnrollments }))} />
              </div>
              <div className="sa-surface p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Avg Progress % (Linked Records)</h2>
                  <SaBadge tone="info">Reconciled</SaBadge>
                </div>
                <SaBarChart ariaLabel="Average progress by course" barColor="#0D9488" valueSuffix="%" data={reconciledCourseRows.map((r) => ({ label: r.course.courseCode.replace("CRS-", ""), value: r.avgProgress }))} />
              </div>
            </>
          )
        )}
        {tab === "enrollments" && (
          filteredEnrollments.length === 0 ? (
            <div className="lg:col-span-2"><SaEmptyState icon={BarChart3} title="No matching enrollments" description="Adjust market, organization, status, or date filters." /></div>
          ) : (
            <>
              <div className="sa-surface p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">Enrollment Progress (%)</h2>
                <SaBarChart ariaLabel="Student enrollment progress" valueSuffix="%" barColor="#059669" data={filteredEnrollments.map((e) => ({ label: e.studentName.split(" ")[0], value: e.progressPct }))} />
              </div>
              <div className="sa-surface p-5">
                <h2 className="mb-3 text-sm font-bold text-slate-900">Enrollment Sources</h2>
                <SaDonutChart ariaLabel="Enrollment sources" data={[
                  { label: "Individual Marketplace", value: filteredEnrollments.filter((e) => e.source === "individual_marketplace").length, color: "#059669" },
                  { label: "Organization Assigned", value: filteredEnrollments.filter((e) => e.source === "organization_assigned").length, color: "#4F46E5" },
                ]} />
              </div>
            </>
          )
        )}
        {tab === "subscriptions" && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Effective Subscription Status (Simulated)</h2>
              <SaDonutChart ariaLabel="Subscription status" data={[
                { label: "Active", value: filteredSubs.filter((s) => s.effectiveStatus === "active").length, color: "#059669" },
                { label: "Trial", value: filteredSubs.filter((s) => s.effectiveStatus === "trial").length, color: "#0284C7" },
                { label: "Expiring", value: filteredSubs.filter((s) => s.effectiveStatus === "expiring").length, color: "#D97706" },
                { label: "Expired", value: filteredSubs.filter((s) => s.effectiveStatus === "expired").length, color: "#DC2626" },
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Active Seats Allocated</h2>
              {filteredSubs.length === 0 ? (
                <p className="text-xs text-slate-500">No matching subscriptions.</p>
              ) : (
                <SaBarChart ariaLabel="Seats allocated" data={filteredSubs.map((s) => ({ label: s.organizationName.slice(0, 8), value: s.seatsUsed }))} />
              )}
            </div>
          </>
        )}
        {tab === "support" && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Tickets by Status</h2>
              <SaBarChart ariaLabel="Tickets by status" barColor="#D97706" data={[
                { label: "Open", value: filteredTickets.filter((t) => t.status === "open").length },
                { label: "In Prog", value: filteredTickets.filter((t) => t.status === "in_progress").length },
                { label: "Escalated", value: filteredTickets.filter((t) => t.status === "escalated").length, color: "#DC2626" },
                { label: "Resolved", value: filteredTickets.filter((t) => t.status === "resolved" || t.status === "closed").length, color: "#059669" },
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Tickets by Priority</h2>
              <SaDonutChart ariaLabel="Tickets by priority" data={[
                { label: "Critical", value: filteredTickets.filter((t) => t.priority === "critical").length, color: "#DC2626" },
                { label: "High", value: filteredTickets.filter((t) => t.priority === "high").length, color: "#D97706" },
                { label: "Medium", value: filteredTickets.filter((t) => t.priority === "medium").length, color: "#4F46E5" },
                { label: "Low", value: filteredTickets.filter((t) => t.priority === "low").length, color: "#059669" },
              ]} />
            </div>
          </>
        )}
        {tab === "certificates" && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Certificates Issued vs Revoked</h2>
              <SaDonutChart ariaLabel="Certificate statuses" data={[
                { label: "Issued", value: filteredCerts.filter((c) => c.status === "issued").length, color: "#059669" },
                { label: "Revoked", value: filteredCerts.filter((c) => c.status === "revoked").length, color: "#DC2626" },
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Certificates Summary</h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Total matching records: <strong>{filteredCerts.length}</strong>. Active verified credentials: <strong>{filteredCerts.filter((c) => c.status === "issued").length}</strong>. Revoked credentials: <strong>{filteredCerts.filter((c) => c.status === "revoked").length}</strong>.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
