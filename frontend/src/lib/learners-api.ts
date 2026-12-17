import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export const LEARNERS_ENDPOINT = "/api/v1/learners/";

export type LearnerStatus = "active" | "inactive" | "suspended";
export type LearnerStatusFilter = "all" | LearnerStatus;

export interface LearnerEnrollmentItem {
  id: string;
  course_id: string;
  course_title: string;
  status: string;
  progress_percent: number | null;
  enrolled_at: string | null;
  completed_at: string | null;
}

export interface LearnerRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  department: string | null;
  status: LearnerStatus;
  registered_at: string | null;
  last_login_at: string | null;
  enrollments_count: number | null;
  enrollments: LearnerEnrollmentItem[] | null;
}

export interface PaginatedLearnersResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: LearnerRecord[];
}

export interface LearnerListQuery {
  search?: string;
  status?: LearnerStatusFilter;
  page?: number;
  pageSize?: number;
}

export interface CreateLearnerPayload {
  full_name: string;
  email: string;
  phone?: string;
  organization?: string;
  department?: string;
  status: LearnerStatus;
}

function normalizeLearnerStatus(raw: unknown): LearnerStatus {
  const value = String(raw ?? "active").trim().toLowerCase();
  if (value === "inactive" || value === "suspended" || value === "active") {
    return value;
  }
  return "active";
}

function toNullablePercent(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.min(100, Math.max(0, Math.round(raw)));
  }
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.min(100, Math.max(0, Math.round(parsed)));
    }
  }
  return null;
}

function toOptionalString(raw: unknown): string | null {
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

export function normalizeLearnerEnrollment(
  raw: Record<string, unknown>,
  index = 0
): LearnerEnrollmentItem {
  const courseObj =
    raw.course && typeof raw.course === "object"
      ? (raw.course as Record<string, unknown>)
      : null;

  return {
    id: String(raw.id ?? `enr-${index}`),
    course_id: courseObj
      ? String(courseObj.id ?? "")
      : String(raw.course_id ?? ""),
    course_title: courseObj
      ? String(courseObj.title ?? "Untitled Course")
      : String(raw.course_title ?? "Untitled Course"),
    status: String(raw.status ?? "active"),
    progress_percent: toNullablePercent(
      raw.progress_percent ?? raw.progress
    ),
    enrolled_at: toOptionalString(raw.enrolled_at ?? raw.created_at),
    completed_at: toOptionalString(raw.completed_at),
  };
}

export function normalizeLearner(
  raw: Record<string, unknown>,
  index = 0
): LearnerRecord {
  const rawEnrollments = Array.isArray(raw.enrollments)
    ? raw.enrollments
    : null;

  const enrollments = rawEnrollments
    ? rawEnrollments
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .map((item, idx) => normalizeLearnerEnrollment(item, idx))
    : null;

  const countRaw = raw.enrollments_count;
  const enrollmentsCount =
    typeof countRaw === "number" && Number.isFinite(countRaw)
      ? countRaw
      : enrollments
        ? enrollments.length
        : null;

  return {
    id: String(raw.id ?? `lrn-${index}`),
    full_name: String(raw.full_name ?? raw.name ?? "Unnamed Learner"),
    email: String(raw.email ?? "—"),
    phone: toOptionalString(raw.phone),
    organization: toOptionalString(raw.organization),
    department: toOptionalString(raw.department),
    status: normalizeLearnerStatus(raw.status),
    registered_at: toOptionalString(
      raw.registered_at ?? raw.date_joined ?? raw.created_at
    ),
    last_login_at: toOptionalString(raw.last_login_at ?? raw.last_login),
    enrollments_count: enrollmentsCount,
    enrollments,
  };
}

function withTimeoutSignal(externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);

  if (externalSignal) {
    externalSignal.addEventListener("abort", () => controller.abort(), {
      once: true,
    });
  }

  return {
    signal: controller.signal,
    cleanup: () => window.clearTimeout(timeoutId),
  };
}

async function readLearnerApiError(
  response: Response,
  fallback: string
): Promise<ApiError> {
  let message = await parseErrorMessage(response, fallback);

  if (message === fallback) {
    try {
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const clone = response.clone();
        const data = (await clone.json()) as Record<string, unknown>;
        const firstFieldEntry = Object.entries(data).find(
          ([, val]) => Array.isArray(val) && typeof val[0] === "string"
        );
        if (firstFieldEntry) {
          const [field, messages] = firstFieldEntry;
          message = `${field}: ${(messages as string[])[0]}`;
        }
      }
    } catch {
      // Keep fallback
    }
  }

  return new ApiError(response.status, message);
}

export async function fetchLearners(
  query: LearnerListQuery = {},
  externalSignal?: AbortSignal
): Promise<PaginatedLearnersResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 10));

  const trimmedSearch = query.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }
  if (query.status && query.status !== "all") {
    params.set("status", query.status);
  }

  const path = `${LEARNERS_ENDPOINT}?${params.toString()}`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Learners endpoint (${LEARNERS_ENDPOINT}) is not implemented on the backend.`
          : `Failed to load learners (HTTP ${response.status}).`;
      throw await readLearnerApiError(response, fallback);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${LEARNERS_ENDPOINT}.`
      );
    }

    const payload = (await response.json()) as unknown;

    if (Array.isArray(payload)) {
      const results = payload
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .map((item, idx) => normalizeLearner(item, idx));
      return {
        count: results.length,
        next: null,
        previous: null,
        results,
      };
    }

    const obj = payload as Record<string, unknown>;
    const rawResults = Array.isArray(obj.results) ? obj.results : [];
    const results = rawResults
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object")
      )
      .map((item, idx) => normalizeLearner(item, idx));

    return {
      count:
        typeof obj.count === "number" && Number.isFinite(obj.count)
          ? obj.count
          : results.length,
      next: typeof obj.next === "string" ? obj.next : null,
      previous: typeof obj.previous === "string" ? obj.previous : null,
      results,
    };
  } finally {
    cleanup();
  }
}

export async function fetchLearnerById(
  learnerId: string,
  externalSignal?: AbortSignal
): Promise<LearnerRecord> {
  const path = `${LEARNERS_ENDPOINT}${encodeURIComponent(learnerId)}/`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Learner detail endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to load learner details (HTTP ${response.status}).`;
      throw await readLearnerApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeLearner(data);
  } finally {
    cleanup();
  }
}

export async function fetchLearnerEnrollments(
  learnerId: string,
  externalSignal?: AbortSignal
): Promise<LearnerEnrollmentItem[]> {
  const path = `${LEARNERS_ENDPOINT}${encodeURIComponent(learnerId)}/enrollments/`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Learner enrollments endpoint (${path}) is not implemented on the backend.`
          : `Failed to load learner enrollments (HTTP ${response.status}).`;
      throw await readLearnerApiError(response, fallback);
    }

    const payload = (await response.json()) as unknown;
    const rawList = Array.isArray(payload)
      ? payload
      : payload &&
          typeof payload === "object" &&
          "results" in payload &&
          Array.isArray((payload as { results?: unknown }).results)
        ? (payload as { results: unknown[] }).results
        : [];

    return rawList
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object")
      )
      .map((item, idx) => normalizeLearnerEnrollment(item, idx));
  } finally {
    cleanup();
  }
}

export async function createLearner(
  payload: CreateLearnerPayload
): Promise<LearnerRecord> {
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(LEARNERS_ENDPOINT, {
      method: "POST",
      body: JSON.stringify({
        full_name: payload.full_name,
        email: payload.email,
        ...(payload.phone ? { phone: payload.phone } : {}),
        ...(payload.organization ? { organization: payload.organization } : {}),
        ...(payload.department ? { department: payload.department } : {}),
        status: payload.status,
      }),
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Create Learner endpoint (${LEARNERS_ENDPOINT}) is not implemented on the backend.`
          : `Failed to create learner (HTTP ${response.status}).`;
      throw await readLearnerApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeLearner(data);
  } finally {
    cleanup();
  }
}

export async function updateLearnerStatus(
  learnerId: string,
  status: LearnerStatus
): Promise<LearnerRecord> {
  const path = `${LEARNERS_ENDPOINT}${encodeURIComponent(learnerId)}/`;
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(path, {
      method: "PATCH",
      body: JSON.stringify({ status }),
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Update Learner status endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to update learner account status (HTTP ${response.status}).`;
      throw await readLearnerApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeLearner(data);
  } finally {
    cleanup();
  }
}
