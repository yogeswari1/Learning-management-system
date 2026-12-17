import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export const ENROLLMENTS_ENDPOINT = "/api/v1/enrollments/";

export type EnrollmentStatus = "active" | "completed" | "cancelled";

export interface EnrollmentLearnerSummary {
  id: string;
  full_name: string;
  email: string;
  status: string | null;
}

export interface EnrollmentCourseSummary {
  id: string;
  title: string;
  category: string | null;
  status: string | null;
}

export interface EnrollmentRecord {
  id: string;
  learner_id: string;
  learner_name: string;
  learner_email: string;
  learner_status: string | null;
  course_id: string;
  course_title: string;
  course_category: string | null;
  course_status: string | null;
  enrolled_at: string;
  progress_percent: number;
  status: EnrollmentStatus;
  completed_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  updated_at: string;
}

export interface PaginatedEnrollmentsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: EnrollmentRecord[];
}

export interface EnrollmentListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  courseId?: string;
  status?: "all" | EnrollmentStatus;
}

export interface CreateEnrollmentPayload {
  learner_id: string;
  course_id: string;
  status?: EnrollmentStatus;
}

export interface CancelEnrollmentPayload {
  cancellation_reason?: string;
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return fallback;
}

function asNullableString(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function normalizeStatus(value: unknown): EnrollmentStatus {
  const normalized = asString(value, "active").trim().toLowerCase();
  if (normalized === "completed") {
    return "completed";
  }
  if (normalized === "cancelled" || normalized === "canceled") {
    return "cancelled";
  }
  return "active";
}

function normalizeProgress(value: unknown): number {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseFloat(value)
        : 0;
  if (!Number.isFinite(num)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function normalizeEnrollment(raw: Record<string, unknown>): EnrollmentRecord {
  const learnerObj = asRecord(raw.learner);
  const courseObj = asRecord(raw.course);

  const learnerId = asString(raw.learner_id ?? learnerObj?.id);
  const firstName = asString(learnerObj?.first_name).trim();
  const lastName = asString(learnerObj?.last_name).trim();
  const combinedLearnerName = [firstName, lastName].filter(Boolean).join(" ").trim();
  const learnerName = asString(
    raw.learner_name ?? learnerObj?.full_name ?? (combinedLearnerName || learnerObj?.name),
    ""
  );
  const learnerEmail = asString(raw.learner_email ?? learnerObj?.email, "");
  const learnerStatus = asNullableString(raw.learner_status ?? learnerObj?.status);

  const courseId = asString(raw.course_id ?? courseObj?.id);
  const courseTitle = asString(
    raw.course_title ?? courseObj?.title ?? courseObj?.name,
    ""
  );
  const courseCategory = asNullableString(
    raw.course_category ?? courseObj?.category_name ?? courseObj?.category
  );
  const courseStatus = asNullableString(raw.course_status ?? courseObj?.status);

  return {
    id: asString(raw.id),
    learner_id: learnerId,
    learner_name: learnerName,
    learner_email: learnerEmail,
    learner_status: learnerStatus,
    course_id: courseId,
    course_title: courseTitle,
    course_category: courseCategory,
    course_status: courseStatus,
    enrolled_at: asString(raw.enrolled_at ?? raw.created_at),
    progress_percent: normalizeProgress(
      raw.progress_percent ?? raw.progress_percentage ?? raw.progress
    ),
    status: normalizeStatus(raw.status),
    completed_at: asNullableString(raw.completed_at),
    cancelled_at: asNullableString(raw.cancelled_at),
    cancellation_reason: asNullableString(raw.cancellation_reason),
    updated_at: asString(raw.updated_at ?? raw.enrolled_at ?? raw.created_at),
  };
}

function buildQueryString(query: EnrollmentListQuery): string {
  const params = new URLSearchParams();
  if (query.page && query.page > 1) {
    params.set("page", String(query.page));
  }
  if (query.pageSize) {
    params.set("page_size", String(query.pageSize));
  }
  if (query.search && query.search.trim()) {
    params.set("search", query.search.trim());
  }
  if (query.courseId && query.courseId !== "all") {
    params.set("course_id", query.courseId);
  }
  if (query.status && query.status !== "all") {
    params.set("status", query.status);
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

async function ensureOk(response: Response, fallbackMessage: string): Promise<Response> {
  if (!response.ok) {
    const message = await parseErrorMessage(response, fallbackMessage);
    throw new ApiError(response.status, message);
  }
  return response;
}

export async function fetchEnrollments(
  query: EnrollmentListQuery = {},
  externalSignal?: AbortSignal
): Promise<PaginatedEnrollmentsResponse> {
  const response = await authenticatedFetch(
    `${ENROLLMENTS_ENDPOINT}${buildQueryString(query)}`,
    {
      method: "GET",
      signal: externalSignal,
    }
  );
  await ensureOk(response, "Failed to load enrollments.");

  const payload = (await response.json()) as
    | {
        count?: number;
        next?: string | null;
        previous?: string | null;
        results?: Record<string, unknown>[];
      }
    | Record<string, unknown>[];

  if (Array.isArray(payload)) {
    const normalized = payload.map(normalizeEnrollment);
    return {
      count: normalized.length,
      next: null,
      previous: null,
      results: normalized,
    };
  }

  const rawResults = Array.isArray(payload.results) ? payload.results : [];
  return {
    count: typeof payload.count === "number" ? payload.count : rawResults.length,
    next: typeof payload.next === "string" ? payload.next : null,
    previous: typeof payload.previous === "string" ? payload.previous : null,
    results: rawResults.map(normalizeEnrollment),
  };
}

export async function fetchEnrollmentById(
  enrollmentId: string,
  externalSignal?: AbortSignal
): Promise<EnrollmentRecord> {
  const response = await authenticatedFetch(
    `${ENROLLMENTS_ENDPOINT}${encodeURIComponent(enrollmentId)}/`,
    {
      method: "GET",
      signal: externalSignal,
    }
  );
  await ensureOk(response, "Failed to load enrollment details.");
  const payload = (await response.json()) as Record<string, unknown>;
  return normalizeEnrollment(payload);
}

export async function createEnrollment(
  payload: CreateEnrollmentPayload
): Promise<EnrollmentRecord> {
  const response = await authenticatedFetch(ENROLLMENTS_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  await ensureOk(response, "Failed to create enrollment.");
  const data = (await response.json()) as Record<string, unknown>;
  return normalizeEnrollment(data);
}

export async function cancelEnrollment(
  enrollmentId: string,
  payload: CancelEnrollmentPayload = {}
): Promise<EnrollmentRecord> {
  const body: Record<string, unknown> = { status: "cancelled" };
  if (payload.cancellation_reason && payload.cancellation_reason.trim()) {
    body.cancellation_reason = payload.cancellation_reason.trim();
  }

  const response = await authenticatedFetch(
    `${ENROLLMENTS_ENDPOINT}${encodeURIComponent(enrollmentId)}/`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    }
  );
  await ensureOk(response, "Failed to cancel enrollment.");
  const data = (await response.json()) as Record<string, unknown>;
  return normalizeEnrollment(data);
}
