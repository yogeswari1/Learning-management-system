import { authenticatedFetch } from "@/lib/api";
import type {
  SaAuditLogEntry,
  SaCertificateRecord,
  SaCourseRecord,
  SaOrganization,
  SaOrganizationStatus,
} from "@/super-admin/types";

export interface LiveDashboardSummary {
  totalCourses?: number;
  totalLearners?: number;
  totalEnrollments?: number;
  activeLearners?: number;
  completionRate?: number;
  totalRevenue?: number;
  currency?: string;
  isLive: boolean;
}

/**
 * Strictly read-only enrichment adapters for existing verified Django endpoints.
 * Falls back gracefully to null / empty so the Super Admin Console works cleanly
 * whether or not the backend server is reachable.
 */
export async function tryFetchLiveDashboardOverview(): Promise<LiveDashboardSummary> {
  try {
    const res = await authenticatedFetch("/api/v1/dashboard/overview/", { method: "GET" });
    if (!res.ok) return { isLive: false };
    const data = (await res.json()) as Record<string, unknown>;
    return {
      totalCourses: typeof data.total_courses === "number" ? data.total_courses : undefined,
      totalLearners: typeof data.total_learners === "number" ? data.total_learners : undefined,
      totalEnrollments: typeof data.total_enrollments === "number" ? data.total_enrollments : undefined,
      activeLearners: typeof data.active_learners === "number" ? data.active_learners : undefined,
      completionRate: typeof data.completion_rate === "number" ? data.completion_rate : undefined,
      totalRevenue: typeof data.total_revenue === "number" ? data.total_revenue : undefined,
      currency: typeof data.currency === "string" ? data.currency : "USD",
      isLive: true,
    };
  } catch {
    return { isLive: false };
  }
}

export async function tryFetchLiveAuditLogs(): Promise<SaAuditLogEntry[]> {
  try {
    const res = await authenticatedFetch("/api/v1/audit/", { method: "GET" });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return (data.results ?? []).map((row) => ({
      id: `live-aud-${String(row.id ?? Math.random())}`,
      auditCode: `API-${String(row.id ?? "").slice(0, 6).toUpperCase() || "LOG"}`,
      action: String(row.action ?? "event"),
      module: String(row.portal ?? "super_admin"),
      performedBy: String(row.actor_email ?? "System"),
      entityType: String(row.resource_type ?? "Resource"),
      entityId: String(row.resource_id ?? ""),
      affectedEntity: `${String(row.resource_type ?? "Resource")} ${String(row.resource_id ?? "").slice(0, 8)}`.trim(),
      organizationName: "HRX Backend",
      timestamp: String(row.created_at ?? "").replace("T", " ").slice(0, 16),
      status: "success",
      details: String(row.summary ?? ""),
      source: "live_api",
    }));
  } catch {
    return [];
  }
}

export async function tryFetchLiveCourses(): Promise<SaCourseRecord[]> {
  try {
    const res = await authenticatedFetch("/api/v1/courses/?page=1&page_size=50", { method: "GET" });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return (data.results ?? []).map((row) => {
      const rawStatus = String(row.status ?? "draft").toLowerCase();
      const status =
        rawStatus === "published" ||
        rawStatus === "draft" ||
        rawStatus === "under_review" ||
        rawStatus === "rejected" ||
        rawStatus === "archived"
          ? rawStatus
          : rawStatus === "submitted"
            ? "pending_approval"
            : "draft";
      const explicitOrgId =
        typeof row.organization_id === "string" && row.organization_id.trim()
          ? row.organization_id.trim()
          : undefined;
      const explicitOrgName =
        typeof row.organization_name === "string" && row.organization_name.trim()
          ? row.organization_name.trim()
          : typeof row.organization === "string" && row.organization.trim()
            ? row.organization.trim()
            : undefined;
      return {
        id: `live-crs-${String(row.id ?? Math.random())}`,
        courseCode: `API-${String(row.id ?? "").slice(0, 6).toUpperCase()}`,
        title: String(row.title ?? "Untitled Course"),
        organizationId: explicitOrgId,
        organizationName: explicitOrgName ?? "Not specified",
        instructorName: String(row.instructor_name ?? row.instructor_email ?? "Instructor"),
        instructorEmail: String(row.instructor_email ?? ""),
        description: String(row.description ?? ""),
        category: String(row.category ?? "General"),
        level: String(row.level ?? "Intermediate"),
        status,
        publicationStatus:
          status === "published"
            ? "published"
            : status === "pending_approval" || status === "under_review"
              ? "pending"
              : "unpublished",
        enrollmentCount: Number(row.enrollment_count ?? 0),
        completionRate: Number(row.completion_rate ?? 0),
        price: Number(row.price ?? 0),
        currency: String(row.currency ?? "USD"),
        createdAt: String(row.created_at ?? "").slice(0, 10),
        updatedAt: String(row.updated_at ?? "").slice(0, 10),
        reviewHistory: [],
        source: "live_api",
      };
    });
  } catch {
    return [];
  }
}

export async function tryFetchLiveCertificates(): Promise<SaCertificateRecord[]> {
  try {
    const res = await authenticatedFetch("/api/v1/certificates/?page=1&page_size=50", { method: "GET" });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return (data.results ?? []).map((row) => {
      const explicitOrgId =
        typeof row.organization_id === "string" && row.organization_id.trim()
          ? row.organization_id.trim()
          : undefined;
      const explicitOrgName =
        typeof row.organization_name === "string" && row.organization_name.trim()
          ? row.organization_name.trim()
          : typeof row.organization === "string" && row.organization.trim()
            ? row.organization.trim()
            : undefined;
      return {
        id: `live-cert-${String(row.id ?? Math.random())}`,
        certificateCode: String(row.certificate_code ?? "CERT"),
        studentName: String(row.learner_name ?? "Learner"),
        studentEmail: String(row.learner_email ?? ""),
        organizationId: explicitOrgId,
        organizationName: explicitOrgName ?? "Not specified",
        courseTitle: String(row.course_title ?? "Course"),
        instructorName: "Assigned Instructor",
        issuedAt: String(row.issued_at ?? "").slice(0, 10),
        status: String(row.status) === "revoked" ? "revoked" : "issued",
        verificationHash: String(row.certificate_code ?? "verified"),
        history: [],
        source: "live_api",
      };
    });
  } catch {
    return [];
  }
}

export async function tryFetchLiveOrganizationsAndRequests(): Promise<SaOrganization[]> {
  try {
    const [reqRes, orgRes] = await Promise.all([
      authenticatedFetch("/api/v1/organizations/admin/demo-requests/", { method: "GET" }),
      authenticatedFetch("/api/v1/organizations/provision/", { method: "GET" }),
    ]);

    const items: SaOrganization[] = [];
    const approvedOrgIds = new Set<string>();

    if (reqRes.ok) {
      const rawReqs = (await reqRes.json()) as
        | Array<Record<string, unknown>>
        | { results?: Array<Record<string, unknown>> };
      const reqList = Array.isArray(rawReqs) ? rawReqs : (rawReqs.results ?? []);

      for (const row of reqList) {
        const approvalStatus = String(row.approval_status ?? "pending").toLowerCase();
        const orgId = row.organization ? String(row.organization) : "";
        if (approvalStatus === "approved" && orgId) {
          approvedOrgIds.add(orgId);
          continue;
        }

        const companyName = String(row.company_name ?? "Organization").trim();
        const initials = companyName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? "")
          .join("") || "OR";
        const mappedStatus: SaOrganizationStatus =
          approvalStatus === "rejected" ? "rejected" : "pending";
        const reqId = String(row.id ?? "");

        items.push({
          id: `live-onb-${reqId}`,
          code: `REQ-${reqId.slice(0, 6).toUpperCase()}`,
          name: companyName,
          logoInitials: initials,
          logoColor: "#6D28D9",
          description: String(row.learning_requirements || row.message || "Business onboarding request"),
          contactPerson: String(row.full_name ?? "Contact Person"),
          contactEmail: String(row.work_email ?? ""),
          contactPhone: String(row.phone ?? ""),
          address: String(row.industry ?? ""),
          registrationDate: String(row.created_at ?? "").slice(0, 10),
          status: mappedStatus,
          assignedAdmins: row.work_email ? [String(row.work_email)] : [],
          planId: "plan-enterprise",
          planName: "HRX Business Onboarding",
          subscriptionStatus: "trial",
          renewalDate: "",
          source: "live_api",
        });
      }
    }

    if (orgRes.ok) {
      const rawOrgs = (await orgRes.json()) as
        | Array<Record<string, unknown>>
        | { results?: Array<Record<string, unknown>> };
      const orgList = Array.isArray(rawOrgs) ? rawOrgs : (rawOrgs.results ?? []);

      for (const row of orgList) {
        const id = String(row.id ?? "");
        const name = String(row.name ?? "Organization").trim();
        const initials = name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? "")
          .join("") || "OR";
        const rawStatus = String(row.status ?? "active").toLowerCase();
        const mappedStatus: SaOrganizationStatus =
          rawStatus === "suspended" ? "inactive" : "active";

        items.push({
          id: `live-org-${id}`,
          code: `ORG-${id.slice(0, 6).toUpperCase()}`,
          name,
          logoInitials: initials,
          logoColor: "#4F46E5",
          description: String(row.description ?? ""),
          contactPerson: String(row.contact_email ?? "Org Admin"),
          contactEmail: String(row.contact_email ?? ""),
          contactPhone: "",
          address: String(row.industry ?? ""),
          registrationDate: String(row.created_at ?? "").slice(0, 10),
          status: mappedStatus,
          assignedAdmins: row.contact_email ? [String(row.contact_email)] : [],
          planId: "plan-enterprise",
          planName: String(row.plan_name ?? "HRX Business Enterprise"),
          subscriptionStatus: "active",
          renewalDate: "",
          source: "live_api",
        });
      }
    }

    return items;
  } catch {
    return [];
  }
}

export async function approveLiveOnboardingRequest(
  requestId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const cleanId = requestId.replace(/^live-onb-/, "");
    const res = await authenticatedFetch(
      `/api/v1/organizations/admin/onboarding-requests/${encodeURIComponent(cleanId)}/approve/`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { detail?: string };
      return { ok: false, error: data.detail ?? `Approval failed (${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error while approving request." };
  }
}

export async function rejectLiveOnboardingRequest(
  requestId: string,
  reason = ""
): Promise<{ ok: boolean; error?: string }> {
  try {
    const cleanId = requestId.replace(/^live-onb-/, "");
    const res = await authenticatedFetch(
      `/api/v1/organizations/admin/onboarding-requests/${encodeURIComponent(cleanId)}/reject/`,
      { method: "POST", body: JSON.stringify({ reason }) }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { detail?: string };
      return { ok: false, error: data.detail ?? `Rejection failed (${res.status}).` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error while rejecting request." };
  }
}

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
