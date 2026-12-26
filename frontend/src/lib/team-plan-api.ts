import { authenticatedFetch, publicFetch } from "@/lib/api";

export const TEAM_BASE = "/api/v1/organizations";

export type OrgRole = "owner" | "admin" | "member";

export interface TeamSeatSummary {
  total_seats: number;
  active_members: number;
  pending_invitations: number;
  reserved_seats: number;
  available_seats: number;
  utilization_percent: number;
  subscription_status: string | null;
  is_subscription_active: boolean;
  organization_id?: string;
  organization_name?: string;
  my_role?: OrgRole | null;
}

export interface TeamSubscriptionSummary {
  id: string;
  seat_count: number;
  billing_interval: string;
  price_per_seat?: string | null;
  agreed_amount: string | null;
  currency: string;
  status: string;
  is_renewal?: boolean;
  renewal_of?: string | null;
  started_at: string | null;
  current_period_end: string | null;
  created_at?: string;
}

export interface TeamOrganization {
  id: string;
  name: string;
  work_email: string;
  contact_name?: string;
  phone?: string;
  industry?: string;
  status: string;
  my_role?: OrgRole | null;
  member_count: number;
  seat_summary?: TeamSeatSummary;
  team_subscription: TeamSubscriptionSummary | null;
}

export interface TeamMember {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  role: OrgRole;
  role_display: string;
  status: "invited" | "active" | "removed";
  joined_at: string | null;
  created_at: string;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: "admin" | "member" | "owner";
  role_display: string;
  status: "pending" | "accepted" | "declined" | "cancelled" | "expired";
  invited_by_name: string;
  invited_by_email: string;
  expires_at: string;
  is_expired: boolean;
  accepted_at: string | null;
  declined_at: string | null;
  cancelled_at: string | null;
  last_sent_at: string | null;
  send_count: number;
  created_at: string;
}

export interface InvitationActionResponse {
  detail: string;
  invitation: TeamInvitation;
  seat_summary: TeamSeatSummary;
  email_sent?: boolean;
  email_configured?: boolean;
  email_message?: string;
  invite_url?: string | null;
}

export interface PublicInvitationInfo {
  organization_name: string;
  role: OrgRole;
  role_display: string;
  masked_email: string;
  status: TeamInvitation["status"];
  expires_at: string;
  is_expired: boolean;
  email_matches: boolean | null;
}

export interface EligibleTeamCourse {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  level: string;
  duration_label: string;
  thumbnail_url: string;
  instructor_name: string;
  is_subscription_eligible: boolean;
}

export interface TeamCourseAssignment {
  id: string;
  course_id: string;
  course_title: string;
  course_category: string;
  membership_id: string;
  member_name: string;
  member_email: string;
  assigned_by_email: string;
  status: "active" | "revoked";
  enrollment_access_source: "individual" | "team" | "legacy_individual";
  progress_percent: number;
  completed_lessons: number;
  total_lessons: number;
  learning_status: "not_started" | "in_progress" | "completed" | "revoked";
  created_at: string;
  revoked_at: string | null;
}

export interface AdminOrganizationSummary {
  id: string;
  name: string;
  work_email: string;
  contact_name: string;
  phone: string;
  industry: string;
  status: string;
  owner_email: string;
  owner_name: string;
  team_subscription: TeamSubscriptionSummary | null;
  seat_summary: TeamSeatSummary;
  pending_invitations_count: number;
  active_course_assignments_count: number;
  pending_payment_count: number;
  has_pending_renewal: boolean;
  created_at: string;
}

export interface AdminOrganizationDetail extends AdminOrganizationSummary {
  members: TeamMember[];
  invitations: TeamInvitation[];
  course_assignments: TeamCourseAssignment[];
  subscriptions: TeamSubscriptionSummary[];
}

export interface PaginatedResult<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export async function parseTeamResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>;
      if (typeof obj.detail === "string" && obj.detail.trim()) {
        throw new Error(obj.detail);
      }
      const messages = Object.values(obj)
        .flat()
        .filter((v): v is string => typeof v === "string" && Boolean(v.trim()));
      if (messages.length > 0) {
        throw new Error(messages.join(" "));
      }
    }
    throw new Error(`Request failed (${response.status}).`);
  }
  return data as T;
}

export function extractItems<T>(data: T[] | { results?: T[] }): T[] {
  if (Array.isArray(data)) return data;
  return Array.isArray(data.results) ? data.results : [];
}

export type TeamActivityRange = "7d" | "30d" | "90d" | "custom";

export interface TeamActivitySummary {
  total_members: number;
  active_learners: number;
  inactive_learners: number;
  engagement_percentage: number;
  total_activities: number;
}

export interface TeamActivityTrendPoint {
  date: string;
  activities: number;
  active_learners: number;
}

export interface TeamActivityBreakdownItem {
  activity_type:
    | "lecture_started"
    | "video_progress"
    | "lecture_completed"
    | "course_completed"
    | "practice_attempted";
  label: string;
  count: number;
}

export interface TeamActivityTopLearner {
  membership_id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  role: OrgRole;
  activity_count: number;
  lectures_completed: number;
  courses_completed: number;
  practice_attempts: number;
  last_activity_at: string | null;
}

export interface TeamActivityLearner {
  membership_id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  role: OrgRole;
  role_display: string;
  joined_at: string | null;
  assigned_courses_count: number;
  is_active: boolean;
  activity_count: number;
  lectures_completed: number;
  courses_completed: number;
  practice_attempts: number;
  last_activity_in_period_at: string | null;
  last_activity_at: string | null;
  last_activity_type: string | null;
  last_course_title: string | null;
  last_activity_source: "event" | "lecture_progress" | null;
}

export interface TeamActivityResponse {
  organization_id: string;
  organization_name: string;
  date_range: {
    range: TeamActivityRange;
    start_date: string;
    end_date: string;
    days: number;
  };
  summary: TeamActivitySummary;
  daily_trend: TeamActivityTrendPoint[];
  activity_breakdown: TeamActivityBreakdownItem[];
  most_active_learners: TeamActivityTopLearner[];
  learners: TeamActivityLearner[];
  data_sources: {
    activity_events_count: number;
    legacy_lecture_completions_count: number;
    legacy_note: string;
    active_learner_definition: string;
  };
}

export async function fetchSeatSummary(): Promise<TeamSeatSummary> {
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/seat-summary/`);
  return parseTeamResponse<TeamSeatSummary>(res);
}


export interface TeamAdoptionStage {
  key: string;
  label: string;
  count: number;
  percentage: number;
  conversion_rate: number;
}

export interface TeamAdoptionResponse {
  organization_id: string;
  organization_name: string;
  range: "all_time";
  total_licenses: number;
  adoption_rate: number;
  not_started: number;
  pending_invitations: number;
  stages: TeamAdoptionStage[];
}

export async function fetchTeamAdoption(): Promise<TeamAdoptionResponse> {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/adoption/`
  );

  return parseTeamResponse<TeamAdoptionResponse>(res);
}

export async function fetchTeamUserActivity(params: {
  range: TeamActivityRange;
  startDate?: string;
  endDate?: string;
}): Promise<TeamActivityResponse> {
  const query = new URLSearchParams();
  query.set("range", params.range);
  if (params.range === "custom") {
    if (params.startDate) query.set("start_date", params.startDate);
    if (params.endDate) query.set("end_date", params.endDate);
  }
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/activity/?${query.toString()}`
  );
  return parseTeamResponse<TeamActivityResponse>(res);
}

export async function fetchTeamMembers(params?: {
  search?: string;
  status?: string;
  role?: string;
}): Promise<TeamMember[]> {
  const query = new URLSearchParams();
  if (params?.search?.trim()) query.set("search", params.search.trim());
  if (params?.status && params.status !== "all") query.set("status", params.status);
  if (params?.role && params.role !== "all") query.set("role", params.role);
  const qs = query.toString();
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/members/${qs ? `?${qs}` : ""}`
  );
  const data = await parseTeamResponse<TeamMember[] | PaginatedResult<TeamMember>>(res);
  return extractItems(data);
}

export async function removeTeamMember(membershipId: string) {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/members/${membershipId}/remove/`,
    { method: "POST" }
  );
  return parseTeamResponse<{
    detail: string;
    member: TeamMember;
    seat_summary: TeamSeatSummary;
  }>(res);
}

export async function fetchTeamInvitations(statusFilter = "all"): Promise<TeamInvitation[]> {
  const qs = statusFilter && statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : "";
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/invitations/${qs}`);
  const data = await parseTeamResponse<TeamInvitation[] | PaginatedResult<TeamInvitation>>(res);
  return extractItems(data);
}

export async function createTeamInvitation(payload: {
  email: string;
  role: "member" | "admin";
}): Promise<InvitationActionResponse> {
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/invitations/`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return parseTeamResponse<InvitationActionResponse>(res);
}

export async function resendTeamInvitation(invitationId: string): Promise<InvitationActionResponse> {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/invitations/${invitationId}/resend/`,
    { method: "POST" }
  );
  return parseTeamResponse<InvitationActionResponse>(res);
}

export async function cancelTeamInvitation(invitationId: string) {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/invitations/${invitationId}/cancel/`,
    { method: "POST" }
  );
  return parseTeamResponse<{
    detail: string;
    invitation: TeamInvitation;
    seat_summary: TeamSeatSummary;
  }>(res);
}

export async function fetchPublicInvitationInfo(token: string): Promise<PublicInvitationInfo> {
  const hasToken =
    typeof window !== "undefined" &&
    Boolean(window.sessionStorage.getItem("hrx_access_token") || window.localStorage.getItem("hrx_access_token"));
  const fetcher = hasToken ? authenticatedFetch : publicFetch;
  const res = await fetcher(`${TEAM_BASE}/invitations/${encodeURIComponent(token)}/`);
  return parseTeamResponse<PublicInvitationInfo>(res);
}

export async function acceptInvitation(token: string) {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/invitations/${encodeURIComponent(token)}/accept/`,
    { method: "POST" }
  );
  return parseTeamResponse<{
    detail: string;
    organization_name: string;
    membership: TeamMember;
  }>(res);
}

export async function declineInvitation(token: string) {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/invitations/${encodeURIComponent(token)}/decline/`,
    { method: "POST" }
  );
  return parseTeamResponse<{ detail: string; status: string }>(res);
}

export async function fetchEligibleTeamCourses(search = ""): Promise<EligibleTeamCourse[]> {
  const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/eligible-courses/${qs}`);
  const data = await parseTeamResponse<EligibleTeamCourse[] | PaginatedResult<EligibleTeamCourse>>(res);
  return extractItems(data);
}

export async function fetchTeamCourseAssignments(statusFilter = "all"): Promise<TeamCourseAssignment[]> {
  const qs = statusFilter && statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : "";
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/course-assignments/${qs}`);
  const data = await parseTeamResponse<TeamCourseAssignment[] | PaginatedResult<TeamCourseAssignment>>(res);
  return extractItems(data);
}


export async function fetchAllTeamCourseAssignments(
  statusFilter = "all"
): Promise<TeamCourseAssignment[]> {
  const assignments: TeamCourseAssignment[] = [];
  let page = 1;

  while (true) {
    const query = new URLSearchParams();
    query.set("page", String(page));

    if (statusFilter && statusFilter !== "all") {
      query.set("status", statusFilter);
    }

    const res = await authenticatedFetch(
      `${TEAM_BASE}/my-organization/course-assignments/?${query.toString()}`
    );

    const data = await parseTeamResponse<
      TeamCourseAssignment[] | {
        results: TeamCourseAssignment[];
        next?: string | null;
      }
    >(res);

    if (Array.isArray(data)) {
      return data;
    }

    if (!Array.isArray(data.results)) {
      throw new Error("Invalid assignment response.");
    }

    assignments.push(...data.results);

    if (!data.next) {
      return assignments;
    }

    if (data.results.length === 0) {
      throw new Error("Invalid pagination response.");
    }

    page += 1;
  }
}

export async function assignTeamCourse(payload: { membership_id: string; course_id: string }) {
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/course-assignments/`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return parseTeamResponse<{ detail: string; assignment: TeamCourseAssignment }>(res);
}

export async function revokeTeamCourse(assignmentId: string) {
  const res = await authenticatedFetch(
    `${TEAM_BASE}/my-organization/course-assignments/${assignmentId}/revoke/`,
    { method: "POST" }
  );
  return parseTeamResponse<{ detail: string; assignment: TeamCourseAssignment }>(res);
}

export async function requestTeamRenewal(payload?: {
  seat_count?: number;
  billing_interval?: "monthly" | "yearly";
}) {
  const res = await authenticatedFetch(`${TEAM_BASE}/my-organization/request-renewal/`, {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
  return parseTeamResponse<{ detail: string; subscription: TeamSubscriptionSummary }>(res);
}

export async function fetchAdminOrganizations(search = ""): Promise<AdminOrganizationSummary[]> {
  const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  const res = await authenticatedFetch(`${TEAM_BASE}/admin/organizations/${qs}`);
  const data = await parseTeamResponse<AdminOrganizationSummary[] | PaginatedResult<AdminOrganizationSummary>>(res);
  return extractItems(data);
}

export async function fetchAdminOrganizationDetail(id: string): Promise<AdminOrganizationDetail> {
  const res = await authenticatedFetch(`${TEAM_BASE}/admin/organizations/${id}/`);
  return parseTeamResponse<AdminOrganizationDetail>(res);
}
