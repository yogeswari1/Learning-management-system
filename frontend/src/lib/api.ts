import {
  clearTokens,
  getAccessToken,
  getPortalRole,
  getRefreshToken,
  setAccessToken,
  setTokens,
  type PortalRole,
} from "./auth-storage";

export type CheckState = "ok" | "error";

export interface HealthCheckResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  checks: {
    api: {
      status: CheckState;
    };
    database: {
      status: CheckState;
      engine: string;
      latency_ms: number;
      error: string | null;
    };
  };
}

export interface SuperAdminUser {
  id: string;
  email: string;
  full_name: string;
  is_super_admin: boolean;
  role?: PortalRole;
  is_instructor?: boolean;
  instructor_status?: string;
  can_publish_directly?: boolean;
  last_login: string | null;
  created_at: string;
  profile_picture?: string | null;
}

export function resolvePortalRole(user: SuperAdminUser): PortalRole {
  if (
    user.role === "super_admin" ||
    user.role === "learner" ||
    user.role === "instructor"
  ) {
    return user.role;
  }
  return user.is_super_admin ? "super_admin" : "learner";
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: SuperAdminUser;
}

export const DASHBOARD_METRICS_ENDPOINT = "/api/v1/dashboard/overview/";
export const DASHBOARD_TRENDS_ENDPOINT = "/api/v1/dashboard/trends/";
export const RECENT_ENROLLMENTS_ENDPOINT = "/api/v1/enrollments/recent/";
export const RECENT_TRANSACTIONS_ENDPOINT = "/api/v1/orders/recent/";

export type AnalyticsRange =
  | "today"
  | "7d"
  | "30d"
  | "90d"
  | "year"
  | "custom";

export interface AnalyticsRangeQuery {
  range: AnalyticsRange;
  customStart?: string;
  customEnd?: string;
}

export interface DashboardOverviewMetrics {
  total_courses: number | null;
  total_learners: number | null;
  total_enrollments: number | null;
  total_revenue: number | null;
  active_learners?: number | null;
  completion_rate?: number | null;
  currency?: string;
  updated_at?: string;
}

export interface RevenueTrendPoint {
  label: string;
  revenue: number;
}

export interface EnrollmentTrendPoint {
  label: string;
  enrollments: number;
}

export interface DashboardTrendsResponse {
  range: AnalyticsRange;
  currency?: string;
  monthly_revenue: RevenueTrendPoint[];
  enrollment_trends: EnrollmentTrendPoint[];
}

export interface RecentEnrollmentRecord {
  id: string;
  learner_name: string;
  learner_email: string;
  course_title: string;
  status: string;
  enrolled_at: string;
}

export interface RecentTransactionRecord {
  id: string;
  order_number: string;
  learner_name: string;
  course_title: string;
  amount: number;
  currency?: string;
  status: string;
  created_at: string;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

let sessionExpiredHandler: ((message: string) => void) | null = null;
let refreshInFlight: Promise<string> | null = null;

export function setSessionExpiredHandler(
  handler: ((message: string) => void) | null
): void {
  sessionExpiredHandler = handler;
}

export function getApiBaseDisplay(): string {
  return API_BASE_URL || "/api (Vite dev proxy)";
}

/**
 * Fetches public API endpoints without requiring a logged-in user.
 * Do not use this for protected learner or admin operations.
 */
export async function publicFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);

  headers.set("Accept", "application/json");

  if (
    init.body &&
    !(typeof FormData !== "undefined" && init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });
}

export async function parseErrorMessage(
  response: Response,
  fallback: string
): Promise<string> {
  try {
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const payload = (await response.json()) as {
        detail?: string;
        non_field_errors?: string[];
      };
      if (typeof payload.detail === "string" && payload.detail.trim()) {
        return payload.detail;
      }
      if (
        Array.isArray(payload.non_field_errors) &&
        payload.non_field_errors.length > 0
      ) {
        return payload.non_field_errors[0];
      }
    }
  } catch {
    // Ignore parse errors and return fallback message
  }
  return fallback;
}

async function loginWithPortalEndpoint(
  role: PortalRole,
  endpoint: string,
  forbiddenFallback: string,
  email: string,
  password: string
): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      response.status === 403 ? forbiddenFallback : "Invalid email or password."
    );
    throw new ApiError(response.status, message);
  }

  const data = (await response.json()) as LoginResponse;
  setTokens({
    access: data.access,
    refresh: data.refresh,
    role: resolvePortalRole(data.user) || role,
  });
  return data;
}

export async function loginSuperAdmin(
  email: string,
  password: string
): Promise<LoginResponse> {
  return loginWithPortalEndpoint(
    "super_admin",
    "/api/v1/auth/login/",
    "Super Admin privileges are required to sign in.",
    email,
    password
  );
}

export async function loginLearner(
  email: string,
  password: string
): Promise<LoginResponse> {
  return loginWithPortalEndpoint(
    "learner",
    "/api/v1/learner/auth/login/",
    "Learner account privileges are required for this portal.",
    email,
    password
  );
}

export async function refreshAccessToken(): Promise<string> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const refresh = getRefreshToken();
    if (!refresh) {
      clearTokens();
      throw new ApiError(401, "Your session has expired. Please sign in again.");
    }

    const activeRole = getPortalRole() ?? "super_admin";
    const refreshPath =
      activeRole === "learner"
        ? "/api/v1/learner/auth/refresh/"
        : activeRole === "instructor"
          ? "/api/v1/instructor/auth/refresh/"
          : "/api/v1/auth/refresh/";

    const response = await fetch(`${API_BASE_URL}${refreshPath}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refresh }),
    });

    if (!response.ok) {
      const message = await parseErrorMessage(
        response,
        "Your session has expired. Please sign in again."
      );
      clearTokens();
      sessionExpiredHandler?.(message);
      throw new ApiError(response.status, message);
    }

    const data = (await response.json()) as {
      access: string;
      refresh?: string;
    };

    if (data.refresh) {
      setTokens({ access: data.access, refresh: data.refresh });
    } else {
      setAccessToken(data.access);
    }

    return data.access;
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export async function authenticatedFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  let accessToken = getAccessToken();

  if (!accessToken) {
    accessToken = await refreshAccessToken();
  }

  const makeRequest = (token: string) => {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${token}`);
    if (init.body &&
    !(typeof FormData !== "undefined" && init.body instanceof FormData) &&
  !headers.has("Content-Type")
) {
  headers.set("Content-Type", "application/json");
}
    return fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  };

  let response = await makeRequest(accessToken);

  if (response.status === 401) {
    const newAccessToken = await refreshAccessToken();
    response = await makeRequest(newAccessToken);
  }

  if (response.status === 401) {
    const message = await parseErrorMessage(
      response,
      "Unauthorized access. Please sign in again."
    );
    clearTokens();
    sessionExpiredHandler?.(message);
    throw new ApiError(401, message);
  }

  if (response.status === 403) {
    const message = await parseErrorMessage(
      response,
      "Super Admin privileges are required."
    );
    throw new ApiError(403, message);
  }

  return response;
}

export async function fetchCurrentPortalUser(
  role: PortalRole = getPortalRole() ?? "super_admin"
): Promise<SuperAdminUser> {
  const endpoint =
    role === "learner"
      ? "/api/v1/learner/auth/me/"
      : role === "instructor"
        ? "/api/v1/instructor/auth/me/"
        : "/api/v1/auth/me/";
  const response = await authenticatedFetch(endpoint, {
    method: "GET",
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      role === "learner"
        ? "Failed to load Learner profile."
        : role === "instructor"
          ? "Failed to load Instructor profile."
          : "Failed to load Super Admin profile."
    );
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as SuperAdminUser;
}

export async function switchPortalSession(
  targetPortal: "learner" | "instructor"
): Promise<LoginResponse> {
  const response = await authenticatedFetch("/api/v1/auth/switch-portal/", {
    method: "POST",
    body: JSON.stringify({
      target_portal: targetPortal,
      refresh: getRefreshToken() ?? "",
    }),
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to switch portal with your current permissions."
    );
    throw new ApiError(response.status, message);
  }

  const data = (await response.json()) as LoginResponse;
  setTokens({
    access: data.access,
    refresh: data.refresh,
    role: targetPortal,
  });
  return data;
}

export async function fetchCurrentSuperAdmin(): Promise<SuperAdminUser> {
  return fetchCurrentPortalUser("super_admin");
}

function toNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function fetchDashboardOverviewMetrics(
  signal?: AbortSignal
): Promise<DashboardOverviewMetrics> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6000);

  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  try {
    const response = await authenticatedFetch(DASHBOARD_METRICS_ENDPOINT, {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      const fallbackMessage =
        response.status === 404
          ? `Dashboard metrics endpoint (${DASHBOARD_METRICS_ENDPOINT}) is not implemented on the backend.`
          : `Failed to load dashboard metrics (HTTP ${response.status}).`;
      const message = await parseErrorMessage(response, fallbackMessage);
      throw new ApiError(response.status, message);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${DASHBOARD_METRICS_ENDPOINT}.`
      );
    }

    const payload = (await response.json()) as Record<string, unknown>;
    return {
      total_courses: toNullableNumber(payload.total_courses),
      total_learners: toNullableNumber(payload.total_learners),
      total_enrollments: toNullableNumber(payload.total_enrollments),
      total_revenue: toNullableNumber(payload.total_revenue),
      active_learners: toNullableNumber(payload.active_learners),
      completion_rate: toNullableNumber(payload.completion_rate),
      currency:
        typeof payload.currency === "string" && payload.currency.trim()
          ? payload.currency.trim()
          : undefined,
      updated_at:
        typeof payload.updated_at === "string" && payload.updated_at.trim()
          ? payload.updated_at.trim()
          : undefined,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function fetchAuthenticatedJson<T>(
  path: string,
  notFoundMessage: string,
  genericErrorPrefix: string,
  signal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6000);

  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      const fallbackMessage =
        response.status === 404
          ? notFoundMessage
          : `${genericErrorPrefix} (HTTP ${response.status}).`;
      const message = await parseErrorMessage(response, fallbackMessage);
      throw new ApiError(response.status, message);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${path}.`
      );
    }

    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function extractList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (
    payload &&
    typeof payload === "object" &&
    "results" in payload &&
    Array.isArray((payload as { results?: unknown }).results)
  ) {
    return (payload as { results: T[] }).results;
  }
  return [];
}

function formatRangeQuery(
  range: AnalyticsRange,
  customStart?: string,
  customEnd?: string
): string {
  const params = new URLSearchParams({ range });
  if (range === "custom" && customStart && customEnd) {
    params.set("start_date", customStart);
    params.set("end_date", customEnd);
  }
  return params.toString();
}

export async function fetchDashboardTrends(
  range: AnalyticsRange,
  signal?: AbortSignal,
  customStart?: string,
  customEnd?: string
): Promise<DashboardTrendsResponse> {
  const path = `${DASHBOARD_TRENDS_ENDPOINT}?${formatRangeQuery(range, customStart, customEnd)}`;
  const payload = await fetchAuthenticatedJson<Record<string, unknown>>(
    path,
    `Dashboard trends endpoint (${DASHBOARD_TRENDS_ENDPOINT}) is not implemented on the backend.`,
    "Failed to load dashboard trends",
    signal
  );

  const rawRevenue = Array.isArray(payload.monthly_revenue)
    ? payload.monthly_revenue
    : [];
  const rawEnrollments = Array.isArray(payload.enrollment_trends)
    ? payload.enrollment_trends
    : [];

  return {
    range,
    currency:
      typeof payload.currency === "string" && payload.currency.trim()
        ? payload.currency.trim()
        : undefined,
    monthly_revenue: rawRevenue
      .filter(
        (item): item is { label: string; revenue: number } =>
          Boolean(item) &&
          typeof (item as { label?: unknown }).label === "string" &&
          typeof (item as { revenue?: unknown }).revenue === "number" &&
          Number.isFinite((item as { revenue: number }).revenue)
      )
      .map((item) => ({ label: item.label, revenue: item.revenue })),
    enrollment_trends: rawEnrollments
      .filter(
        (item): item is { label: string; enrollments: number } =>
          Boolean(item) &&
          typeof (item as { label?: unknown }).label === "string" &&
          typeof (item as { enrollments?: unknown }).enrollments === "number" &&
          Number.isFinite((item as { enrollments: number }).enrollments)
      )
      .map((item) => ({ label: item.label, enrollments: item.enrollments })),
  };
}

export async function fetchRecentEnrollments(
  range: AnalyticsRange,
  signal?: AbortSignal,
  customStart?: string,
  customEnd?: string
): Promise<RecentEnrollmentRecord[]> {
  const path = `${RECENT_ENROLLMENTS_ENDPOINT}?${formatRangeQuery(range, customStart, customEnd)}&limit=10`;
  const payload = await fetchAuthenticatedJson<unknown>(
    path,
    `Recent enrollments endpoint (${RECENT_ENROLLMENTS_ENDPOINT}) is not implemented on the backend.`,
    "Failed to load recent enrollments",
    signal
  );

  return extractList<Record<string, unknown>>(payload)
    .filter((item) => Boolean(item) && typeof item === "object")
    .map((item, index) => ({
      id: String(item.id ?? `enrollment-${index}`),
      learner_name: String(item.learner_name ?? "—"),
      learner_email: String(item.learner_email ?? "—"),
      course_title: String(item.course_title ?? "—"),
      status: String(item.status ?? "unknown"),
      enrolled_at: String(item.enrolled_at ?? ""),
    }));
}

export async function fetchRecentTransactions(
  range: AnalyticsRange,
  signal?: AbortSignal,
  customStart?: string,
  customEnd?: string
): Promise<RecentTransactionRecord[]> {
  const path = `${RECENT_TRANSACTIONS_ENDPOINT}?${formatRangeQuery(range, customStart, customEnd)}&limit=10`;
  const payload = await fetchAuthenticatedJson<unknown>(
    path,
    `Recent transactions endpoint (${RECENT_TRANSACTIONS_ENDPOINT}) is not implemented on the backend.`,
    "Failed to load recent transactions",
    signal
  );

  return extractList<Record<string, unknown>>(payload)
    .filter((item) => Boolean(item) && typeof item === "object")
    .map((item, index) => ({
      id: String(item.id ?? `tx-${index}`),
      order_number: String(item.order_number ?? "—"),
      learner_name: String(item.learner_name ?? "—"),
      course_title: String(item.course_title ?? "—"),
      amount: toNullableNumber(item.amount) ?? 0,
      currency:
        typeof item.currency === "string" && item.currency.trim()
          ? item.currency.trim()
          : undefined,
      status: String(item.status ?? "unknown"),
      created_at: String(item.created_at ?? ""),
    }));
}

export async function logoutSuperAdmin(): Promise<void> {
  const refresh = getRefreshToken();
  const activeRole = getPortalRole() ?? "super_admin";
  const logoutEndpoint =
    activeRole === "learner"
      ? "/api/v1/learner/auth/logout/"
      : activeRole === "instructor"
        ? "/api/v1/instructor/auth/logout/"
        : "/api/v1/auth/logout/";

  try {
    if (refresh && getAccessToken()) {
      await authenticatedFetch(logoutEndpoint, {
        method: "POST",
        body: JSON.stringify({ refresh }),
      });
    }
  } catch {
    // Best-effort token revocation; always clear local session tokens.
  } finally {
    clearTokens();
  }
}

export async function fetchSystemHealth(signal?: AbortSignal): Promise<{
  httpStatus: number;
  data: HealthCheckResponse;
}> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6000);

  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/health/`, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new Error(
        `Unexpected response status ${response.status} from health endpoint.`
      );
    }

    const data = (await response.json()) as HealthCheckResponse;
    return { httpStatus: response.status, data };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
