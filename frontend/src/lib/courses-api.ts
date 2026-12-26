import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";
import {
  CATEGORIES_ENDPOINT,
  normalizeCategory,
  type CategoryStatus,
} from "@/lib/categories-api";
import type { CourseLevel } from "@/data/demoPublicCourses";
export const COURSES_ENDPOINT = "/api/v1/courses/";
export const PUBLIC_LMS_COURSES_ENDPOINT =
  "/api/v1/public/lms/courses/";

export const COURSE_CATEGORIES_ENDPOINT = CATEGORIES_ENDPOINT;

export type {
  CourseLevel,
} from "@/data/demoPublicCourses";

export type CourseStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "published"
  | "rejected"
  | "archived";

export type CourseStatusFilter = "all" | CourseStatus;

export interface CourseCategoryOption {
  id: string;
  name: string;
  slug?: string;
  status?: CategoryStatus;
}

export interface CourseRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  category_id: string | null;
  thumbnail_url: string | null;
  price: number;
  currency: string;
  status: CourseStatus;
  created_at: string | null;
  updated_at: string | null;

  rating?: number | null;
  reviews_count?: number | null;
  duration_minutes?: number | null;
  rank?: number | null;
  instructor_name?: string | null;
  enrollments_count?: number | null;
  is_trending?: boolean;

  // LMS course fields
  subtitle?: string;
  domain?: string;
  level?: CourseLevel;
  duration_label?: string;
  learning_outcomes?: string[];
  is_subscription_eligible?: boolean;
}

export interface PaginatedCoursesResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: CourseRecord[];
}

export interface CourseListQuery {
  search?: string;
  status?: CourseStatusFilter;
  page?: number;
  pageSize?: number;
}

export interface CourseMutationPayload {
  title: string;
  description: string;
  category: string;
  category_id?: string | null;
  thumbnail_url?: string | null;
  thumbnail_file?: File | null;
  price: number;
  status: CourseStatus;
}

function normalizeCourseStatus(raw: unknown): CourseStatus {
  const value = String(raw ?? "draft").trim().toLowerCase();

  if (
    value === "published" ||
    value === "archived" ||
    value === "draft" ||
    value === "submitted" ||
    value === "under_review" ||
    value === "approved" ||
    value === "rejected"
  ) {
    return value;
  }

  return "draft";
}

function normalizePrice(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }

  if (typeof raw === "string") {
    const parsed = Number.parseFloat(raw);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function parseOptionalNumber(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }

  if (typeof raw === "string" && raw.trim()) {
    const parsed = Number.parseFloat(raw);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

function normalizeCourseLevel(raw: unknown): CourseLevel | undefined {
  const value = String(raw ?? "").trim().toLowerCase();

  if (value === "beginner") return "Beginner";
  if (value === "intermediate") return "Intermediate";
  if (value === "advanced") return "Advanced";

  return undefined;
}

function normalizeCourse(
  raw: Record<string, unknown>,
  index = 0
): CourseRecord {
  const categoryObj =
    raw.category && typeof raw.category === "object"
      ? (raw.category as Record<string, unknown>)
      : null;

  const categoryName = categoryObj
    ? String(categoryObj.name ?? "—")
    : String(raw.category_name ?? raw.category ?? "—");

  const categoryId = categoryObj
    ? String(categoryObj.id ?? "") || null
    : raw.category_id != null
      ? String(raw.category_id)
      : null;

  const thumbRaw = raw.thumbnail_url ?? raw.thumbnail;

  const thumbnailUrl =
    typeof thumbRaw === "string" && thumbRaw.trim()
      ? thumbRaw.trim()
      : null;

  const ratingRaw =
    parseOptionalNumber(raw.rating) ??
    parseOptionalNumber(raw.average_rating);

  const reviewsRaw =
    parseOptionalNumber(raw.reviews_count) ??
    parseOptionalNumber(raw.review_count);

  const durationRaw =
    parseOptionalNumber(raw.duration_minutes) ??
    parseOptionalNumber(raw.total_duration_minutes);

  const rankRaw =
    parseOptionalNumber(raw.rank) ??
    parseOptionalNumber(raw.ranking);

  const enrollmentsRaw =
    parseOptionalNumber(raw.enrollments_count) ??
    parseOptionalNumber(raw.enrollment_count);

  const instructorRaw = raw.instructor_name ?? raw.instructor;

  const instructorName =
    typeof instructorRaw === "string" && instructorRaw.trim()
      ? instructorRaw.trim()
      : null;

  const outcomes = Array.isArray(raw.learning_outcomes)
    ? raw.learning_outcomes.map(String)
    : [];

  return {
    id: String(raw.id ?? `course-${index}`),
    title: String(raw.title ?? "Untitled Course"),
    description: String(raw.description ?? ""),
    category: categoryName,
    category_id: categoryId,
    thumbnail_url: thumbnailUrl,
    price: normalizePrice(raw.price),

    currency:
      typeof raw.currency === "string" && raw.currency.trim()
        ? raw.currency.trim()
        : "INR",

    status: normalizeCourseStatus(raw.status),

    created_at:
      typeof raw.created_at === "string" && raw.created_at.trim()
        ? raw.created_at.trim()
        : null,

    updated_at:
      typeof raw.updated_at === "string" && raw.updated_at.trim()
        ? raw.updated_at.trim()
        : null,

    rating: ratingRaw,
    reviews_count: reviewsRaw,
    duration_minutes: durationRaw,
    rank: rankRaw,
    instructor_name: instructorName,
    enrollments_count: enrollmentsRaw,

    is_trending: Boolean(
      raw.is_trending ?? raw.trending ?? false
    ),

    subtitle: String(raw.subtitle ?? ""),
    domain: String(raw.domain ?? ""),
    level: normalizeCourseLevel(raw.level),
    duration_label: String(raw.duration_label ?? ""),
    learning_outcomes: outcomes,

    is_subscription_eligible: Boolean(
      raw.is_subscription_eligible ?? false
    ),
  };
}

function withTimeoutSignal(
  externalSignal?: AbortSignal
): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();

  const timeoutId = window.setTimeout(
    () => controller.abort(),
    8000
  );

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener(
        "abort",
        () => controller.abort(),
        { once: true }
      );
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => window.clearTimeout(timeoutId),
  };
}

async function readCourseApiError(
  response: Response,
  fallback: string
): Promise<ApiError> {
  let message = await parseErrorMessage(response, fallback);

  if (message === fallback) {
    try {
      const contentType =
        response.headers.get("content-type") ?? "";

      if (contentType.includes("application/json")) {
        const clone = response.clone();

        const data = (await clone.json()) as Record<
          string,
          unknown
        >;

        const firstFieldEntry = Object.entries(data).find(
          ([, val]) =>
            Array.isArray(val) &&
            typeof val[0] === "string"
        );

        if (firstFieldEntry) {
          const [field, messages] = firstFieldEntry;

          message = `${field}: ${
            (messages as string[])[0]
          }`;
        }
      }
    } catch {
      // Keep fallback message.
    }
  }

  return new ApiError(response.status, message);
}

function normalizeCourseList(
  payload: unknown
): PaginatedCoursesResponse {
  if (Array.isArray(payload)) {
    const results = payload
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
      )
      .map((item, index) => normalizeCourse(item, index));

    return {
      count: results.length,
      next: null,
      previous: null,
      results,
    };
  }

  const obj =
    payload &&
    typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};

  const rawResults = Array.isArray(obj.results)
    ? obj.results
    : [];

  const results = rawResults
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object")
    )
    .map((item, index) => normalizeCourse(item, index));

  return {
    count:
      typeof obj.count === "number" &&
      Number.isFinite(obj.count)
        ? obj.count
        : results.length,

    next: typeof obj.next === "string" ? obj.next : null,

    previous:
      typeof obj.previous === "string"
        ? obj.previous
        : null,

    results,
  };
}

// Existing authenticated course management list.
export async function fetchCourses(
  query: CourseListQuery = {},
  externalSignal?: AbortSignal
): Promise<PaginatedCoursesResponse> {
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

  const path = `${COURSES_ENDPOINT}?${params.toString()}`;

  const { signal, cleanup } =
    withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Course Management endpoint (${COURSES_ENDPOINT}) is not implemented on the backend.`
          : `Failed to load courses (HTTP ${response.status}).`;

      throw await readCourseApiError(response, fallback);
    }

    const contentType =
      response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${COURSES_ENDPOINT}.`
      );
    }

    return normalizeCourseList(await response.json());
  } finally {
    cleanup();
  }
}

// Public instructor-created LMS course catalog.
export async function fetchPublicCourses(
  query: Omit<CourseListQuery, "status"> = {},
  externalSignal?: AbortSignal
): Promise<PaginatedCoursesResponse> {
  const params = new URLSearchParams();

  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 12));

  params.set("status", "published");

  const trimmedSearch = query.search?.trim();

  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }

  const base = (
    import.meta.env.VITE_API_BASE_URL ?? ""
  ).replace(/\/+$/, "");

  const url =
    `${base}${PUBLIC_LMS_COURSES_ENDPOINT}?${params.toString()}`;

  const { signal, cleanup } =
    withTimeoutSignal(externalSignal);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Public LMS catalog endpoint (${PUBLIC_LMS_COURSES_ENDPOINT}) was not found.`
          : response.status === 401 || response.status === 403
            ? "Public LMS course catalog access was denied."
            : `Failed to load public LMS courses (HTTP ${response.status}).`;

      throw await readCourseApiError(response, fallback);
    }

    const contentType =
      response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${PUBLIC_LMS_COURSES_ENDPOINT}.`
      );
    }

    return normalizeCourseList(await response.json());
  } finally {
    cleanup();
  }
}

// Existing individual course detail endpoint.
export async function fetchCourseById(
  courseId: string,
  externalSignal?: AbortSignal
): Promise<CourseRecord> {
  const path =
    `${COURSES_ENDPOINT}${encodeURIComponent(courseId)}/`;

  const { signal, cleanup } =
    withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Course detail endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to load course details (HTTP ${response.status}).`;

      throw await readCourseApiError(response, fallback);
    }

    const contentType =
      response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${path}.`
      );
    }

    return normalizeCourse(
      (await response.json()) as Record<string, unknown>
    );
  } finally {
    cleanup();
  }
}

export type CheckoutCourseSource = "legacy" | "lms";

// Public detail endpoint for a single published LMS course.
export async function fetchPublicLmsCourseById(
  courseId: string,
  externalSignal?: AbortSignal
): Promise<CourseRecord> {
  const base = (
    import.meta.env.VITE_API_BASE_URL ?? ""
  ).replace(/\/+$/, "");

  const path =
    `${PUBLIC_LMS_COURSES_ENDPOINT}${encodeURIComponent(courseId)}/`;
  const url = `${base}${path}`;

  const { signal, cleanup } =
    withTimeoutSignal(externalSignal);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? "No published LMS course matches the given ID."
          : `Failed to load LMS course details (HTTP ${response.status}).`;

      throw await readCourseApiError(response, fallback);
    }

    const contentType =
      response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${path}. Verify VITE_API_BASE_URL is configured.`
      );
    }

    return normalizeCourse(
      (await response.json()) as Record<string, unknown>
    );
  } finally {
    cleanup();
  }
}

// Resolves a course for checkout from either the LMS or legacy catalog.
// Never falls back to demo data or swallows non-404 errors.
export async function fetchCourseForCheckout(
  courseId: string,
  explicitSource: CheckoutCourseSource | null = null,
  externalSignal?: AbortSignal
): Promise<{ course: CourseRecord; source: CheckoutCourseSource }> {
  if (explicitSource === "lms") {
    const course = await fetchPublicLmsCourseById(
      courseId,
      externalSignal
    );
    return { course, source: "lms" };
  }

  if (explicitSource === "legacy") {
    const course = await fetchCourseById(courseId, externalSignal);
    return { course, source: "legacy" };
  }

  try {
    const course = await fetchPublicLmsCourseById(
      courseId,
      externalSignal
    );
    return { course, source: "lms" };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      const course = await fetchCourseById(courseId, externalSignal);
      return { course, source: "legacy" };
    }
    throw error;
  }
}

function buildCourseRequestInit(
  method: "POST" | "PATCH",
  payload: CourseMutationPayload,
  signal: AbortSignal
): RequestInit {
  if (payload.thumbnail_file) {
    const formData = new FormData();

    formData.append("title", payload.title);
    formData.append("description", payload.description);

    if (payload.category_id) {
      formData.append("category_id", payload.category_id);
    }

    formData.append("category", payload.category);
    formData.append("price", String(payload.price));
    formData.append("status", payload.status);
    formData.append("thumbnail", payload.thumbnail_file);

    return {
      method,
      body: formData,
      signal,
    };
  }

  return {
    method,

    body: JSON.stringify({
      title: payload.title,
      description: payload.description,
      category: payload.category,

      ...(payload.category_id
        ? { category_id: payload.category_id }
        : {}),

      thumbnail_url: payload.thumbnail_url || null,
      price: payload.price,
      status: payload.status,
    }),

    signal,
  };
}

export async function createCourse(
  payload: CourseMutationPayload
): Promise<CourseRecord> {
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(
      COURSES_ENDPOINT,
      buildCourseRequestInit("POST", payload, signal)
    );

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Create Course endpoint (${COURSES_ENDPOINT}) is not implemented on the backend.`
          : `Failed to create course (HTTP ${response.status}).`;

      throw await readCourseApiError(response, fallback);
    }

    const data =
      (await response.json()) as Record<string, unknown>;

    return normalizeCourse(data);
  } finally {
    cleanup();
  }
}

export async function updateCourse(
  courseId: string,
  payload: CourseMutationPayload
): Promise<CourseRecord> {
  const path =
    `${COURSES_ENDPOINT}${encodeURIComponent(courseId)}/`;

  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(
      path,
      buildCourseRequestInit("PATCH", payload, signal)
    );

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Update Course endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to update course (HTTP ${response.status}).`;

      throw await readCourseApiError(response, fallback);
    }

    const data =
      (await response.json()) as Record<string, unknown>;

    return normalizeCourse(data);
  } finally {
    cleanup();
  }
}

export async function fetchCourseCategories(
  externalSignal?: AbortSignal
): Promise<{
  available: boolean;
  categories: CourseCategoryOption[];
}> {
  const { signal, cleanup } =
    withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(
      COURSE_CATEGORIES_ENDPOINT,
      {
        method: "GET",
        signal,
      }
    );

    if (!response.ok) {
      return {
        available: false,
        categories: [],
      };
    }

    const payload =
      (await response.json()) as unknown;

    const rawList = Array.isArray(payload)
      ? payload
      : payload &&
          typeof payload === "object" &&
          "results" in payload &&
          Array.isArray(
            (payload as { results?: unknown }).results
          )
        ? (payload as { results: unknown[] }).results
        : [];

    const categories = rawList
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
      )
      .map((item, index) => normalizeCategory(item, index))
      .map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        status: cat.status,
      }));

    return {
      available: true,
      categories,
    };
  } catch {
    return {
      available: false,
      categories: [],
    };
  } finally {
    cleanup();
  }
}
