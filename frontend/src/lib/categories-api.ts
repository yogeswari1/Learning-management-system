import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export const CATEGORIES_ENDPOINT = "/api/v1/categories/";

export type CategoryStatus = "active" | "inactive";
export type CategoryStatusFilter = "all" | CategoryStatus;

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  course_count: number | null;
  status: CategoryStatus;
  created_at: string | null;
  updated_at: string | null;
}

export interface PaginatedCategoriesResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: CategoryRecord[];
}

export interface CategoryListQuery {
  search?: string;
  status?: CategoryStatusFilter;
  page?: number;
  pageSize?: number;
}

export interface CategoryMutationPayload {
  name: string;
  slug?: string;
  description: string;
  status: CategoryStatus;
}

export function slugifyCategoryName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeCategoryStatus(raw: unknown): CategoryStatus {
  const value = String(raw ?? "active").trim().toLowerCase();
  if (value === "inactive") {
    return "inactive";
  }
  return "active";
}

function normalizeCourseCount(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return raw;
  }
  return null;
}

export function normalizeCategory(
  raw: Record<string, unknown>,
  index = 0
): CategoryRecord {
  const name = String(raw.name ?? "Unnamed Category");
  const slugRaw = typeof raw.slug === "string" ? raw.slug.trim() : "";

  return {
    id: String(raw.id ?? `cat-${index}`),
    name,
    slug: slugRaw || slugifyCategoryName(name) || `category-${index}`,
    description: String(raw.description ?? ""),
    course_count: normalizeCourseCount(raw.course_count ?? raw.courses_count),
    status: normalizeCategoryStatus(raw.status),
    created_at:
      typeof raw.created_at === "string" && raw.created_at.trim()
        ? raw.created_at.trim()
        : null,
    updated_at:
      typeof raw.updated_at === "string" && raw.updated_at.trim()
        ? raw.updated_at.trim()
        : null,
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

async function readCategoryApiError(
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

export async function fetchCategories(
  query: CategoryListQuery = {},
  externalSignal?: AbortSignal
): Promise<PaginatedCategoriesResponse> {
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

  const path = `${CATEGORIES_ENDPOINT}?${params.toString()}`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Categories endpoint (${CATEGORIES_ENDPOINT}) is not implemented on the backend.`
          : `Failed to load categories (HTTP ${response.status}).`;
      throw await readCategoryApiError(response, fallback);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${CATEGORIES_ENDPOINT}.`
      );
    }

    const payload = (await response.json()) as unknown;

    if (Array.isArray(payload)) {
      const results = payload
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .map((item, idx) => normalizeCategory(item, idx));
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
      .map((item, idx) => normalizeCategory(item, idx));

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

export async function fetchPublicCategories(
  query: Omit<CategoryListQuery, "status"> = {},
  externalSignal?: AbortSignal
): Promise<PaginatedCategoriesResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 50));
  params.set("status", "active");

  const trimmedSearch = query.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }

  const base = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
  const url = `${base}${CATEGORIES_ENDPOINT}?${params.toString()}`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Categories endpoint (${CATEGORIES_ENDPOINT}) is not available yet.`
          : `Failed to load categories (HTTP ${response.status}).`;
      throw await readCategoryApiError(response, fallback);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${CATEGORIES_ENDPOINT}.`
      );
    }

    const payload = (await response.json()) as unknown;

    if (Array.isArray(payload)) {
      const results = payload
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .map((item, idx) => normalizeCategory(item, idx));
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
      .map((item, idx) => normalizeCategory(item, idx));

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

export async function fetchCategoryById(
  categoryId: string,
  externalSignal?: AbortSignal
): Promise<CategoryRecord> {
  const path = `${CATEGORIES_ENDPOINT}${encodeURIComponent(categoryId)}/`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Category detail endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to load category details (HTTP ${response.status}).`;
      throw await readCategoryApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeCategory(data);
  } finally {
    cleanup();
  }
}

export async function createCategory(
  payload: CategoryMutationPayload
): Promise<CategoryRecord> {
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(CATEGORIES_ENDPOINT, {
      method: "POST",
      body: JSON.stringify({
        name: payload.name,
        ...(payload.slug ? { slug: payload.slug } : {}),
        description: payload.description,
        status: payload.status,
      }),
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Create Category endpoint (${CATEGORIES_ENDPOINT}) is not implemented on the backend.`
          : `Failed to create category (HTTP ${response.status}).`;
      throw await readCategoryApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeCategory(data);
  } finally {
    cleanup();
  }
}

export async function updateCategory(
  categoryId: string,
  payload: CategoryMutationPayload
): Promise<CategoryRecord> {
  const path = `${CATEGORIES_ENDPOINT}${encodeURIComponent(categoryId)}/`;
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(path, {
      method: "PATCH",
      body: JSON.stringify({
        name: payload.name,
        ...(payload.slug ? { slug: payload.slug } : {}),
        description: payload.description,
        status: payload.status,
      }),
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Update Category endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to update category (HTTP ${response.status}).`;
      throw await readCategoryApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeCategory(data);
  } finally {
    cleanup();
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const path = `${CATEGORIES_ENDPOINT}${encodeURIComponent(categoryId)}/`;
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(path, {
      method: "DELETE",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Delete Category endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to delete category (HTTP ${response.status}).`;
      throw await readCategoryApiError(response, fallback);
    }
  } finally {
    cleanup();
  }
}
