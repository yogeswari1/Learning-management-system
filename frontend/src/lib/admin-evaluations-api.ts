import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export interface AdminAssessmentRecord {
  id: string;
  course_id: string;
  course_title: string;
  title: string;
  description: string;
  passing_score_pct: number;
  time_limit_minutes: number;
  questions_count: number;
  questions: Array<{
    prompt: string;
    options: string[];
    correct_index: number;
  }>;
  status: "published" | "draft";
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaginatedAdminAssessmentsResponse {
  count: number;
  next: string | null;
  previous: string | null;
  summary: { total: number; published: number; draft: number };
  results: AdminAssessmentRecord[];
}

export interface AdminAssignmentRecord {
  id: string;
  course_id: string;
  course_title: string;
  title: string;
  description: string;
  instructions: string;
  max_marks: number;
  due_days: number;
  created_at: string;
  updated_at: string;
}

export interface AdminCertificateRecord {
  id: string;
  certificate_code: string;
  learner_name: string;
  learner_email: string;
  course_id: string;
  course_title: string;
  status: "issued" | "revoked";
  issued_at: string;
  verified: boolean;
}

export async function fetchAdminAssessments(
  query: {
    search?: string;
    status?: string;
    course?: string;
    page?: number;
    pageSize?: number;
  } = {},
  signal?: AbortSignal
): Promise<PaginatedAdminAssessmentsResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 8));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "all") params.set("status", query.status);
  if (query.course && query.course !== "all") params.set("course", query.course);

  const response = await authenticatedFetch(
    `/api/v1/assessments/?${params.toString()}`,
    { method: "GET", signal }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(
        response,
        `Failed to load assessments (HTTP ${response.status}).`
      )
    );
  }
  return (await response.json()) as PaginatedAdminAssessmentsResponse;
}

export async function fetchAdminAssignments(
  query: { search?: string; course?: string; page?: number; pageSize?: number } = {}
): Promise<{ count: number; results: AdminAssignmentRecord[] }> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 20));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.course && query.course !== "all") params.set("course", query.course);

  const response = await authenticatedFetch(
    `/api/v1/assignments/?${params.toString()}`,
    { method: "GET" }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to load assignments.")
    );
  }
  return (await response.json()) as { count: number; results: AdminAssignmentRecord[] };
}

export async function createAdminAssignment(payload: {
  course_id: string;
  title: string;
  description?: string;
  instructions: string;
  max_marks?: number;
  due_days?: number;
}): Promise<AdminAssignmentRecord> {
  const response = await authenticatedFetch("/api/v1/assignments/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to create assignment.")
    );
  }
  return (await response.json()) as AdminAssignmentRecord;
}

export async function updateAdminAssignment(
  assignmentId: string,
  patch: Partial<{
    title: string;
    description: string;
    instructions: string;
    max_marks: number;
    due_days: number;
  }>
): Promise<AdminAssignmentRecord> {
  const response = await authenticatedFetch(
    `/api/v1/assignments/${encodeURIComponent(assignmentId)}/`,
    { method: "PATCH", body: JSON.stringify(patch) }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to update assignment.")
    );
  }
  return (await response.json()) as AdminAssignmentRecord;
}

export async function deleteAdminAssignment(assignmentId: string): Promise<void> {
  const response = await authenticatedFetch(
    `/api/v1/assignments/${encodeURIComponent(assignmentId)}/`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to delete assignment.")
    );
  }
}

export async function fetchAdminCertificates(
  query: { search?: string; status?: string; page?: number; pageSize?: number } = {}
): Promise<{
  count: number;
  summary: { total: number; issued: number; revoked: number };
  results: AdminCertificateRecord[];
}> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 20));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "all") params.set("status", query.status);

  const response = await authenticatedFetch(
    `/api/v1/certificates/?${params.toString()}`,
    { method: "GET" }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to load certificates.")
    );
  }
  return (await response.json()) as {
    count: number;
    summary: { total: number; issued: number; revoked: number };
    results: AdminCertificateRecord[];
  };
}

export async function revokeAdminCertificate(
  certificateId: string
): Promise<AdminCertificateRecord> {
  const response = await authenticatedFetch(
    `/api/v1/certificates/${encodeURIComponent(certificateId)}/revoke/`,
    { method: "POST", body: JSON.stringify({}) }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to revoke certificate.")
    );
  }
  return (await response.json()) as AdminCertificateRecord;
}

export async function fetchAdminQuestionBanks(
  query: { search?: string; status?: string; page?: number; pageSize?: number } = {}
): Promise<PaginatedAdminAssessmentsResponse> {
  const params = new URLSearchParams();
  params.set("page", String(query.page ?? 1));
  params.set("page_size", String(query.pageSize ?? 20));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "all") params.set("status", query.status);

  const response = await authenticatedFetch(
    `/api/v1/question-banks/?${params.toString()}`,
    { method: "GET" }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to load question banks.")
    );
  }
  return (await response.json()) as PaginatedAdminAssessmentsResponse;
}

export async function createAdminQuestionBank(payload: {
  course_id: string;
  title: string;
  description?: string;
  is_published?: boolean;
  questions?: Array<{ prompt: string; options: string[]; correct_index: number }>;
}): Promise<AdminAssessmentRecord> {
  const response = await authenticatedFetch("/api/v1/question-banks/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to create question bank.")
    );
  }
  return (await response.json()) as AdminAssessmentRecord;
}

export async function updateAdminQuestionBank(
  bankId: string,
  patch: Partial<{
    title: string;
    description: string;
    is_published: boolean;
    questions: Array<{ prompt: string; options: string[]; correct_index: number }>;
  }>
): Promise<AdminAssessmentRecord> {
  const response = await authenticatedFetch(
    `/api/v1/question-banks/${encodeURIComponent(bankId)}/`,
    { method: "PATCH", body: JSON.stringify(patch) }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to update question bank.")
    );
  }
  return (await response.json()) as AdminAssessmentRecord;
}

export async function deleteAdminQuestionBank(bankId: string): Promise<void> {
  const response = await authenticatedFetch(
    `/api/v1/question-banks/${encodeURIComponent(bankId)}/`,
    { method: "DELETE" }
  );
  if (!response.ok) {
    throw new ApiError(
      response.status,
      await parseErrorMessage(response, "Failed to delete question bank.")
    );
  }
}
