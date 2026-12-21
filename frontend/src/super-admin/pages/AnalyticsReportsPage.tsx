import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";

import { SaBarChart, SaDonutChart } from "@/super-admin/components/SaCharts";
import {
  SaButton,
  SaNoticeBanner,
  SaPageHeader,
} from "@/super-admin/components/SaPrimitives";
import { exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import { saSelectors, useSaStore } from "@/super-admin/store/superAdminStore";

type ReportTab =
  | "users"
  | "organizations"
  | "courses"
  | "enrollments"
  | "academic"
  | "subscriptions"
  | "support"
  | "certificates";

const TABS: readonly ReportTab[] = [
  "users",
  "organizations",
  "courses",
  "enrollments",
  "academic",
  "subscriptions",
  "support",
  "certificates",
];

export function AnalyticsReportsPage() {
  const store = useSaStore();
  const [tab, setTab] = useState<ReportTab>("users");
  const [orgFilter, setOrgFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredOrgs = useMemo(
    () =>
      store.organizations.filter(
        (o) =>
          (orgFilter === "all" || o.id === orgFilter) &&
          (statusFilter === "all" || o.status === statusFilter)
      ),
    [store.organizations, orgFilter, statusFilter]
  );

  const filteredUsers = useMemo(
    () =>
      store.users.filter(
        (u) =>
          (orgFilter === "all" || u.organizationId === orgFilter) &&
          (statusFilter === "all" || u.status === statusFilter)
      ),
    [store.users, orgFilter, statusFilter]
  );

  const filteredCourses = useMemo(
    () =>
      store.courses.filter(
        (c) =>
          (orgFilter === "all" || c.organizationId === orgFilter) &&
          (statusFilter === "all" || c.status === statusFilter)
      ),
    [store.courses, orgFilter, statusFilter]
  );

  const filteredSubs = useMemo(
    () =>
      store.subscriptions.filter(
        (s) =>
          (orgFilter === "all" || s.organizationId === orgFilter) &&
          (statusFilter === "all" || s.status === statusFilter)
      ),
    [store.subscriptions, orgFilter, statusFilter]
  );

  const filteredTickets = useMemo(
    () =>
      store.tickets.filter(
        (t) =>
          (orgFilter === "all" || t.organizationId === orgFilter) &&
          (statusFilter === "all" || t.status === statusFilter)
      ),
    [store.tickets, orgFilter, statusFilter]
  );

  const filteredCerts = useMemo(
    () =>
      store.certificates.filter(
        (c) =>
          (orgFilter === "all" || c.organizationId === orgFilter) &&
          (statusFilter === "all" || c.status === statusFilter)
      ),
    [store.certificates, orgFilter, statusFilter]
  );

  const filteredEnrollments = useMemo(
    () =>
      store.enrollments.filter(
        (e) =>
          (orgFilter === "all" || e.organizationId === orgFilter) &&
          (statusFilter === "all" || e.status === statusFilter)
      ),
    [store.enrollments, orgFilter, statusFilter]
  );

  const exportCurrent = () => {
    if (tab === "users") {
      exportRowsToCsv("hrx-users-report.csv", ["ID", "Name", "Role", "Organization", "Status"], filteredUsers.map((u) => [u.userCode, u.fullName, u.roleLabel, u.organizationName, u.status]));
    } else if (tab === "organizations") {
      exportRowsToCsv("hrx-orgs-report.csv", ["Code", "Name", "Status", "Plan", "Users", "Courses"], filteredOrgs.map((o) => {
        const st = saSelectors.getOrganizationStats(store, o.id);
        return [o.code, o.name, o.status, o.planName, st.totalUsers, st.courses];
      }));
    } else if (tab === "courses" || tab === "academic") {
      exportRowsToCsv("hrx-courses-report.csv", ["Code", "Title", "Org", "Status", "Enrollments", "Completion %"], filteredCourses.map((c) => [c.courseCode, c.title, c.organizationName, c.status, c.enrollmentCount, c.completionRate]));
    } else if (tab === "enrollments") {
      exportRowsToCsv("hrx-enrollments-report.csv", ["Student", "Course", "Progress %", "Status"], filteredEnrollments.map((e) => [e.studentName, e.courseTitle, e.progressPct, e.status]));
    } else if (tab === "subscriptions") {
      exportRowsToCsv("hrx-subscriptions-report.csv", ["Org", "Plan", "Status", "Renewal"], filteredSubs.map((s) => [s.organizationName, s.planName, s.status, s.renewalDate]));
    } else if (tab === "support") {
      exportRowsToCsv("hrx-support-report.csv", ["Ticket", "Subject", "Priority", "Status", "Assigned"], filteredTickets.map((t) => [t.ticketCode, t.subject, t.priority, t.status, t.assignedTo]));
    } else {
      exportRowsToCsv("hrx-certificates-report.csv", ["Code", "Student", "Course", "Status", "Issued"], filteredCerts.map((c) => [c.certificateCode, c.studentName, c.courseTitle, c.status, c.issuedAt]));
    }
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Analytics & Reports"
        description="Dynamic cross-module reports calculated directly from the current prototype dataset with filtering, CSV export, and print support."
        actions={
          <>
            <SaButton variant="outline" onClick={() => window.print()}>
              <Printer className="size-3.5" /> Print Report
            </SaButton>
            <SaButton onClick={exportCurrent}>
              <Download className="size-3.5" /> Export CSV
            </SaButton>
          </>
        }
      />

      <SaNoticeBanner tone="info" title="Computed From Prototype Store">
        Every chart and summary count below updates immediately when you change filters or mutate records in Organizations, Users, Courses, Subscriptions, Support, or Certificates.
      </SaNoticeBanner>

      <div className="sa-surface flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between sa-no-print">
        <div className="sa-nav-scroll flex gap-1.5 overflow-x-auto">
          {TABS.map((t) => (
            <button key={t} type="button" onClick={() => { setTab(t); setStatusFilter("all"); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${tab === t ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter report by organization" className="sa-select w-48" value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)}>
            <option value="all">All Organizations</option>
            {store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <select aria-label="Filter report by status" className="sa-select w-36" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="published">Published</option>
            <option value="completed">Completed</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="issued">Issued</option>
            <option value="revoked">Revoked</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {/* Dynamic Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Orgs</p><p className="text-xl font-bold text-slate-900">{filteredOrgs.length}</p></div>
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Users</p><p className="text-xl font-bold text-slate-900">{filteredUsers.length}</p></div>
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Courses</p><p className="text-xl font-bold text-slate-900">{filteredCourses.length}</p></div>
        <div className="sa-surface p-4"><p className="text-[11px] font-semibold uppercase text-slate-400">Filtered Tickets</p><p className="text-xl font-bold text-slate-900">{filteredTickets.length}</p></div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Users per Organization</h2>
              <SaBarChart ariaLabel="Users per org" data={filteredOrgs.map((o) => ({ label: o.logoInitials, value: saSelectors.getOrganizationStats(store, o.id).totalUsers }))} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Courses per Organization</h2>
              <SaBarChart ariaLabel="Courses per org" barColor="#7C3AED" data={filteredOrgs.map((o) => ({ label: o.logoInitials, value: saSelectors.getOrganizationStats(store, o.id).courses }))} />
            </div>
          </>
        )}
        {(tab === "courses" || tab === "academic") && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Enrollment Count by Course</h2>
              <SaBarChart ariaLabel="Enrollments by course" barColor="#4F46E5" data={filteredCourses.map((c) => ({ label: c.courseCode.replace("CRS-", ""), value: c.enrollmentCount }))} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Completion Rate (%)</h2>
              <SaBarChart ariaLabel="Completion rate by course" barColor="#0D9488" valueSuffix="%" data={filteredCourses.map((c) => ({ label: c.courseCode.replace("CRS-", ""), value: c.completionRate }))} />
            </div>
          </>
        )}
        {tab === "enrollments" && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Enrollment Progress (%)</h2>
              <SaBarChart ariaLabel="Student enrollment progress" valueSuffix="%" barColor="#059669" data={filteredEnrollments.map((e) => ({ label: e.studentName.split(" ")[0], value: e.progressPct }))} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Enrollment Statuses</h2>
              <SaDonutChart ariaLabel="Enrollment statuses" data={[
                { label: "Completed", value: filteredEnrollments.filter((e) => e.status === "completed").length, color: "#059669" },
                { label: "Active", value: filteredEnrollments.filter((e) => e.status === "active").length, color: "#4F46E5" },
                { label: "Dropped", value: filteredEnrollments.filter((e) => e.status === "dropped").length, color: "#DC2626" },
              ]} />
            </div>
          </>
        )}
        {tab === "subscriptions" && (
          <>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Subscription Status (Simulated)</h2>
              <SaDonutChart ariaLabel="Subscription status" data={[
                { label: "Active", value: filteredSubs.filter((s) => s.status === "active").length, color: "#059669" },
                { label: "Trial", value: filteredSubs.filter((s) => s.status === "trial").length, color: "#0284C7" },
                { label: "Expiring", value: filteredSubs.filter((s) => s.status === "expiring").length, color: "#D97706" },
                { label: "Expired", value: filteredSubs.filter((s) => s.status === "expired").length, color: "#DC2626" },
              ]} />
            </div>
            <div className="sa-surface p-5">
              <h2 className="mb-3 text-sm font-bold text-slate-900">Active Seats Allocated</h2>
              <SaBarChart ariaLabel="Seats allocated" data={filteredSubs.map((s) => ({ label: s.organizationName.slice(0, 8), value: s.seatsUsed }))} />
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
