import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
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
  tryFetchLiveDashboardOverview,
  type LiveDashboardSummary,
} from "@/super-admin/services/superAdminApi";
import {
  consumeStorageRecoveryNotice,
  saSelectors,
  useSaStore,
} from "@/super-admin/store/superAdminStore";

export function SuperAdminDashboardPage() {
  const store = useSaStore();
  const navigate = useNavigate();
  const [live, setLive] = useState<LiveDashboardSummary>({ isLive: false });
  const [checking, setChecking] = useState(false);
  const [recoveryMsg] = useState<string | null>(() => consumeStorageRecoveryNotice());

  const checkLive = async () => {
    setChecking(true);
    const data = await tryFetchLiveDashboardOverview();
    setLive(data);
    setChecking(false);
  };

  useEffect(() => {
    let active = true;
    void tryFetchLiveDashboardOverview().then((data) => {
      if (active) setLive(data);
    });
    return () => {
      active = false;
    };
  }, []);

  // ALL statistics derived dynamically from current prototype store!
  const metrics = saSelectors.getDashboardMetrics(store);
  const activeRole = saSelectors.getActiveRole(store);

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

  const alerts = [
    {
      label: "Pending Organization Approvals",
      count: metrics.pendingOrganizations,
      to: "/super-admin/organizations",
      tone: "warning" as const,
      icon: Building2,
    },
    {
      label: "Inactive Organizations",
      count: metrics.inactiveOrganizations,
      to: "/super-admin/organizations",
      tone: "neutral" as const,
      icon: Clock,
    },
    {
      label: "Expiring / Expired Subscriptions",
      count: metrics.expiringSubscriptions + metrics.expiredSubscriptions,
      to: "/super-admin/subscriptions",
      tone: "danger" as const,
      icon: CreditCard,
    },
    {
      label: "Open / In-Progress Support Tickets",
      count: metrics.openTickets,
      to: "/super-admin/support",
      tone: "warning" as const,
      icon: LifeBuoy,
    },
    {
      label: "Security Events Pending Review",
      count: metrics.pendingSecurityReviews,
      to: "/super-admin/security",
      tone: "danger" as const,
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="space-y-6">
      <SaPageHeader
        title="Super Admin Dashboard"
        description="Dynamic platform overview derived live from connected prototype modules and optional Django read-only APIs."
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
          ? `Connected to live Django API (/api/v1/dashboard/overview/): ${live.totalLearners ?? 0} live learners and ${live.totalCourses ?? 0} live courses detected. All interactive Super Admin counters below dynamically update from your prototype dataset.`
          : "Every KPI card and chart below is computed dynamically from the centralized localStorage prototype store. Create an organization, user, course approval, subscription, ticket, or certificate to see counts update immediately."}
      </SaNoticeBanner>

      {/* 10 Dynamic Clickable KPI Cards */}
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
          sublabel={`${metrics.pendingOrganizations} orgs + course reviews`}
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

      {/* Dynamic Charts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Registration Cohorts (From User Directory)</h2>
              <p className="text-xs text-slate-500">Grouped by registration month (YYYY-MM)</p>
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
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Course Enrollment Counts</h2>
              <p className="text-xs text-slate-500">Derived from prototype course catalog</p>
            </div>
            <SaBadge tone="warning">Demo</SaBadge>
          </div>
          <SaBarChart
            ariaLabel="Course enrollment statistics"
            barColor="#7C3AED"
            data={store.courses.map((c) => ({
              label: c.courseCode.replace("CRS-", ""),
              value: c.enrollmentCount,
            }))}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sa-surface p-5">
            <h2 className="text-sm font-bold text-slate-900">Subscription Tiers</h2>
            <p className="mb-3 text-xs text-slate-500">Simulated org plans</p>
            <SaDonutChart ariaLabel="Subscription distribution" data={planDistribution} />
          </div>
          <div className="sa-surface p-5">
            <h2 className="text-sm font-bold text-slate-900">Account Status</h2>
            <p className="mb-3 text-xs text-slate-500">Directory breakdown</p>
            <SaDonutChart
              ariaLabel="User status breakdown"
              data={[
                { label: "Active", value: metrics.activeUsers, color: "#059669" },
                { label: "Inactive", value: metrics.inactiveUsers, color: "#94A3B8" },
                { label: "Suspended", value: metrics.suspendedUsers, color: "#DC2626" },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Alerts & Audit Feed */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Alerts & Action Items</h2>
            <Link to="/super-admin/announcements" className="text-xs font-semibold text-indigo-600 hover:underline">
              Broadcasts →
            </Link>
          </div>
          <div className="space-y-2.5">
            {alerts.map((alert) => {
              const Icon = alert.icon;
              return (
                <Link
                  key={alert.label}
                  to={alert.to}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                    <Icon className="size-4 text-slate-500" />
                    {alert.label}
                  </span>
                  <SaBadge tone={alert.count > 0 ? alert.tone : "success"}>{alert.count}</SaBadge>
                </Link>
              );
            })}
          </div>
        </div>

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
      </section>

      {/* Recently Updated Orgs & Courses */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Organizations Overview</h2>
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

        <div className="sa-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Courses</h2>
            <Link to="/super-admin/courses" className="text-xs font-semibold text-indigo-600 hover:underline">
              Review →
            </Link>
          </div>
          <div className="space-y-2">
            {store.courses.slice(0, 4).map((crs) => (
              <div key={crs.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{crs.title}</p>
                  <p className="truncate text-[11px] text-slate-500">{crs.organizationName} · {crs.instructorName}</p>
                </div>
                <SaStatusBadge status={crs.status} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
