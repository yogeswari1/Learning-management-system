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
      currency: typeof data.currency === "string" ? data.currency : "INR",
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

export interface SaApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

export type SaCourseReviewAction = "start_review" | "approve" | "publish" | "reject";

export interface SaLiveCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: "active" | "inactive";
  courseCount: number;
  createdAt: string;
  updatedAt: string;
}

function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as Record<string, unknown>;
    if (typeof body.detail === "string" && body.detail.trim()) return body.detail;
    const firstKey = Object.keys(body)[0];
    if (firstKey) {
      const val = body[firstKey];
      if (Array.isArray(val) && typeof val[0] === "string") return `${firstKey}: ${val[0]}`;
      if (typeof val === "string") return `${firstKey}: ${val}`;
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return `${fallback} (HTTP ${res.status}).`;
}

function mapReviewCourseRow(row: Record<string, unknown>): SaCourseRecord {
  const rawStatus = String(row.status ?? "draft").toLowerCase();
  const status: SaCourseRecord["status"] =
    rawStatus === "published" ||
    rawStatus === "draft" ||
    rawStatus === "under_review" ||
    rawStatus === "rejected" ||
    rawStatus === "archived"
      ? rawStatus
      : rawStatus === "submitted"
        ? "pending_approval"
        : rawStatus === "approved"
          ? "under_review"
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
  const id = String(row.id ?? "");
  return {
    id,
    courseCode: `API-${id.slice(0, 6).toUpperCase() || "CRS"}`,
    title: String(row.title ?? "Untitled Course"),
    organizationId: explicitOrgId,
    organizationName: explicitOrgName ?? "Individual Marketplace",
    instructorName: String(row.instructor_name ?? row.instructor_email ?? "Instructor"),
    instructorEmail: String(row.instructor_email ?? ""),
    description: String(row.description ?? ""),
    category: String(row.category ?? "General"),
    level: String(row.level ?? "Intermediate"),
    status,
    publicationStatus:
      rawStatus === "published"
        ? "published"
        : rawStatus === "submitted" || rawStatus === "under_review" || rawStatus === "approved"
          ? "pending"
          : "unpublished",
    enrollmentCount: Number(row.enrollments_count ?? row.enrollment_count ?? 0),
    completionRate: Number(row.completion_rate ?? 0),
    price: Number(row.price ?? 0),
    currency: String(row.currency ?? "INR"),
    createdAt: String(row.created_at ?? "").slice(0, 10),
    updatedAt: String(row.updated_at ?? "").slice(0, 10),
    reviewNotes: typeof row.review_notes === "string" && row.review_notes.trim() ? row.review_notes : undefined,
    rejectionReason:
      rawStatus === "rejected" && typeof row.review_notes === "string" && row.review_notes.trim()
        ? row.review_notes
        : undefined,
    reviewHistory: [],
    source: "live_api",
  };
}

function mapCertificateRow(row: Record<string, unknown>): SaCertificateRecord {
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
  const id = String(row.id ?? "");
  return {
    id,
    certificateCode: String(row.certificate_code ?? "CERT"),
    studentName: String(row.learner_name ?? "Learner"),
    studentEmail: String(row.learner_email ?? ""),
    organizationId: explicitOrgId,
    organizationName: explicitOrgName ?? "Not specified",
    courseId: typeof row.course_id === "string" ? row.course_id : undefined,
    courseTitle: String(row.course_title ?? "Course"),
    instructorName: "Assigned Instructor",
    issuedAt: String(row.issued_at ?? "").slice(0, 10),
    status: String(row.status) === "revoked" ? "revoked" : "issued",
    verificationHash: String(row.certificate_code ?? "verified"),
    history: [],
    source: "live_api",
  };
}

function mapCategoryRow(row: Record<string, unknown>): SaLiveCategory {
  return {
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    slug: String(row.slug ?? ""),
    description: String(row.description ?? ""),
    status: String(row.status) === "inactive" ? "inactive" : "active",
    courseCount: Number(row.course_count ?? 0),
    createdAt: String(row.created_at ?? "").slice(0, 10),
    updatedAt: String(row.updated_at ?? "").slice(0, 10),
  };
}

export async function fetchCourseReviews(status?: string): Promise<SaApiResult<SaCourseRecord[]>> {
  try {
    const qs = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
    const res = await authenticatedFetch(`/api/v1/admin/course-reviews/${qs}`, { method: "GET" });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to load course reviews"),
      };
    }
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return {
      ok: true,
      data: (data.results ?? []).map(mapReviewCourseRow),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error loading course reviews.",
    };
  }
}

export async function reviewCourseAction(
  courseId: string,
  action: SaCourseReviewAction,
  reviewNotes?: string
): Promise<SaApiResult<SaCourseRecord>> {
  try {
    const res = await authenticatedFetch(
      `/api/v1/admin/course-reviews/${encodeURIComponent(courseId)}/review/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          review_notes: (reviewNotes ?? "").trim(),
        }),
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to submit course review action"),
      };
    }
    const row = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: mapReviewCourseRow(row) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error submitting course review.",
    };
  }
}

export async function fetchCategories(params?: {
  search?: string;
  status?: string;
}): Promise<SaApiResult<SaLiveCategory[]>> {
  try {
    const sp = new URLSearchParams({ page: "1", page_size: "100" });
    if (params?.search?.trim()) sp.set("search", params.search.trim());
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/categories/?${sp.toString()}`, { method: "GET" });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to load categories"),
      };
    }
    const data = (await res.json()) as
      | Array<Record<string, unknown>>
      | { results?: Array<Record<string, unknown>> };
    const rows = Array.isArray(data) ? data : (data.results ?? []);
    return { ok: true, data: rows.map(mapCategoryRow) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error loading categories.",
    };
  }
}

export async function createLiveCategory(payload: {
  name: string;
  slug?: string;
  description?: string;
  status?: "active" | "inactive";
}): Promise<SaApiResult<SaLiveCategory>> {
  try {
    const slug = payload.slug?.trim() || slugifyCategory(payload.name);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/categories/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: payload.name.trim(),
        slug,
        description: (payload.description ?? "").trim(),
        status: payload.status ?? "active",
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to create category"),
      };
    }
    const row = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: mapCategoryRow(row) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error creating category.",
    };
  }
}

export async function updateLiveCategory(
  id: string,
  payload: Partial<{ name: string; slug: string; description: string; status: "active" | "inactive" }>
): Promise<SaApiResult<SaLiveCategory>> {
  try {
    const body: Record<string, unknown> = { ...payload };
    if (typeof payload.name === "string" && payload.slug === undefined) {
      body.slug = slugifyCategory(payload.name);
    }
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/categories/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to update category"),
      };
    }
    const row = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: mapCategoryRow(row) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error updating category.",
    };
  }
}

export async function deleteLiveCategory(id: string): Promise<SaApiResult<void>> {
  try {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/categories/${encodeURIComponent(id)}/`, {
      method: "DELETE",
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to delete category"),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error deleting category.",
    };
  }
}

export async function fetchCertificates(params?: {
  search?: string;
  status?: string;
}): Promise<SaApiResult<SaCertificateRecord[]>> {
  try {
    const sp = new URLSearchParams({ page: "1", page_size: "100" });
    if (params?.search?.trim()) sp.set("search", params.search.trim());
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/certificates/?${sp.toString()}`, { method: "GET" });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to load certificates"),
      };
    }
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return { ok: true, data: (data.results ?? []).map(mapCertificateRow) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error loading certificates.",
    };
  }
}

export async function revokeLiveCertificate(
  id: string,
  reason?: string
): Promise<SaApiResult<SaCertificateRecord>> {
  try {
    const res = await authenticatedFetch(
      `${ADMIN_LMS_PREFIX}/certificates/${encodeURIComponent(id)}/revoke/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: (reason ?? "").trim() }),
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to revoke certificate"),
      };
    }
    const row = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: mapCertificateRow(row) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error revoking certificate.",
    };
  }
}

export async function tryFetchLiveCourses(): Promise<SaCourseRecord[]> {
  const res = await fetchCourseReviews();
  return res.ok ? (res.data ?? []) : [];
}

export async function tryFetchLiveCertificates(): Promise<SaCertificateRecord[]> {
  const res = await fetchCertificates();
  return res.ok ? (res.data ?? []) : [];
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

export const ADMIN_LMS_PREFIX = "/api/v1/admin/lms";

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

export interface LiveDashboardSummaryPayload {
  filters: {
    range: string;
    market: string;
    organization_id: string | null;
    since: string | null;
    generated_at: string;
  };
  platform: {
    total_users: number;
    active_users: number;
    new_registrations: number;
    total_learners: number;
    total_instructors: number;
    pending_instructor_applications: number;
    total_organizations: number;
    active_organizations: number;
    pending_organizations: number;
    total_courses: number;
    published_courses: number;
    pending_course_reviews: number;
    total_enrollments: number;
    enrollments_in_range: number;
    completed_enrollments: number;
    completion_rate: number;
  };
  individual_marketplace: {
    individual_learners: number;
    free_learners: number;
    paid_learners: number;
    course_purchases_count: number;
    active_subscriptions: number;
    expiring_subscriptions: number;
    expired_subscriptions: number;
    enrollments_in_range: number;
    gross_course_sales: string;
    gross_subscription_sales: string;
  };
  organization_learning: {
    total_organizations: number;
    active_organizations: number;
    pending_organizations: number;
    suspended_organizations: number;
    organization_learners: number;
    active_subscriptions: number;
    pending_pricing_subscriptions: number;
    pending_payment_subscriptions: number;
    expiring_subscriptions: number;
    purchased_seats: number;
    used_seats: number;
    available_seats: number;
    gross_team_sales: string;
  };
  financial: {
    currency: string;
    successful_payments_count: number;
    gross_transaction_value: string;
    pending_payments_count: number;
    pending_payments_value: string;
    failed_payments_count: number;
    rejected_payments_count: number;
    refunded_payments_count: number;
    refunded_payments_value: string;
    by_channel: {
      individual_course: string;
      individual_subscription: string;
      organization_team: string;
    };
  };
  operations: {
    pending_course_reviews: number;
    pending_organization_approvals: number;
    pending_instructor_applications: number;
    pending_course_payments: number;
    pending_subscription_payments: number;
    pending_team_payments: number;
    pending_team_pricing: number;
    expiring_subscriptions: number;
    recent_audit_events: Array<{
      id: string;
      action: string;
      portal: string;
      actor_email: string;
      resource_type: string;
      resource_id: string;
      summary: string;
      created_at: string;
    }>;
  };
}

export async function fetchLiveDashboardSummary(params?: {
  range?: string;
  market?: "all" | "individual" | "organization";
  organizationId?: string;
}): Promise<SaApiResult<LiveDashboardSummaryPayload>> {
  try {
    const sp = new URLSearchParams();
    if (params?.range) sp.set("range", params.range);
    if (params?.market) sp.set("market", params.market);
    if (params?.organizationId) sp.set("organization_id", params.organizationId);
    const qs = sp.toString();
    const res = await authenticatedFetch(
      `${ADMIN_LMS_PREFIX}/dashboard/summary/${qs ? `?${qs}` : ""}`,
      { method: "GET" }
    );
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to load dashboard summary"),
      };
    }
    const data = (await res.json()) as LiveDashboardSummaryPayload;
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error loading dashboard summary.",
    };
  }
}

export interface SaLiveEnrollment {
  id: string;
  courseId: string;
  courseTitle: string;
  learnerId: string | null;
  learnerName: string;
  learnerEmail: string;
  status: "active" | "completed" | "cancelled";
  progressPercent: number;
  amountPaid: number;
  createdAt: string;
}

export async function updateLiveCourse(
  id: string,
  payload: Partial<{
    market_availability: "marketplace_only" | "organization_only" | "both";
    visibility: "public" | "restricted" | "hidden";
    is_subscription_eligible: boolean;
    status: string;
  }>
): Promise<SaApiResult<SaCourseRecord>> {
  try {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/courses/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to update course settings"),
      };
    }
    const row = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: mapReviewCourseRow(row) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error updating course settings.",
    };
  }
}

export async function fetchAdminEnrollments(params?: {
  search?: string;
  status?: string;
  course?: string;
}): Promise<SaApiResult<SaLiveEnrollment[]>> {
  try {
    const sp = new URLSearchParams({ page: "1", page_size: "100" });
    if (params?.search?.trim()) sp.set("search", params.search.trim());
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.course && params.course !== "all") sp.set("course", params.course);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/enrollments/?${sp.toString()}`, {
      method: "GET",
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to load enrollments"),
      };
    }
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const rows = (data.results ?? []).map((r) => ({
      id: String(r.id ?? ""),
      courseId: String(r.course_id ?? r.course ?? ""),
      courseTitle: String(r.course_title ?? "Course"),
      learnerId: typeof r.learner_id === "string" ? r.learner_id : null,
      learnerName: String(r.learner_name ?? "Learner"),
      learnerEmail: String(r.learner_email ?? ""),
      status: (
        r.status === "completed" || r.status === "cancelled" ? r.status : "active"
      ) as SaLiveEnrollment["status"],
      progressPercent: Number(r.progress_percent ?? r.progress_pct ?? 0),
      amountPaid: Number(r.amount_paid ?? 0),
      createdAt: String(r.created_at ?? "").slice(0, 10),
    }));
    return { ok: true, data: rows };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error loading enrollments.",
    };
  }
}

export async function updateAdminEnrollment(
  id: string,
  payload: Partial<{ status: "active" | "completed" | "cancelled"; progress_percent: number }>
): Promise<SaApiResult<SaLiveEnrollment>> {
  try {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/enrollments/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: await parseErrorMessage(res, "Failed to update enrollment"),
      };
    }
    const r = (await res.json()) as Record<string, unknown>;
    return {
      ok: true,
      data: {
        id: String(r.id ?? id),
        courseId: String(r.course_id ?? r.course ?? ""),
        courseTitle: String(r.course_title ?? "Course"),
        learnerId: typeof r.learner_id === "string" ? r.learner_id : null,
        learnerName: String(r.learner_name ?? "Learner"),
        learnerEmail: String(r.learner_email ?? ""),
        status: (
          r.status === "completed" || r.status === "cancelled" ? r.status : "active"
        ) as SaLiveEnrollment["status"],
        progressPercent: Number(r.progress_percent ?? r.progress_pct ?? 0),
        amountPaid: Number(r.amount_paid ?? 0),
        createdAt: String(r.created_at ?? "").slice(0, 10),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error updating enrollment.",
    };
  }
}

export interface SaLiveUser {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  role: "super_admin" | "instructor" | "organization_learner" | "individual_learner";
  marketSegment: "super_admin" | "organization" | "individual";
  organizations: Array<{ id: string; name: string; role: string }>;
  enrollmentsCount: number;
  lastLogin: string | null;
  createdAt: string;
}

export interface SaLiveOrganization {
  id: string;
  name: string;
  workEmail: string;
  contactName: string;
  phone: string;
  industry: string;
  status: "pending" | "active" | "suspended";
  ownerEmail: string;
  ownerName: string;
  membersCount: number;
  activeMembersCount: number;
  purchasedSeats: number;
  availableSeats: number;
  subscriptionsCount: number;
  createdAt: string;
}

export interface SaLivePlatformRole {
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  enforcedBy: string;
  permissions: string[];
  assignedUsersCount: number;
}

export async function fetchLiveUsers(params?: {
  search?: string;
  status?: string;
  role?: string;
  market?: string;
}): Promise<SaApiResult<SaLiveUser[]>> {
  try {
    const sp = new URLSearchParams({ page: "1", page_size: "100" });
    if (params?.search?.trim()) sp.set("search", params.search.trim());
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.role && params.role !== "all") sp.set("role", params.role);
    if (params?.market && params.market !== "all") sp.set("market", params.market);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/users/?${sp.toString()}`, { method: "GET" });
    if (!res.ok) {
      return { ok: false, status: res.status, error: await parseErrorMessage(res, "Failed to load users") };
    }
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return {
      ok: true,
      data: (data.results ?? []).map((u) => ({
        id: String(u.id ?? ""),
        email: String(u.email ?? ""),
        fullName: String(u.full_name ?? ""),
        isActive: Boolean(u.is_active),
        role: (u.role as SaLiveUser["role"]) ?? "individual_learner",
        marketSegment: (u.market_segment as SaLiveUser["marketSegment"]) ?? "individual",
        organizations: Array.isArray(u.organizations) ? (u.organizations as SaLiveUser["organizations"]) : [],
        enrollmentsCount: Number(u.enrollments_count ?? 0),
        lastLogin: typeof u.last_login === "string" ? u.last_login : null,
        createdAt: String(u.created_at ?? "").slice(0, 10),
      })),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error loading users." };
  }
}

export async function updateLiveUserStatus(
  userId: string,
  isActive: boolean,
  reason: string
): Promise<SaApiResult<{ id: string; isActive: boolean; status: string }>> {
  try {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/users/${encodeURIComponent(userId)}/status/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: isActive, reason }),
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: await parseErrorMessage(res, "Failed to update user status") };
    }
    const r = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: { id: String(r.id ?? userId), isActive: Boolean(r.is_active), status: String(r.status ?? "") } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error updating user status." };
  }
}

export async function fetchLiveOrganizations(params?: {
  search?: string;
  status?: string;
}): Promise<SaApiResult<SaLiveOrganization[]>> {
  try {
    // Uses teammate's canonical Business Platform organization list endpoint.
    const res = await authenticatedFetch("/api/v1/organizations/provision/", { method: "GET" });
    if (!res.ok) {
      return { ok: false, status: res.status, error: await parseErrorMessage(res, "Failed to load organizations") };
    }
    const raw = (await res.json()) as
      | Array<Record<string, unknown>>
      | { results?: Array<Record<string, unknown>> };
    const list = Array.isArray(raw) ? raw : (raw.results ?? []);
    const search = (params?.search ?? "").trim().toLowerCase();
    const statusFilter = (params?.status ?? "all").toLowerCase();

    const mapped: SaLiveOrganization[] = list.map((o) => {
      const seatLimit = Number(o.seat_limit ?? 0);
      const memberCount = Number(o.member_count ?? 0);
      const rawStatus = String(o.status ?? "active").toLowerCase();
      const statusVal: SaLiveOrganization["status"] =
        rawStatus === "suspended" ? "suspended" : rawStatus === "pending" ? "pending" : "active";
      return {
        id: String(o.id ?? ""),
        name: String(o.name ?? ""),
        workEmail: String(o.contact_email ?? o.work_email ?? ""),
        contactName: String(o.contact_name ?? o.contact_email ?? "Org Admin"),
        phone: String(o.phone ?? ""),
        industry: String(o.industry ?? ""),
        status: statusVal,
        ownerEmail: String(o.contact_email ?? ""),
        ownerName: String(o.contact_name ?? "Org Admin"),
        membersCount: memberCount,
        activeMembersCount: memberCount,
        purchasedSeats: seatLimit,
        availableSeats: Math.max(0, seatLimit - memberCount),
        subscriptionsCount: 1,
        createdAt: String(o.created_at ?? "").slice(0, 10),
      };
    });

    const filtered = mapped.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (search && !`${o.name} ${o.workEmail} ${o.industry}`.toLowerCase().includes(search)) return false;
      return true;
    });
    return { ok: true, data: filtered };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error loading organizations." };
  }
}

export async function updateLiveOrganizationStatus(
  _orgId: string,
  nextStatus: "pending" | "active" | "suspended",
  _reason: string
): Promise<SaApiResult<{ id: string; status: string }>> {
  // Teammate's canonical organizations app handles onboarding approval/rejection
  // via /admin/onboarding-requests/<id>/{approve,reject}/; lifecycle status PATCH
  // is not yet exposed on /organizations/provision/.
  return {
    ok: false,
    status: 501,
    error: `Direct lifecycle transition to '${nextStatus}' is managed in the organization onboarding workflow.`,
  };
}

export async function fetchLivePlatformRoles(): Promise<
  SaApiResult<{ enforcementMode: string; note: string; roles: SaLivePlatformRole[] }>
> {
  try {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/rbac/roles/`, { method: "GET" });
    if (!res.ok) {
      return { ok: false, status: res.status, error: await parseErrorMessage(res, "Failed to load platform roles") };
    }
    const data = (await res.json()) as {
      enforcement_mode?: string;
      note?: string;
      results?: Array<Record<string, unknown>>;
    };
    return {
      ok: true,
      data: {
        enforcementMode: String(data.enforcement_mode ?? "backend_is_super_admin"),
        note: String(data.note ?? ""),
        roles: (data.results ?? []).map((r) => ({
          key: String(r.key ?? ""),
          name: String(r.name ?? ""),
          description: String(r.description ?? ""),
          isSystem: Boolean(r.is_system),
          enforcedBy: String(r.enforced_by ?? ""),
          permissions: Array.isArray(r.permissions) ? r.permissions.map(String) : [],
          assignedUsersCount: Number(r.assigned_users_count ?? 0),
        })),
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error loading platform roles." };
  }
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  const raw = String(value ?? "");
  // Prevent spreadsheet formula injection (CSV/Excel/Sheets)
  const neutralized = CSV_FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(neutralized)
    ? `"${neutralized.replace(/"/g, '""')}"`
    : neutralized;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const csv = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(",")),
  ].join("\n");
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
