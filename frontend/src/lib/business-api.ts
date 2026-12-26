import { ApiError, parseErrorMessage } from "@/lib/api";
import {
  clearBusinessTokens,
  getBusinessAccessToken,
  getBusinessRefreshToken,
  setBusinessAccessToken,
  setBusinessTokens,
} from "@/lib/business-auth-storage";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

let businessSessionExpiredHandler: ((message: string) => void) | null = null;
let businessRefreshInFlight: Promise<string> | null = null;

export function setBusinessSessionExpiredHandler(
  handler: ((message: string) => void) | null
): void {
  businessSessionExpiredHandler = handler;
}

async function refreshBusinessAccessToken(): Promise<string> {
  if (businessRefreshInFlight) {
    return businessRefreshInFlight;
  }
  const refresh = getBusinessRefreshToken();
  if (!refresh) {
    throw new ApiError(401, "Business session expired. Please sign in again.");
  }

  businessRefreshInFlight = (async () => {
    const response = await fetch(`${API_BASE_URL}/api/v1/organizations/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) {
      clearBusinessTokens();
      businessSessionExpiredHandler?.(
        "Your HRX Business session expired. Please sign in again."
      );
      throw new ApiError(401, "Business session expired.");
    }
    const data = (await response.json()) as { access: string; refresh?: string };
    if (data.refresh) {
      setBusinessTokens({ access: data.access, refresh: data.refresh });
    } else {
      setBusinessAccessToken(data.access);
    }
    return data.access;
  })();

  try {
    return await businessRefreshInFlight;
  } finally {
    businessRefreshInFlight = null;
  }
}

export async function businessAuthenticatedFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  let token = getBusinessAccessToken();
  if (!token) {
    token = await refreshBusinessAccessToken();
  }

  const doFetch = (accessToken: string) => {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("Authorization", `Bearer ${accessToken}`);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  };

  let response = await doFetch(token);
  if (response.status === 401) {
    const nextToken = await refreshBusinessAccessToken();
    response = await doFetch(nextToken);
  }
  if (response.status === 401) {
    clearBusinessTokens();
    businessSessionExpiredHandler?.(
      "Your HRX Business session expired. Please sign in again."
    );
  }
  return response;
}

export interface BusinessLoginResponse {
  access: string;
  refresh: string;
  user: {
    id: string;
    email: string;
    full_name: string;
  };
  role: OrgRole;
  can_manage: boolean;
  is_org_admin: boolean;
  organization: OrganizationProfile;
  membership: OrganizationMemberRecord;
}

export async function loginBusiness(
  email: string,
  password: string
): Promise<BusinessLoginResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/organizations/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Invalid HRX Business credentials."
    );
    throw new ApiError(response.status, message);
  }
  const data = (await response.json()) as BusinessLoginResponse;
  setBusinessTokens({ access: data.access, refresh: data.refresh });
  return data;
}

export async function logoutBusiness(): Promise<void> {
  const refresh = getBusinessRefreshToken();
  try {
    if (refresh) {
      await businessAuthenticatedFetch("/api/v1/organizations/auth/logout/", {
        method: "POST",
        body: JSON.stringify({ refresh }),
      });
    }
  } catch {
    // Always clear local business tokens on logout
  } finally {
    clearBusinessTokens();
  }
}

export async function fetchBusinessSession(): Promise<
  Omit<BusinessLoginResponse, "access" | "refresh">
> {
  return requestJson("/api/v1/organizations/auth/me/");
}

export type OrgRole = "org_admin" | "manager" | "group_admin" | "employee";
export type AnalyticsRangeKey = "7d" | "30d" | "90d" | "all";

export interface OrganizationProfile {
  id: string;
  name: string;
  slug: string;
  logo_url: string;
  industry: string;
  company_size: string;
  website: string;
  contact_email: string;
  description: string;
  seat_limit: number;
  plan_name: string;
  billing_cycle: string;
  subscription_status: string;
  sso_enabled: boolean;
  sso_provider?: string;
  sso_metadata_url?: string;
  scim_enabled?: boolean;
  lms_integration_provider?: string;
  allow_self_enrollment: boolean;
  digest_frequency: string;
  status: "active" | "trial" | "suspended";
  member_count: number;
  department_count: number;
  team_count: number;
  created_at: string;
  updated_at: string;
}

export interface DepartmentRecord {
  id: string;
  organization: string;
  name: string;
  description: string;
  head_email: string;
  member_count: number;
  team_count: number;
  created_at: string;
}

export interface TeamRecord {
  id: string;
  organization: string;
  department: string | null;
  department_name: string;
  name: string;
  description: string;
  lead_email: string;
  seat_limit?: number | null;
  member_count: number;
  seats_available?: number | null;
  created_at: string;
}

export interface OrganizationMemberRecord {
  id: string;
  organization: string;
  user: string;
  email: string;
  full_name: string;
  role: OrgRole;
  department: string | null;
  department_name: string;
  team: string | null;
  team_name: string;
  job_title: string;
  employee_code: string;
  is_active: boolean;
  joined_at: string;
  enrolled_courses_count: number;
  completed_courses_count: number;
  avg_progress_percent: number;
}

export interface OrganizationInvitationRecord {
  id: string;
  organization: string;
  organization_name: string;
  email: string;
  full_name: string;
  role: OrgRole;
  department: string | null;
  department_name: string;
  team: string | null;
  team_name: string;
  job_title: string;
  token: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  invited_by_email: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface WorkspaceContextResponse {
  has_workspace: boolean;
  is_super_admin: boolean;
  role: OrgRole | null;
  can_manage: boolean;
  is_org_admin: boolean;
  organization: OrganizationProfile | null;
  membership: OrganizationMemberRecord | null;
}

export interface BusinessCourseSummary {
  id: string;
  title: string;
  description: string;
  category_name: string;
  instructor_name: string;
  thumbnail_url?: string | null;
  duration_minutes: number;
  status: string;
  enrollment_count: number;
  org_assignment_count?: number;
  created_at: string;
}

export interface BusinessCourseAssignmentRecord {
  id: string;
  organization: string;
  course: string;
  course_title: string;
  course_category: string;
  course_duration_minutes: number;
  assignee_user: string | null;
  assignee_email: string;
  assignee_name: string;
  assignee_team: string | null;
  team_name: string;
  assigned_by_email: string;
  due_date: string | null;
  message: string;
  is_mandatory: boolean;
  progress_percent: number;
  completion_status: "pending" | "in_progress" | "completed";
  created_at: string;
}

export interface LearningPathCourseItem {
  id: string;
  learning_path: string;
  course: string;
  course_title: string;
  course_category: string;
  duration_minutes: number;
  order_index: number;
  is_required: boolean;
}

export interface LearningPathRecord {
  id: string;
  organization: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  level: "beginner" | "intermediate" | "advanced";
  estimated_hours: number;
  is_published: boolean;
  course_count: number;
  assignment_count: number;
  courses: LearningPathCourseItem[];
  created_at: string;
  updated_at: string;
}

export interface LearningPathAssignmentRecord {
  id: string;
  organization: string;
  learning_path: string;
  learning_path_title: string;
  assignee_user: string | null;
  assignee_email: string;
  assignee_name: string;
  assignee_team: string | null;
  team_name: string;
  due_date: string | null;
  message: string;
  progress_percent: number;
  created_at: string;
}

export interface BusinessAnalyticsResponse {
  range: string;
  kpis: {
    total_employees: number;
    active_learners: number;
    adoption_rate: number;
    total_enrolled_courses: number;
    completed_courses: number;
    completion_rate: number;
    pending_learning: number;
    overall_progress: number;
    learning_hours: number;
    pending_assignments: number;
    certificates_count?: number;
    seat_limit?: number;
    seats_used?: number;
    seats_available?: number;
  };
  weekly_activity: Array<{
    label: string;
    date: string;
    minutes: number;
    activities: number;
  }>;
  popular_courses: Array<{
    course_id: string;
    title: string;
    category: string;
    enrollments: number;
    completions: number;
    avg_progress: number;
  }>;
  team_performance: Array<{
    team_id: string;
    team_name: string;
    members_count: number;
    enrollments: number;
    completed: number;
    avg_progress: number;
  }>;
  department_performance: Array<{
    department_id: string;
    department_name: string;
    members_count: number;
    enrollments: number;
    completed: number;
    avg_progress: number;
  }>;
  employee_performance: Array<{
    member_id: string;
    email: string;
    full_name: string;
    department: string;
    team: string;
    enrolled_courses: number;
    completed_courses: number;
    avg_progress: number;
  }>;
  learning_path_performance: Array<{
    id: string;
    title: string;
    courses_count: number;
    assignments_count: number;
    is_published: boolean;
  }>;
  recent_activities: Array<{
    id: string;
    actor_email: string;
    actor_name: string;
    action: string;
    target_type: string;
    target_name: string;
    learning_minutes: number;
    created_at: string;
  }>;
}

export interface BusinessEmployeeLearningResponse {
  organization_name: string;
  assigned_courses: Array<{
    assignment_id: string;
    course_id: string;
    title: string;
    description: string;
    category: string;
    duration_minutes: number;
    due_date: string | null;
    message: string;
    is_mandatory: boolean;
    progress_percent: number;
    status: "pending" | "in_progress" | "completed";
  }>;
  assigned_learning_paths: Array<{
    assignment_id: string;
    learning_path_id: string;
    title: string;
    description: string;
    category: string;
    level: string;
    estimated_hours: number;
    due_date: string | null;
    message: string;
    progress_percent: number;
    courses: Array<{
      course_id: string;
      title: string;
      order_index: number;
      is_required: boolean;
      progress_percent: number;
      completed: boolean;
    }>;
  }>;
  completed_courses_count: number;
  recent_activities: BusinessAnalyticsResponse["recent_activities"];
}

export interface MemberDetailResponse {
  member: OrganizationMemberRecord;
  enrollments: Array<{
    id: string;
    course_id: string;
    course_title: string;
    status: string;
    progress_percent: number;
    enrolled_at: string;
    completed_at: string | null;
  }>;
  assignments: BusinessCourseAssignmentRecord[];
  certificates?: Array<{
    id: string;
    course_id: string;
    course_title: string;
    completed_at: string;
  }>;
  activities: BusinessAnalyticsResponse["recent_activities"];
}

function unwrapList<T>(data: T[] | { results?: T[] }): T[] {
  return Array.isArray(data) ? data : (data.results ?? []);
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await businessAuthenticatedFetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      `Request failed (${response.status}).`
    );
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

// Public Demo Request & Invitation Preview
export async function submitBusinessDemoRequest(payload: {
  full_name: string;
  work_email: string;
  company_name: string;
  company_size?: string;
  industry?: string;
  number_of_employees?: number | null;
  learning_requirements?: string;
  phone?: string;
  message?: string;
  password?: string;
  confirm_password?: string;
}): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}/api/v1/organizations/demo-requests/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      `Failed to submit demo request (${response.status}).`
    );
    throw new ApiError(response.status, message);
  }
  return response.json();
}

export async function previewInvitation(token: string): Promise<{
  id: string;
  organization_name: string;
  email: string;
  full_name: string;
  role: OrgRole;
  department_name: string;
  team_name: string;
  status: string;
  expires_at: string;
}> {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/organizations/invitations/preview/?token=${encodeURIComponent(token)}`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) {
    const message = await parseErrorMessage(response, "Invitation not found.");
    throw new ApiError(response.status, message);
  }
  return response.json();
}

export async function acceptInvitation(token: string): Promise<{
  detail: string;
  organization: OrganizationProfile;
}> {
  return requestJson("/api/v1/organizations/invitations/accept/", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

// Workspace Context & Profile
export async function fetchWorkspaceContext(): Promise<WorkspaceContextResponse> {
  return requestJson<WorkspaceContextResponse>("/api/v1/organizations/workspace/me/");
}

export async function updateOrganizationProfile(
  payload: Partial<OrganizationProfile>
): Promise<OrganizationProfile> {
  return requestJson<OrganizationProfile>("/api/v1/organizations/workspace/profile/", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function provisionOrganization(payload: {
  name: string;
  industry?: string;
  company_size?: string;
  website?: string;
  contact_email?: string;
  seat_limit?: number;
  admin_email?: string;
  admin_name?: string;
}): Promise<{ organization: OrganizationProfile }> {
  return requestJson("/api/v1/organizations/provision/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Departments & Teams
export async function fetchDepartments(): Promise<DepartmentRecord[]> {
  const data = await requestJson<DepartmentRecord[] | { results?: DepartmentRecord[] }>(
    "/api/v1/organizations/workspace/departments/"
  );
  return unwrapList(data);
}

export async function createDepartment(payload: {
  name: string;
  description?: string;
  head_email?: string;
}): Promise<DepartmentRecord> {
  return requestJson("/api/v1/organizations/workspace/departments/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteDepartment(departmentId: string): Promise<void> {
  await requestJson(`/api/v1/organizations/workspace/departments/${encodeURIComponent(departmentId)}/`, {
    method: "DELETE",
  });
}

export async function fetchTeams(): Promise<TeamRecord[]> {
  const data = await requestJson<TeamRecord[] | { results?: TeamRecord[] }>(
    "/api/v1/organizations/workspace/teams/"
  );
  return unwrapList(data);
}

export async function createTeam(payload: {
  name: string;
  department?: string | null;
  description?: string;
  lead_email?: string;
}): Promise<TeamRecord> {
  return requestJson("/api/v1/organizations/workspace/teams/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteTeam(teamId: string): Promise<void> {
  await requestJson(`/api/v1/organizations/workspace/teams/${encodeURIComponent(teamId)}/`, {
    method: "DELETE",
  });
}

// Members & Invitations
export async function fetchOrganizationMembers(params?: {
  search?: string;
  department?: string;
  team?: string;
  role?: string;
  is_active?: string;
}): Promise<OrganizationMemberRecord[]> {
  const qs = new URLSearchParams();
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  if (params?.department && params.department !== "all") qs.set("department", params.department);
  if (params?.team && params.team !== "all") qs.set("team", params.team);
  if (params?.role && params.role !== "all") qs.set("role", params.role);
  if (params?.is_active && params.is_active !== "all") qs.set("is_active", params.is_active);
  const query = qs.toString();
  const data = await requestJson<
    OrganizationMemberRecord[] | { results?: OrganizationMemberRecord[] }
  >(`/api/v1/organizations/workspace/members/${query ? `?${query}` : ""}`);
  return unwrapList(data);
}

export async function createOrganizationMember(payload: {
  email: string;
  full_name?: string;
  password?: string;
  role: OrgRole;
  department?: string | null;
  team?: string | null;
  job_title?: string;
}): Promise<OrganizationMemberRecord> {
  return requestJson("/api/v1/organizations/workspace/members/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchMemberDetail(memberId: string): Promise<MemberDetailResponse> {
  return requestJson(`/api/v1/organizations/workspace/members/${encodeURIComponent(memberId)}/`);
}

export async function updateOrganizationMember(
  memberId: string,
  payload: {
    role?: OrgRole;
    department?: string | null;
    team?: string | null;
    job_title?: string;
    is_active?: boolean;
  }
): Promise<OrganizationMemberRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/members/${encodeURIComponent(memberId)}/`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchInvitations(): Promise<OrganizationInvitationRecord[]> {
  const data = await requestJson<
    OrganizationInvitationRecord[] | { results?: OrganizationInvitationRecord[] }
  >("/api/v1/organizations/workspace/invitations/");
  return unwrapList(data);
}

export async function createInvitation(payload: {
  email: string;
  full_name?: string;
  role: OrgRole;
  department?: string | null;
  team?: string | null;
  job_title?: string;
}): Promise<OrganizationInvitationRecord> {
  return requestJson("/api/v1/organizations/workspace/invitations/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function revokeInvitation(invitationId: string): Promise<OrganizationInvitationRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/invitations/${encodeURIComponent(invitationId)}/revoke/`,
    { method: "POST", body: JSON.stringify({}) }
  );
}

// Business Courses & Assignments
export async function fetchBusinessCourses(params?: {
  search?: string;
  category?: string;
  duration?: string;
  sort?: string;
}): Promise<BusinessCourseSummary[]> {
  const qs = new URLSearchParams();
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  if (params?.category && params.category !== "all") qs.set("category", params.category);
  if (params?.duration && params.duration !== "all") qs.set("duration", params.duration);
  if (params?.sort && params.sort !== "newest") qs.set("sort", params.sort);
  const query = qs.toString();
  const data = await requestJson<
    BusinessCourseSummary[] | { results?: BusinessCourseSummary[] }
  >(`/api/v1/organizations/workspace/courses/${query ? `?${query}` : ""}`);
  return unwrapList(data);
}

export async function fetchBusinessCourseDetail(
  courseId: string
): Promise<BusinessCourseSummary> {
  return requestJson(
    `/api/v1/organizations/workspace/courses/${encodeURIComponent(courseId)}/`
  );
}

export async function fetchCourseAssignments(): Promise<BusinessCourseAssignmentRecord[]> {
  const data = await requestJson<
    BusinessCourseAssignmentRecord[] | { results?: BusinessCourseAssignmentRecord[] }
  >("/api/v1/organizations/workspace/course-assignments/");
  return unwrapList(data);
}

export async function createCourseAssignment(payload: {
  course: string;
  assignee_user?: string | null;
  assignee_team?: string | null;
  due_date?: string | null;
  message?: string;
  is_mandatory?: boolean;
}): Promise<BusinessCourseAssignmentRecord> {
  return requestJson("/api/v1/organizations/workspace/course-assignments/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateCourseAssignment(
  assignmentId: string,
  payload: Partial<{
    due_date: string | null;
    message: string;
    is_mandatory: boolean;
  }>
): Promise<BusinessCourseAssignmentRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/course-assignments/${encodeURIComponent(assignmentId)}/`,
    { method: "PATCH", body: JSON.stringify(payload) }
  );
}

export async function deleteCourseAssignment(assignmentId: string): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/course-assignments/${encodeURIComponent(assignmentId)}/`,
    { method: "DELETE" }
  );
}

// Learning Paths
export async function fetchLearningPaths(): Promise<LearningPathRecord[]> {
  const data = await requestJson<LearningPathRecord[] | { results?: LearningPathRecord[] }>(
    "/api/v1/organizations/workspace/learning-paths/"
  );
  return unwrapList(data);
}

export async function createLearningPath(payload: {
  title: string;
  description?: string;
  category?: string;
  level: "beginner" | "intermediate" | "advanced";
  estimated_hours?: number;
  is_published: boolean;
}): Promise<LearningPathRecord> {
  return requestJson("/api/v1/organizations/workspace/learning-paths/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateLearningPath(
  pathId: string,
  payload: Partial<LearningPathRecord>
): Promise<LearningPathRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/learning-paths/${encodeURIComponent(pathId)}/`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteLearningPath(pathId: string): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/learning-paths/${encodeURIComponent(pathId)}/`,
    { method: "DELETE" }
  );
}

export async function addCourseToLearningPath(
  pathId: string,
  payload: { course: string; order_index?: number; is_required?: boolean }
): Promise<LearningPathCourseItem> {
  return requestJson(
    `/api/v1/organizations/workspace/learning-paths/${encodeURIComponent(pathId)}/courses/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function reorderLearningPathCourses(
  pathId: string,
  items: Array<{ id: string; order_index: number }>
): Promise<LearningPathRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/learning-paths/${encodeURIComponent(pathId)}/courses/`,
    {
      method: "POST",
      body: JSON.stringify({ items }),
    }
  );
}

export async function removeCourseFromLearningPath(
  pathId: string,
  itemId: string
): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/learning-paths/${encodeURIComponent(pathId)}/courses/${encodeURIComponent(itemId)}/`,
    { method: "DELETE" }
  );
}

export async function fetchLearningPathAssignments(): Promise<LearningPathAssignmentRecord[]> {
  const data = await requestJson<
    LearningPathAssignmentRecord[] | { results?: LearningPathAssignmentRecord[] }
  >("/api/v1/organizations/workspace/learning-path-assignments/");
  return unwrapList(data);
}

export async function assignLearningPath(payload: {
  learning_path: string;
  assignee_user?: string | null;
  assignee_team?: string | null;
  due_date?: string | null;
  message?: string;
}): Promise<LearningPathAssignmentRecord> {
  return requestJson("/api/v1/organizations/workspace/learning-path-assignments/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Dashboard, Analytics & Employee Learning
export async function fetchBusinessDashboard(): Promise<BusinessAnalyticsResponse> {
  return requestJson("/api/v1/organizations/workspace/dashboard/");
}

export async function fetchBusinessAnalytics(
  range: AnalyticsRangeKey = "30d"
): Promise<BusinessAnalyticsResponse> {
  return requestJson(
    `/api/v1/organizations/workspace/analytics/?range=${encodeURIComponent(range)}`
  );
}

export async function downloadBusinessAnalyticsCsv(
  range: AnalyticsRangeKey = "30d"
): Promise<Blob> {
  const response = await businessAuthenticatedFetch(
    `/api/v1/organizations/workspace/analytics/export/?range=${encodeURIComponent(range)}`
  );
  if (!response.ok) {
    throw new ApiError(response.status, "Failed to export analytics CSV.");
  }
  return response.blob();
}

export async function fetchBusinessEmployeeLearning(): Promise<BusinessEmployeeLearningResponse> {
  return requestJson("/api/v1/organizations/workspace/my-learning/");
}

// ==============================================================================
// Organization Employee Assignments, Quizzes & Certificates
// ==============================================================================

export interface BusinessEmployeeAssignmentSubmissionRecord {
  id: string;
  assignment: string;
  assignment_title: string;
  course_title: string;
  max_marks: number;
  employee: string;
  employee_email: string;
  employee_name: string;
  submission_text: string;
  attachment_url: string;
  status: "pending" | "submitted" | "graded";
  score: number | null;
  feedback: string;
  submitted_at: string | null;
  graded_at: string | null;
  graded_by_email: string;
  created_at: string;
  updated_at: string;
}

export interface BusinessEmployeeAssignmentRecord {
  id: string;
  organization: string;
  course: string;
  course_title: string;
  course_category: string;
  assignee_user: string | null;
  assignee_email: string;
  assignee_name: string;
  assignee_team: string | null;
  team_name: string;
  assigned_by_email: string;
  title: string;
  description: string;
  instructions: string;
  max_marks: number;
  due_date: string | null;
  is_overdue: boolean;
  overall_status: "pending" | "submitted" | "overdue" | "graded";
  submissions: BusinessEmployeeAssignmentSubmissionRecord[];
  created_at: string;
  updated_at: string;
}

export interface BusinessQuizAttemptRecord {
  id: string;
  quiz: string;
  quiz_title: string;
  course_title: string;
  employee: string;
  employee_email: string;
  employee_name: string;
  status: "pending" | "completed";
  score_pct: number | null;
  passed: boolean;
  completed_at: string | null;
  created_at: string;
}

export interface BusinessQuizRecord {
  id: string;
  organization: string;
  course: string;
  course_title: string;
  course_category: string;
  title: string;
  description: string;
  passing_score_pct: number;
  time_limit_minutes: number;
  questions: unknown[];
  questions_count: number;
  is_published: boolean;
  attempts_count: number;
  completed_count: number;
  avg_score_pct: number | null;
  attempts: BusinessQuizAttemptRecord[];
  created_at: string;
  updated_at: string;
}

export interface BusinessCertificateRecord {
  id: string;
  course_id: string;
  course_title: string;
  category: string;
  learner_name: string;
  learner_email: string;
  completed_at: string;
  organization_name: string;
}

export async function fetchBusinessAssignments(params?: {
  search?: string;
  course?: string;
  employee?: string;
  team?: string;
  status?: string;
}): Promise<BusinessEmployeeAssignmentRecord[]> {
  const qs = new URLSearchParams();
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  if (params?.course && params.course !== "all") qs.set("course", params.course);
  if (params?.employee && params.employee !== "all") qs.set("employee", params.employee);
  if (params?.team && params.team !== "all") qs.set("team", params.team);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  const query = qs.toString();
  const data = await requestJson<{ results?: BusinessEmployeeAssignmentRecord[] }>(
    `/api/v1/organizations/workspace/assignments/${query ? `?${query}` : ""}`
  );
  return data.results ?? [];
}

export async function createBusinessAssignment(payload: {
  course: string;
  assignee_user?: string | null;
  assignee_team?: string | null;
  title: string;
  description?: string;
  instructions?: string;
  max_marks?: number;
  due_date?: string | null;
}): Promise<BusinessEmployeeAssignmentRecord> {
  return requestJson("/api/v1/organizations/workspace/assignments/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteBusinessAssignment(assignmentId: string): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/assignments/${encodeURIComponent(assignmentId)}/`,
    { method: "DELETE" }
  );
}

export async function submitBusinessAssignment(
  assignmentId: string,
  payload: { submission_text: string; attachment_url?: string }
): Promise<BusinessEmployeeAssignmentSubmissionRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/assignments/${encodeURIComponent(assignmentId)}/submit/`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function gradeBusinessAssignmentSubmission(
  submissionId: string,
  payload: { score: number; feedback?: string }
): Promise<BusinessEmployeeAssignmentSubmissionRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/assignment-submissions/${encodeURIComponent(submissionId)}/grade/`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function fetchBusinessQuizzes(params?: {
  search?: string;
  course?: string;
}): Promise<BusinessQuizRecord[]> {
  const qs = new URLSearchParams();
  if (params?.search?.trim()) qs.set("search", params.search.trim());
  if (params?.course && params.course !== "all") qs.set("course", params.course);
  const query = qs.toString();
  const data = await requestJson<{ results?: BusinessQuizRecord[] }>(
    `/api/v1/organizations/workspace/quizzes/${query ? `?${query}` : ""}`
  );
  return data.results ?? [];
}

export async function createBusinessQuiz(payload: {
  course: string;
  title: string;
  description?: string;
  passing_score_pct?: number;
  time_limit_minutes?: number;
  is_published?: boolean;
}): Promise<BusinessQuizRecord> {
  return requestJson("/api/v1/organizations/workspace/quizzes/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteBusinessQuiz(quizId: string): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/quizzes/${encodeURIComponent(quizId)}/`,
    { method: "DELETE" }
  );
}

export async function submitBusinessQuiz(
  quizId: string,
  payload: { answers?: Record<string, number>; score_pct?: number }
): Promise<BusinessQuizAttemptRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/quizzes/${encodeURIComponent(quizId)}/submit/`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function fetchBusinessCertificates(): Promise<BusinessCertificateRecord[]> {
  const data = await requestJson<{ results?: BusinessCertificateRecord[] }>(
    "/api/v1/organizations/workspace/certificates/"
  );
  return data.results ?? [];
}

export async function fetchBusinessDemoDataStatus(): Promise<{ has_demo_data: boolean }> {
  return requestJson("/api/v1/organizations/workspace/demo-data/");
}

export async function seedBusinessDemoData(): Promise<{
  has_demo_data: boolean;
  summary: Record<string, number>;
}> {
  return requestJson("/api/v1/organizations/workspace/demo-data/", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function clearBusinessDemoData(): Promise<{
  has_demo_data: boolean;
  summary: Record<string, number>;
}> {
  return requestJson("/api/v1/organizations/workspace/demo-data/", {
    method: "DELETE",
  });
}

// ==============================================================================
// Bulk CSV Import, Resend Invite, Team Edit, Custom Courses & Notifications
// ==============================================================================

export async function bulkImportMembers(csvText: string): Promise<{
  created_count: number;
  skipped_count: number;
  errors: string[];
}> {
  return requestJson("/api/v1/organizations/workspace/members/bulk-import/", {
    method: "POST",
    body: JSON.stringify({ csv_text: csvText }),
  });
}

export async function resendInvitation(
  invitationId: string
): Promise<OrganizationInvitationRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/invitations/${encodeURIComponent(invitationId)}/resend/`,
    { method: "POST", body: JSON.stringify({}) }
  );
}

export async function updateTeam(
  teamId: string,
  payload: Partial<{
    name: string;
    description: string;
    lead_email: string;
    department: string | null;
    seat_limit: number | null;
  }>
): Promise<TeamRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/teams/${encodeURIComponent(teamId)}/`,
    { method: "PATCH", body: JSON.stringify(payload) }
  );
}

export interface OrganizationCustomLessonRecord {
  id: string;
  custom_course: string;
  title: string;
  content_type: "video" | "pdf" | "slide" | "quiz";
  resource_url: string;
  content_body: string;
  order_index: number;
  duration_minutes: number;
  created_at: string;
}

export interface OrganizationCustomCourseRecord {
  id: string;
  organization: string;
  created_by_email: string;
  title: string;
  description: string;
  category: string;
  level: string;
  estimated_minutes: number;
  is_published: boolean;
  lessons_count: number;
  lessons: OrganizationCustomLessonRecord[];
  created_at: string;
  updated_at: string;
}

export async function fetchCustomCourses(): Promise<OrganizationCustomCourseRecord[]> {
  const data = await requestJson<{ results?: OrganizationCustomCourseRecord[] }>(
    "/api/v1/organizations/workspace/custom-courses/"
  );
  return data.results ?? [];
}

export async function createCustomCourse(payload: {
  title: string;
  description?: string;
  category?: string;
  level?: string;
  estimated_minutes?: number;
  is_published?: boolean;
}): Promise<OrganizationCustomCourseRecord> {
  return requestJson("/api/v1/organizations/workspace/custom-courses/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteCustomCourse(courseId: string): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/custom-courses/${encodeURIComponent(courseId)}/`,
    { method: "DELETE" }
  );
}

export async function addCustomCourseLesson(
  courseId: string,
  payload: {
    title: string;
    content_type: "video" | "pdf" | "slide" | "quiz";
    resource_url?: string;
    content_body?: string;
    order_index?: number;
    duration_minutes?: number;
  }
): Promise<OrganizationCustomLessonRecord> {
  return requestJson(
    `/api/v1/organizations/workspace/custom-courses/${encodeURIComponent(courseId)}/lessons/`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function deleteCustomCourseLesson(
  courseId: string,
  lessonId: string
): Promise<void> {
  await requestJson(
    `/api/v1/organizations/workspace/custom-courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/`,
    { method: "DELETE" }
  );
}

export interface BusinessNotificationRecord {
  id: string;
  kind: "invitation" | "due_date_reminder" | "assignment" | "system";
  title: string;
  message: string;
  is_read: boolean;
  recipient_email: string;
  created_at: string;
}

export async function fetchBusinessNotifications(): Promise<BusinessNotificationRecord[]> {
  const data = await requestJson<{ results?: BusinessNotificationRecord[] }>(
    "/api/v1/organizations/workspace/notifications/"
  );
  return data.results ?? [];
}

export async function markBusinessNotificationsRead(): Promise<void> {
  await requestJson("/api/v1/organizations/workspace/notifications/", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function sendBusinessDueReminders(): Promise<{ sent_count: number }> {
  return requestJson("/api/v1/organizations/workspace/notifications/send-due-reminders/", {
    method: "POST",
    body: JSON.stringify({}),
  });
}
