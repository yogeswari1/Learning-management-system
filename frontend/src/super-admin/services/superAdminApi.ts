import { authenticatedFetch } from "@/lib/api";
import type {
  SaAuditLogEntry,
  SaCertificateRecord,
  SaCourseRecord,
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
    currency: String(row.currency ?? "USD"),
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
    const res = await authenticatedFetch(`/api/v1/categories/?${sp.toString()}`, { method: "GET" });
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
    const res = await authenticatedFetch("/api/v1/categories/", {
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
    const res = await authenticatedFetch(`/api/v1/categories/${encodeURIComponent(id)}/`, {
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
    const res = await authenticatedFetch(`/api/v1/categories/${encodeURIComponent(id)}/`, {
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
    const res = await authenticatedFetch(`/api/v1/certificates/?${sp.toString()}`, { method: "GET" });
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
      `/api/v1/certificates/${encodeURIComponent(id)}/revoke/`,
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
