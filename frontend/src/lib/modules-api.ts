import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export const MODULES_ENDPOINT = "/api/v1/modules/";

export type ModuleStatus = "draft" | "published";
export type ModuleStatusFilter = "all" | ModuleStatus;
export type MediaType =
  | "video"
  | "pdf"
  | "document"
  | "audio"
  | "scorm"
  | "link";

export interface ModuleMediaItem {
  id: string;
  title: string;
  media_type: MediaType;
  url: string;
  duration_seconds: number | null;
  file_size_bytes: number | null;
}

export interface CourseModuleRecord {
  id: string;
  course_id: string;
  course_title: string;
  title: string;
  description: string;
  order_index: number;
  status: ModuleStatus;
  media_items: ModuleMediaItem[];
  created_at: string | null;
  updated_at: string | null;
}

export interface PaginatedModulesResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: CourseModuleRecord[];
}

export interface ModuleListQuery {
  search?: string;
  courseId?: string;
  status?: ModuleStatusFilter;
  page?: number;
  pageSize?: number;
}

export interface ModuleMutationPayload {
  course_id: string;
  title: string;
  description: string;
  order_index: number;
  status: ModuleStatus;
  media_items: Omit<ModuleMediaItem, "id">[];
}

function normalizeModuleStatus(raw: unknown): ModuleStatus {
  const value = String(raw ?? "draft").trim().toLowerCase();
  return value === "published" ? "published" : "draft";
}

function normalizeMediaType(raw: unknown): MediaType {
  const value = String(raw ?? "video").trim().toLowerCase();
  if (
    value === "video" ||
    value === "pdf" ||
    value === "document" ||
    value === "audio" ||
    value === "scorm" ||
    value === "link"
  ) {
    return value;
  }
  return "video";
}

function toNullableNonNegativeInt(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed);
    }
  }
  return null;
}

function normalizeMediaItem(
  raw: Record<string, unknown>,
  index: number
): ModuleMediaItem {
  return {
    id: String(raw.id ?? `media-${index}`),
    title: String(raw.title ?? raw.media_title ?? "Untitled Media"),
    media_type: normalizeMediaType(raw.media_type ?? raw.type),
    url: String(raw.url ?? raw.media_url ?? ""),
    duration_seconds: toNullableNonNegativeInt(
      raw.duration_seconds ?? raw.duration
    ),
    file_size_bytes: toNullableNonNegativeInt(
      raw.file_size_bytes ?? raw.file_size
    ),
  };
}

export function normalizeModule(
  raw: Record<string, unknown>,
  index = 0
): CourseModuleRecord {
  const courseObj =
    raw.course && typeof raw.course === "object"
      ? (raw.course as Record<string, unknown>)
      : null;

  const courseId = courseObj
    ? String(courseObj.id ?? "")
    : String(raw.course_id ?? raw.course ?? "");

  const courseTitle = courseObj
    ? String(courseObj.title ?? "Unassigned Course")
    : String(raw.course_title ?? (courseId ? `Course ${courseId}` : "Unassigned Course"));

  const rawMediaList = Array.isArray(raw.media_items)
    ? raw.media_items
    : Array.isArray(raw.media)
      ? raw.media
      : null;

  let mediaItems: ModuleMediaItem[] = [];
  if (rawMediaList) {
    mediaItems = rawMediaList
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object")
      )
      .map((item, idx) => normalizeMediaItem(item, idx));
  } else if (raw.media_url || raw.media_title) {
    mediaItems = [normalizeMediaItem(raw, 0)];
  }

  const orderRaw = raw.order_index ?? raw.order ?? index + 1;
  const orderIndex =
    typeof orderRaw === "number" && Number.isFinite(orderRaw) && orderRaw >= 1
      ? Math.round(orderRaw)
      : index + 1;

  return {
    id: String(raw.id ?? `mod-${index}`),
    course_id: courseId,
    course_title: courseTitle,
    title: String(raw.title ?? "Untitled Module"),
    description: String(raw.description ?? ""),
    order_index: orderIndex,
    status: normalizeModuleStatus(raw.status),
    media_items: mediaItems,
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

async function readModuleApiError(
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

export async function fetchModules(
  query: ModuleListQuery = {},
  externalSignal?: AbortSignal
): Promise<PaginatedModulesResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 10));

  const trimmedSearch = query.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }
  if (query.courseId && query.courseId !== "all") {
    params.set("course_id", query.courseId);
  }
  if (query.status && query.status !== "all") {
    params.set("status", query.status);
  }

  const path = `${MODULES_ENDPOINT}?${params.toString()}`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Modules & Media endpoint (${MODULES_ENDPOINT}) is not implemented on the backend.`
          : `Failed to load modules (HTTP ${response.status}).`;
      throw await readModuleApiError(response, fallback);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      throw new ApiError(
        response.status,
        `Unexpected non-JSON response from ${MODULES_ENDPOINT}.`
      );
    }

    const payload = (await response.json()) as unknown;

    if (Array.isArray(payload)) {
      const results = payload
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === "object")
        )
        .map((item, idx) => normalizeModule(item, idx));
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
      .map((item, idx) => normalizeModule(item, idx));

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

export async function fetchModuleById(
  moduleId: string,
  externalSignal?: AbortSignal
): Promise<CourseModuleRecord> {
  const path = `${MODULES_ENDPOINT}${encodeURIComponent(moduleId)}/`;
  const { signal, cleanup } = withTimeoutSignal(externalSignal);

  try {
    const response = await authenticatedFetch(path, {
      method: "GET",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Module detail endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to load module details (HTTP ${response.status}).`;
      throw await readModuleApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeModule(data);
  } finally {
    cleanup();
  }
}

export async function createModule(
  payload: ModuleMutationPayload
): Promise<CourseModuleRecord> {
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(MODULES_ENDPOINT, {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Create Module endpoint (${MODULES_ENDPOINT}) is not implemented on the backend.`
          : `Failed to create module (HTTP ${response.status}).`;
      throw await readModuleApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeModule(data);
  } finally {
    cleanup();
  }
}

export async function updateModule(
  moduleId: string,
  payload: Partial<ModuleMutationPayload>
): Promise<CourseModuleRecord> {
  const path = `${MODULES_ENDPOINT}${encodeURIComponent(moduleId)}/`;
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(path, {
      method: "PATCH",
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Update Module endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to update module (HTTP ${response.status}).`;
      throw await readModuleApiError(response, fallback);
    }

    const data = (await response.json()) as Record<string, unknown>;
    return normalizeModule(data);
  } finally {
    cleanup();
  }
}

export async function deleteModule(moduleId: string): Promise<void> {
  const path = `${MODULES_ENDPOINT}${encodeURIComponent(moduleId)}/`;
  const { signal, cleanup } = withTimeoutSignal();

  try {
    const response = await authenticatedFetch(path, {
      method: "DELETE",
      signal,
    });

    if (!response.ok) {
      const fallback =
        response.status === 404
          ? `Delete Module endpoint (${path}) was not found or is not implemented on the backend.`
          : `Failed to delete module (HTTP ${response.status}).`;
      throw await readModuleApiError(response, fallback);
    }
  } finally {
    cleanup();
  }
}
