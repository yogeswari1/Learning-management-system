import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";
import {
  buildDemoInstructorDashboard,
  getDemoInstructorCourses,
} from "@/data/demoInstructorData";
import {
  getDemoInstructorData,
  updateDemoInstructorData,
} from "@/data/demoPlatformStore";

export const INSTRUCTOR_DEMO_MODE_ENABLED =
  import.meta.env.VITE_HRX_INSTRUCTOR_DEMO_MODE === "true";

export function isInstructorDemoMode(): boolean {
  return import.meta.env.VITE_HRX_INSTRUCTOR_DEMO_MODE === "true";
}

function demoTimestamp(): string {
  return new Date().toISOString();
}

function nextDemoId(prefix: string): string {
  return `demo-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export type InstructorApplicationStatus = "pending" | "approved" | "rejected";
export type InstructorProfileStatus = "active" | "suspended" | "deactivated";
export type InstructorCourseStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "published"
  | "rejected"
  | "archived";

export interface InstructorApplicationRecord {
  id: string;
  applicant_id: string;
  applicant_email: string;
  full_name: string;
  email: string;
  area_of_expertise: string;
  professional_experience: string;
  teaching_experience: string;
  biography: string;
  portfolio_url: string;
  profile_photo_name: string;
  resume_file_name: string;
  status: InstructorApplicationStatus;
  rejection_reason: string;
  reviewed_by_email: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InstructorProfileRecord {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  profile_image_url?: string;
  status: InstructorProfileStatus;
  headline: string;
  area_of_expertise: string;
  professional_experience: string;
  teaching_experience: string;
  biography: string;
  portfolio_url: string;
  payout_method: "bank_transfer" | "paypal" | "stripe_connect";
  payout_account_label: string;
  payout_currency: string;
  can_publish_directly: boolean;
  approved_at: string | null;
  status_reason: string;
  created_at: string;
  updated_at: string;
}

export interface LearnerOnboardingState {
  is_instructor: boolean;
  instructor_status: string;
  can_publish_directly: boolean;
  application: InstructorApplicationRecord | null;
  profile: InstructorProfileRecord | null;
}

export interface CourseLectureItem {
  id: string;
  section: string;
  title: string;
  lecture_type: "video" | "article" | "resource";
  video_url: string;
  duration_minutes: number;
  resource_title: string;
  resource_url: string;
  content_summary: string;
  is_free_preview: boolean;
  order_index: number;
  created_at: string;
  updated_at: string;
}

export interface CourseSectionItem {
  id: string;
  course: string;
  title: string;
  order_index: number;
  lectures: CourseLectureItem[];
}

export interface InstructorAssessmentItem {
  id: string;
  course: string;
  title: string;
  description: string;
  passing_score_pct: number;
  time_limit_minutes: number;
  questions: Array<{
    prompt: string;
    options: string[];
    correct_index: number;
  }>;
  is_published: boolean;
  created_at: string;
  attempt_count?: number;
  average_score_pct?: number;
  recent_results?: InstructorAssessmentResult[];
}

export interface InstructorAssessmentResult {
  id: string;
  learner_name: string;
  learner_email: string;
  score_pct: number;
  status: "passed" | "needs_review";
  submitted_at: string;
}

export interface InstructorAssignmentItem {
  id: string;
  course: string;
  title: string;
  description: string;
  instructions: string;
  max_marks: number;
  due_days: number;
  created_at: string;
  submissions_count?: number;
  recent_submissions?: InstructorAssignmentSubmission[];
}

export interface InstructorAssignmentSubmission {
  id: string;
  learner_name: string;
  learner_email: string;
  status: "pending_review" | "graded";
  submitted_at: string;
  marks: number | null;
  feedback: string;
}

export interface InstructorCourseRecord {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  domain: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  thumbnail_url: string;
  price: string | number;
  currency: string;
  duration_label: string;
  learning_outcomes: string[];
  status: InstructorCourseStatus;
  review_notes: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  instructor_name: string;
  instructor_email: string;
  sections: CourseSectionItem[];
  assessments: InstructorAssessmentItem[];
  assignments: InstructorAssignmentItem[];
  enrollments_count: number;
  average_rating: number | null;
  reviews_count: number;
  created_at: string;
  updated_at: string;
}

export interface InstructorCourseMutationPayload {
  title: string;
  subtitle?: string;
  description: string;
  domain: string;
  category: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  thumbnail_url?: string;
  price: number;
  duration_label?: string;
  learning_outcomes?: string[];
}

export interface InstructorStudentEnrollmentItem {
  id: string;
  course: string;
  course_title: string;
  learner_name: string;
  learner_email: string;
  progress_pct: number;
  amount_paid: string | number;
  status: "active" | "completed" | "cancelled";
  created_at: string;
}

export interface InstructorReviewItem {
  id: string;
  course: string;
  course_title: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface InstructorQuestionItem {
  id: string;
  course: string;
  course_title: string;
  student_name: string;
  student_email: string;
  question_text: string;
  instructor_reply: string;
  replied_at: string | null;
  status: "open" | "answered";
  created_at: string;
}

export interface InstructorAnnouncementItem {
  id: string;
  course: string;
  course_title: string;
  title: string;
  body: string;
  created_at: string;
}

export interface InstructorDashboardPayload {
  demo_mode?: boolean;
  kpis: {
    total_courses: number;
    published_courses: number;
    draft_courses: number;
    submitted_courses: number;
    approved_courses: number;
    rejected_courses: number;
    total_students: number;
    total_enrollments: number;
    total_revenue: number;
    average_rating: number | null;
  };
  status_summary: Record<string, number>;
  course_performance: Array<{
    id: string;
    title: string;
    status: InstructorCourseStatus;
    category: string;
    price: number;
    enrollments: number;
    revenue: number;
    average_rating: number | null;
  }>;
  recent_enrollments: InstructorStudentEnrollmentItem[];
  recent_reviews: InstructorReviewItem[];
  recent_activities?: InstructorActivityItem[];
  monthly_revenue?: InstructorMonthlyRevenueItem[];
  revenue_transactions?: InstructorRevenueTransactionItem[];
}

export interface InstructorActivityItem {
  id: string;
  learner_name: string;
  course_title: string;
  activity: string;
  created_at: string;
}

export interface InstructorMonthlyRevenueItem {
  month: string;
  revenue: number;
  enrollments: number;
}

export interface InstructorRevenueTransactionItem {
  id: string;
  course: string;
  course_title: string;
  learner_name: string;
  learner_email: string;
  amount: number;
  currency: string;
  created_at: string;
}

export interface BackendAuditLogItem {
  id: string;
  actor_email: string;
  portal: "super_admin" | "instructor" | "learner";
  action: string;
  resource_type: string;
  resource_id: string;
  summary: string;
  created_at: string;
}

let instructorAccessDeniedHandler: ((message: string) => void) | null = null;

export function setInstructorAccessDeniedHandler(
  handler: ((message: string) => void) | null
): void {
  instructorAccessDeniedHandler = handler;
}

async function parseInstructorError(
  response: Response,
  fallback: string
): Promise<string> {
  const fallbackWithStatus = `${fallback} (HTTP ${response.status})`;
  try {
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const clone = response.clone();
      const baseMessage = await parseErrorMessage(response, fallbackWithStatus);
      if (baseMessage !== fallbackWithStatus) {
        return baseMessage;
      }
      const data = (await clone.json()) as Record<string, unknown>;
      for (const [field, value] of Object.entries(data)) {
        if (Array.isArray(value) && typeof value[0] === "string" && value[0].trim()) {
          return `${field}: ${value[0]}`;
        }
        if (typeof value === "string" && value.trim()) {
          return `${field}: ${value}`;
        }
      }
    }
  } catch {
    // Ignore parse error and inspect HTTP status fallback below.
  }

  if (response.status >= 502 && response.status <= 504) {
    return `HRX LMS backend service is currently unavailable (HTTP ${response.status}).`;
  }
  return fallbackWithStatus;
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  fallbackError = "Request failed."
): Promise<T> {
  let response: Response;
  try {
    response = await authenticatedFetch(path, init);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 403 && path.startsWith("/api/v1/instructor/")) {
        instructorAccessDeniedHandler?.(err.message);
      }
      throw err;
    }
    throw new ApiError(
      0,
      "Unable to reach the HRX LMS backend server. Verify Django is running and try again."
    );
  }

  if (!response.ok) {
    const message = await parseInstructorError(response, fallbackError);
    if (response.status === 403 && path.startsWith("/api/v1/instructor/")) {
      instructorAccessDeniedHandler?.(message);
    }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/* ---------- Learner Onboarding ---------- */

export function fetchLearnerInstructorOnboarding(): Promise<LearnerOnboardingState> {
  return requestJson<LearnerOnboardingState>(
    "/api/v1/learner/instructor-onboarding/",
    { method: "GET" },
    "Failed to load instructor onboarding status"
  );
}

export function submitInstructorApplication(payload: {
  full_name: string;
  email: string;
  area_of_expertise: string;
  professional_experience: string;
  teaching_experience: string;
  biography: string;
  portfolio_url?: string;
  profile_photo_name?: string;
  resume_file_name?: string;
}): Promise<{
  is_instructor: boolean;
  instructor_status: string;
  application: InstructorApplicationRecord;
}> {
  return requestJson(
    "/api/v1/learner/instructor-onboarding/",
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to submit instructor application"
  );
}

/* ---------- Super Admin Instructor & Course Review ---------- */

export function fetchAdminInstructorApplications(
  statusFilter = "all",
  search = ""
): Promise<{ count: number; results: InstructorApplicationRecord[] }> {
  const params = new URLSearchParams();
  if (statusFilter !== "all") params.set("status", statusFilter);
  if (search.trim()) params.set("search", search.trim());
  const qs = params.toString();
  return requestJson(
    `/api/v1/admin/instructors/applications/${qs ? `?${qs}` : ""}`,
    { method: "GET" },
    "Failed to load instructor applications"
  );
}

export function approveInstructorApplication(applicationId: string): Promise<{
  application: InstructorApplicationRecord;
  profile: InstructorProfileRecord;
}> {
  return requestJson(
    `/api/v1/admin/instructors/applications/${encodeURIComponent(applicationId)}/approve/`,
    { method: "POST", body: JSON.stringify({}) },
    "Failed to approve instructor application"
  );
}

export function rejectInstructorApplication(
  applicationId: string,
  reason: string
): Promise<{ application: InstructorApplicationRecord }> {
  return requestJson(
    `/api/v1/admin/instructors/applications/${encodeURIComponent(applicationId)}/reject/`,
    { method: "POST", body: JSON.stringify({ reason }) },
    "Failed to reject instructor application"
  );
}

export function fetchAdminInstructorProfiles(): Promise<{
  count: number;
  results: InstructorProfileRecord[];
}> {
  return requestJson(
    "/api/v1/admin/instructors/profiles/",
    { method: "GET" },
    "Failed to load instructor profiles"
  );
}

export function updateInstructorProfileStatus(
  profileId: string,
  status: InstructorProfileStatus,
  reason = ""
): Promise<InstructorProfileRecord> {
  return requestJson(
    `/api/v1/admin/instructors/profiles/${encodeURIComponent(profileId)}/status/`,
    { method: "POST", body: JSON.stringify({ status, reason }) },
    "Failed to update instructor status"
  );
}

export function fetchAdminCourseReviews(): Promise<{
  count: number;
  results: InstructorCourseRecord[];
}> {
  return requestJson(
    "/api/v1/admin/course-reviews/",
    { method: "GET" },
    "Failed to load submitted instructor courses"
  );
}

export function reviewAdminCourse(
  courseId: string,
  action: "start_review" | "approve" | "publish" | "reject",
  reviewNotes = ""
): Promise<InstructorCourseRecord> {
  return requestJson(
    `/api/v1/admin/course-reviews/${encodeURIComponent(courseId)}/review/`,
    {
      method: "POST",
      body: JSON.stringify({ action, review_notes: reviewNotes }),
    },
    "Failed to review course"
  );
}

export function fetchBackendAuditLogs(): Promise<{
  count: number;
  results: BackendAuditLogItem[];
}> {
  return requestJson(
    "/api/v1/audit/",
    { method: "GET" },
    "Failed to load platform audit logs"
  );
}

/* ---------- Instructor Portal APIs ---------- */

export async function fetchInstructorDashboard(): Promise<InstructorDashboardPayload> {
  if (isInstructorDemoMode()) {
    return buildDemoInstructorDashboard(getDemoInstructorData());
  }
  const payload = await requestJson<InstructorDashboardPayload>(
    "/api/v1/instructor/dashboard/",
    { method: "GET" },
    "Failed to load instructor dashboard"
  );
  const derivedTransactions =
    payload.revenue_transactions ??
    (payload.recent_enrollments ?? []).map((item) => ({
      id: item.id,
      course: item.course,
      course_title: item.course_title,
      learner_name: item.learner_name,
      learner_email: item.learner_email,
      amount: Number(item.amount_paid) || 0,
      currency: "INR",
      created_at: item.created_at,
    }));

  return {
    ...payload,
    demo_mode: false,
    revenue_transactions: derivedTransactions,
  };
}

export function fetchInstructorProfile(): Promise<InstructorProfileRecord> {
  if (isInstructorDemoMode()) {
    return Promise.resolve(getDemoInstructorData().profile);
  }
  return requestJson(
    "/api/v1/instructor/profile/",
    { method: "GET" },
    "Failed to load instructor profile"
  );
}

export function updateInstructorProfile(
  patch: Partial<
    Pick<
      InstructorProfileRecord,
      | "headline"
      | "area_of_expertise"
      | "professional_experience"
      | "teaching_experience"
      | "biography"
      | "portfolio_url"
      | "payout_method"
      | "payout_account_label"
      | "payout_currency"
    >
  >
): Promise<InstructorProfileRecord> {
  if (isInstructorDemoMode()) {
    const updated = updateDemoInstructorData((current) => ({
      ...current,
      profile: { ...current.profile, ...patch, updated_at: demoTimestamp() },
    }));
    return Promise.resolve(updated.profile);
  }
  return requestJson(
    "/api/v1/instructor/profile/",
    { method: "PATCH", body: JSON.stringify(patch) },
    "Failed to update instructor settings"
  );
}

export function fetchInstructorCourses(): Promise<{
  count: number;
  results: InstructorCourseRecord[];
}> {
  if (isInstructorDemoMode()) {
    const data = getDemoInstructorData();
    const results = getDemoInstructorCourses(data);
    return Promise.resolve({ count: results.length, results });
  }
  return requestJson(
    "/api/v1/instructor/courses/",
    { method: "GET" },
    "Failed to load instructor courses"
  );
}

export function createInstructorCourse(
  payload: InstructorCourseMutationPayload
): Promise<InstructorCourseRecord> {
  if (isInstructorDemoMode()) {
    const now = demoTimestamp();
    const created: InstructorCourseRecord = {
      id: nextDemoId("instructor-course"),
      title: payload.title,
      subtitle: payload.subtitle ?? "",
      description: payload.description,
      domain: payload.domain,
      category: payload.category,
      level: payload.level,
      thumbnail_url: payload.thumbnail_url ?? "",
      price: payload.price,
      currency: "INR",
      duration_label: payload.duration_label ?? "Self-paced",
      learning_outcomes: payload.learning_outcomes ?? [],
      status: "draft",
      review_notes: "",
      submitted_at: null,
      reviewed_at: null,
      published_at: null,
      instructor_name: "Alex Morgan",
      instructor_email: "alex.morgan@hrx-demo.test",
      sections: [],
      assessments: [],
      assignments: [],
      enrollments_count: 0,
      average_rating: null,
      reviews_count: 0,
      created_at: now,
      updated_at: now,
    };
    updateDemoInstructorData((current) => ({
      ...current,
      courses: [created, ...current.courses],
    }));
    return Promise.resolve(created);
  }
  return requestJson(
    "/api/v1/instructor/courses/",
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to create course draft"
  );
}

export function updateInstructorCourse(
  courseId: string,
  patch: Partial<InstructorCourseMutationPayload>
): Promise<InstructorCourseRecord> {
  if (isInstructorDemoMode()) {
    const now = demoTimestamp();
    let updatedCourse: InstructorCourseRecord | undefined;
    updateDemoInstructorData((current) => ({
      ...current,
      courses: current.courses.map((course) => {
        if (course.id !== courseId) return course;
        updatedCourse = { ...course, ...patch, updated_at: now };
        return updatedCourse;
      }),
    }));
    if (!updatedCourse) throw new Error("Course was not found in Instructor Demo Mode.");
    return Promise.resolve(updatedCourse);
  }
  return requestJson(
    `/api/v1/instructor/courses/${encodeURIComponent(courseId)}/`,
    { method: "PATCH", body: JSON.stringify(patch) },
    "Failed to update course"
  );
}

export function deleteInstructorCourse(courseId: string): Promise<void> {
  if (isInstructorDemoMode()) {
    let found = false;
    updateDemoInstructorData((current) => {
      if (!current.courses.some((course) => course.id === courseId)) return current;
      found = true;
      return {
        ...current,
        courses: current.courses.filter((course) => course.id !== courseId),
      };
    });
    if (!found) throw new Error("Course was not found in Instructor Demo Mode.");
    return Promise.resolve();
  }
  return requestJson(
    `/api/v1/instructor/courses/${encodeURIComponent(courseId)}/`,
    { method: "DELETE" },
    "Failed to delete course"
  );
}

export function submitInstructorCourseForReview(
  courseId: string
): Promise<InstructorCourseRecord> {
  if (isInstructorDemoMode()) {
    const now = demoTimestamp();
    let updatedCourse: InstructorCourseRecord | undefined;
    updateDemoInstructorData((current) => ({
      ...current,
      courses: current.courses.map((course) => {
        if (course.id !== courseId) return course;
        if (course.status !== "draft" && course.status !== "rejected") {
          throw new Error(`Course in '${course.status}' status cannot be submitted again.`);
        }
        if (course.sections.length === 0) {
          throw new Error("Add at least one curriculum section before submitting for review.");
        }
        updatedCourse = {
          ...course,
          status: "submitted",
          submitted_at: now,
          review_notes: "",
          updated_at: now,
        };
        return updatedCourse;
      }),
    }));
    if (!updatedCourse) throw new Error("Course was not found in Instructor Demo Mode.");
    return Promise.resolve(updatedCourse);
  }
  return requestJson(
    `/api/v1/instructor/courses/${encodeURIComponent(courseId)}/submit/`,
    { method: "POST", body: JSON.stringify({}) },
    "Failed to submit course for review"
  );
}

export function createCourseSection(
  courseId: string,
  title: string
): Promise<CourseSectionItem> {
  if (isInstructorDemoMode()) {
    const now = demoTimestamp();
    let createdSection: CourseSectionItem | undefined;
    updateDemoInstructorData((current) => ({
      ...current,
      courses: current.courses.map((course) => {
        if (course.id !== courseId) return course;
        createdSection = {
          id: nextDemoId("section"),
          course: course.id,
          title: title.trim(),
          order_index: course.sections.length + 1,
          lectures: [],
        };
        return {
          ...course,
          sections: [...course.sections, createdSection],
          updated_at: now,
        };
      }),
    }));
    if (!createdSection) throw new Error("Course was not found in Instructor Demo Mode.");
    return Promise.resolve(createdSection);
  }
  return requestJson(
    `/api/v1/instructor/courses/${encodeURIComponent(courseId)}/sections/`,
    { method: "POST", body: JSON.stringify({ title }) },
    "Failed to add course section"
  );
}

export function deleteCourseSection(sectionId: string): Promise<void> {
  if (isInstructorDemoMode()) {
    let found = false;
    updateDemoInstructorData((current) => ({
      ...current,
      courses: current.courses.map((course) => {
        if (!course.sections.some((section) => section.id === sectionId)) {
          return course;
        }
        found = true;
        return {
          ...course,
          sections: course.sections.filter((section) => section.id !== sectionId),
        };
      }),
    }));
    if (!found) throw new Error("Course section was not found in Instructor Demo Mode.");
    return Promise.resolve();
  }
  return requestJson(
    `/api/v1/instructor/sections/${encodeURIComponent(sectionId)}/`,
    { method: "DELETE" },
    "Failed to delete course section"
  );
}

export function createCourseLecture(
  sectionId: string,
  payload: {
    title: string;
    lecture_type: "video" | "article" | "resource";
    video_url?: string;
    duration_minutes?: number;
    resource_title?: string;
    resource_url?: string;
    content_summary?: string;
    is_free_preview?: boolean;
  }
): Promise<CourseLectureItem> {
  if (isInstructorDemoMode()) {
    const now = demoTimestamp();
    let createdLecture: CourseLectureItem | undefined;
    updateDemoInstructorData((current) => ({
      ...current,
      courses: current.courses.map((course) => ({
        ...course,
        sections: course.sections.map((section) => {
          if (section.id !== sectionId) return section;
          createdLecture = {
            id: nextDemoId("lecture"),
            section: section.id,
            title: payload.title.trim(),
            lecture_type: payload.lecture_type,
            video_url: payload.video_url ?? "",
            duration_minutes: payload.duration_minutes ?? 10,
            resource_title: payload.resource_title ?? "",
            resource_url: payload.resource_url ?? "",
            content_summary: payload.content_summary ?? "",
            is_free_preview: payload.is_free_preview ?? false,
            order_index: section.lectures.length + 1,
            created_at: now,
            updated_at: now,
          };
          return {
            ...section,
            lectures: [...section.lectures, createdLecture],
          };
        }),
        updated_at: now,
      })),
    }));
    if (!createdLecture) throw new Error("Course section was not found in Instructor Demo Mode.");
    return Promise.resolve(createdLecture);
  }
  return requestJson(
    `/api/v1/instructor/sections/${encodeURIComponent(sectionId)}/lectures/`,
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to add lecture"
  );
}

export function deleteCourseLecture(lectureId: string): Promise<void> {
  if (isInstructorDemoMode()) {
    let found = false;
    updateDemoInstructorData((current) => ({
      ...current,
      courses: current.courses.map((course) => ({
        ...course,
        sections: course.sections.map((section) => {
          if (!section.lectures.some((lecture) => lecture.id === lectureId)) return section;
          found = true;
          return {
            ...section,
            lectures: section.lectures.filter((lecture) => lecture.id !== lectureId),
          };
        }),
      })),
    }));
    if (!found) throw new Error("Lecture was not found in Instructor Demo Mode.");
    return Promise.resolve();
  }
  return requestJson(
    `/api/v1/instructor/lectures/${encodeURIComponent(lectureId)}/`,
    { method: "DELETE" },
    "Failed to delete lecture"
  );
}

export function fetchInstructorAssessments(): Promise<{
  results: InstructorAssessmentItem[];
}> {
  if (isInstructorDemoMode()) {
    return Promise.resolve({ results: getDemoInstructorData().assessments });
  }
  return requestJson(
    "/api/v1/instructor/assessments/",
    { method: "GET" },
    "Failed to load assessments"
  );
}

export function createInstructorAssessment(payload: {
  course: string;
  title: string;
  description?: string;
  passing_score_pct?: number;
  time_limit_minutes?: number;
  questions?: Array<{ prompt: string; options: string[]; correct_index: number }>;
}): Promise<InstructorAssessmentItem> {
  if (isInstructorDemoMode()) {
    const created: InstructorAssessmentItem = {
      id: nextDemoId("assessment"),
      course: payload.course,
      title: payload.title.trim(),
      description: payload.description ?? "",
      passing_score_pct: payload.passing_score_pct ?? 70,
      time_limit_minutes: payload.time_limit_minutes ?? 30,
      questions: payload.questions ?? [],
      is_published: true,
      created_at: demoTimestamp(),
      attempt_count: 0,
      average_score_pct: 0,
      recent_results: [],
    };
    updateDemoInstructorData((current) => ({
      ...current,
      assessments: [created, ...current.assessments],
    }));
    return Promise.resolve(created);
  }
  return requestJson(
    "/api/v1/instructor/assessments/",
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to create assessment"
  );
}

export function fetchInstructorAssignments(): Promise<{
  results: InstructorAssignmentItem[];
}> {
  if (isInstructorDemoMode()) {
    return Promise.resolve({ results: getDemoInstructorData().assignments });
  }
  return requestJson(
    "/api/v1/instructor/assignments/",
    { method: "GET" },
    "Failed to load assignments"
  );
}

export function createInstructorAssignment(payload: {
  course: string;
  title: string;
  description?: string;
  instructions: string;
  max_marks?: number;
  due_days?: number;
}): Promise<InstructorAssignmentItem> {
  if (isInstructorDemoMode()) {
    const course = getDemoInstructorData().courses.find(
      (item) => item.id === payload.course
    );
    if (!course) throw new Error("Course was not found in Instructor Demo Mode.");
    const created: InstructorAssignmentItem = {
      id: nextDemoId("assignment"),
      course: course.id,
      title: payload.title.trim(),
      description: payload.description ?? "",
      instructions: payload.instructions,
      max_marks: payload.max_marks ?? 100,
      due_days: payload.due_days ?? 7,
      created_at: demoTimestamp(),
      submissions_count: 0,
      recent_submissions: [],
    };
    updateDemoInstructorData((current) => ({
      ...current,
      assignments: [created, ...current.assignments],
    }));
    return Promise.resolve(created);
  }
  return requestJson(
    "/api/v1/instructor/assignments/",
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to create assignment"
  );
}

export function fetchInstructorQuestions(): Promise<{
  results: InstructorQuestionItem[];
}> {
  if (isInstructorDemoMode()) {
    return Promise.resolve({ results: getDemoInstructorData().questions });
  }
  return requestJson(
    "/api/v1/instructor/questions/",
    { method: "GET" },
    "Failed to load Q&A threads"
  );
}

export function replyInstructorQuestion(
  questionId: string,
  reply: string
): Promise<InstructorQuestionItem> {
  if (isInstructorDemoMode()) {
    let updatedQuestion: InstructorQuestionItem | undefined;
    updateDemoInstructorData((current) => ({
      ...current,
      questions: current.questions.map((question) => {
        if (question.id !== questionId) return question;
        updatedQuestion = {
          ...question,
          instructor_reply: reply.trim(),
          replied_at: demoTimestamp(),
          status: "answered",
        };
        return updatedQuestion;
      }),
    }));
    if (!updatedQuestion) throw new Error("Question was not found in Instructor Demo Mode.");
    return Promise.resolve(updatedQuestion);
  }
  return requestJson(
    `/api/v1/instructor/questions/${encodeURIComponent(questionId)}/reply/`,
    { method: "POST", body: JSON.stringify({ reply }) },
    "Failed to reply to question"
  );
}

export function fetchInstructorAnnouncements(): Promise<{
  results: InstructorAnnouncementItem[];
}> {
  if (isInstructorDemoMode()) {
    return Promise.resolve({ results: getDemoInstructorData().announcements });
  }
  return requestJson(
    "/api/v1/instructor/announcements/",
    { method: "GET" },
    "Failed to load announcements"
  );
}

export function createInstructorAnnouncement(payload: {
  course: string;
  title: string;
  body: string;
}): Promise<InstructorAnnouncementItem> {
  if (isInstructorDemoMode()) {
    const course = getDemoInstructorData().courses.find(
      (item) => item.id === payload.course
    );
    if (!course) throw new Error("Course was not found in Instructor Demo Mode.");
    const created: InstructorAnnouncementItem = {
      id: nextDemoId("announcement"),
      course: course.id,
      course_title: course.title,
      title: payload.title.trim(),
      body: payload.body.trim(),
      created_at: demoTimestamp(),
    };
    updateDemoInstructorData((current) => ({
      ...current,
      announcements: [created, ...current.announcements],
    }));
    return Promise.resolve(created);
  }
  return requestJson(
    "/api/v1/instructor/announcements/",
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to publish announcement"
  );
}

export function fetchInstructorStudentsAndReviews(): Promise<{
  students: InstructorStudentEnrollmentItem[];
  reviews: InstructorReviewItem[];
}> {
  if (isInstructorDemoMode()) {
    const data = getDemoInstructorData();
    return Promise.resolve({
      students: data.students,
      reviews: data.reviews,
    });
  }
  return requestJson(
    "/api/v1/instructor/students-reviews/",
    { method: "GET" },
    "Failed to load student enrollments and reviews"
  );
}

export async function fetchPublicInstructorCourses(): Promise<
  InstructorCourseRecord[]
> {
  try {
    const base = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
    const res = await fetch(`${base}/api/v1/public/lms/courses/`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: InstructorCourseRecord[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

export interface InstructorCourseBundleCourseSummary {
  id: string;
  title: string;
  price: number;
  thumbnail_url: string;
  status: string;
}

export interface InstructorCourseBundleRecord {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  bundle_price: number;
  status: "draft" | "published";
  course_ids: string[];
  courses: InstructorCourseBundleCourseSummary[];
  courses_count: number;
  total_individual_price: number;
  discount_percentage: number;
  created_at: string;
  updated_at: string;
}

export interface InstructorCourseBundlePayload {
  title: string;
  description: string;
  thumbnail_url?: string;
  bundle_price: number;
  status?: "draft" | "published";
  course_ids: string[];
}

export async function fetchInstructorBundles(params?: {
  search?: string;
  status?: string;
}): Promise<InstructorCourseBundleRecord[]> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.status && params.status !== "all") qs.set("status", params.status);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const data = await requestJson<{ results?: InstructorCourseBundleRecord[] }>(
    `/api/v1/instructor/bundles/${query}`,
    { method: "GET" },
    "Failed to load course bundles"
  );
  return Array.isArray(data.results) ? data.results : [];
}

export async function createInstructorBundle(
  payload: InstructorCourseBundlePayload
): Promise<InstructorCourseBundleRecord> {
  return requestJson<InstructorCourseBundleRecord>(
    "/api/v1/instructor/bundles/",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    "Failed to create course bundle"
  );
}

export async function updateInstructorBundle(
  bundleId: string,
  payload: Partial<InstructorCourseBundlePayload>
): Promise<InstructorCourseBundleRecord> {
  return requestJson<InstructorCourseBundleRecord>(
    `/api/v1/instructor/bundles/${bundleId}/`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
    "Failed to update course bundle"
  );
}

export async function deleteInstructorBundle(bundleId: string): Promise<void> {
  await requestJson<void>(
    `/api/v1/instructor/bundles/${bundleId}/`,
    { method: "DELETE" },
    "Failed to delete course bundle"
  );
}

export interface InstructorPerformanceAnalyticsResponse {
  is_demo: boolean;
  updated_at: string | null;
  engagement_data: {
    summary?: {
      total_learners: number;
      active_learners: number;
      completion_rate: number;
      avg_learning_hours: number;
      lecture_engagement_rate: number;
      assignment_submission_rate: number;
      quiz_participation_rate: number;
      retention_rate: number;
    };
    weekly_trends?: Array<{
      label: string;
      active_learners: number;
      engagement_rate: number;
      hours: number;
    }>;
    monthly_trends?: Array<{
      label: string;
      active_learners: number;
      engagement_rate: number;
      hours: number;
    }>;
    course_comparison?: Array<{
      course_title: string;
      active_learners: number;
      completion_rate: number;
      avg_learning_hours: number;
      assignment_submission_rate: number;
      quiz_participation_rate: number;
    }>;
  };
  content_quality_data: {
    summary?: {
      overall_score: number;
      avg_rating: number;
      video_quality: number;
      audio_quality: number;
      course_structure: number;
      assessment_quality: number;
      lecture_completion_rate: number;
    };
    rating_distribution?: Array<{
      stars: number;
      count: number;
      percentage: number;
    }>;
    course_comparison?: Array<{
      course_title: string;
      overall_score: number;
      rating: number;
      video_quality: number;
      audio_quality: number;
      course_structure: number;
      assessment_quality: number;
      lecture_completion_rate: number;
    }>;
    recommendations?: Array<{
      title: string;
      impact: string;
      detail: string;
    }>;
  };
  traffic_conversion_data: {
    summary?: {
      total_visitors: number;
      unique_visitors: number;
      page_views: number;
      impressions: number;
      ctr: number;
      enrollments: number;
      conversion_rate: number;
    };
    traffic_sources?: Array<{
      source: string;
      percentage: number;
      visitors: number;
    }>;
    daily_trends?: Array<{ label: string; visitors: number; enrollments: number }>;
    weekly_trends?: Array<{ label: string; visitors: number; enrollments: number }>;
    monthly_trends?: Array<{ label: string; visitors: number; enrollments: number }>;
    top_courses?: Array<{
      course_title: string;
      visitors: number;
      page_views: number;
      enrollments: number;
      conversion_rate: number;
      ctr: number;
    }>;
  };
}

export async function fetchInstructorPerformanceAnalytics(): Promise<InstructorPerformanceAnalyticsResponse> {
  return requestJson<InstructorPerformanceAnalyticsResponse>(
    "/api/v1/instructor/performance-analytics/",
    { method: "GET" },
    "Failed to load performance analytics"
  );
}

export async function toggleInstructorCoursePublish(
  courseId: string,
  action: "publish" | "unpublish"
): Promise<InstructorCourseRecord> {
  return requestJson<InstructorCourseRecord>(
    `/api/v1/instructor/courses/${courseId}/publish/`,
    {
      method: "POST",
      body: JSON.stringify({ action }),
    },
    `Failed to ${action} course`
  );
}

export interface MarketInsightsCourseItem {
  id: string;
  title: string;
  instructor_name: string;
  category: string;
  price: number;
  thumbnail_url: string;
  enrollments_count: number;
  calculated_revenue: number;
  average_rating: number | null;
}

export interface MarketInsightsResponse {
  topic: string;
  matching_courses_count: number;
  total_enrollments: number;
  total_revenue: number;
  average_rating: number | null;
  top_earning_courses: MarketInsightsCourseItem[];
  monthly_revenue_trend: Array<{
    month: string;
    enrollments: number;
    revenue: number;
  }>;
}

export async function fetchInstructorMarketInsights(
  topic: string
): Promise<MarketInsightsResponse> {
  const qs = new URLSearchParams({ topic });
  return requestJson<MarketInsightsResponse>(
    `/api/v1/instructor/market-insights/?${qs.toString()}`,
    { method: "GET" },
    "Failed to load market insights"
  );
}

export interface InstructorMessageItem {
  id: string;
  sender: "learner" | "instructor";
  author: string;
  body: string;
  sent_at: string;
}

export interface InstructorMessageThreadRecord {
  id: string;
  learner_name: string;
  learner_email: string;
  course_title: string;
  unread: boolean;
  online: boolean;
  is_demo: boolean;
  messages: InstructorMessageItem[];
  updated_at: string;
}

export async function fetchInstructorMessages(): Promise<
  InstructorMessageThreadRecord[]
> {
  const data = await requestJson<{ results?: InstructorMessageThreadRecord[] }>(
    "/api/v1/instructor/messages/",
    { method: "GET" },
    "Failed to load instructor messages"
  );
  return Array.isArray(data.results) ? data.results : [];
}

export async function replyInstructorMessage(
  threadId: string,
  payload: { body?: string; mark_read?: boolean }
): Promise<InstructorMessageThreadRecord> {
  return requestJson<InstructorMessageThreadRecord>(
    `/api/v1/instructor/messages/${threadId}/reply/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    "Failed to send message"
  );
}

export interface InstructorNotificationRecord {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  target_url: string;
  is_read: boolean;
  created_at: string;
}

export async function fetchInstructorNotifications(): Promise<{
  unread_count: number;
  results: InstructorNotificationRecord[];
}> {
  return requestJson<{
    unread_count: number;
    results: InstructorNotificationRecord[];
  }>(
    "/api/v1/instructor/notifications/",
    { method: "GET" },
    "Failed to load notifications"
  );
}

export async function markInstructorNotificationsRead(payload: {
  notification_id?: string;
  mark_all?: boolean;
}): Promise<{ unread_count: number }> {
  return requestJson<{ unread_count: number }>(
    "/api/v1/instructor/notifications/mark-read/",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    "Failed to update notifications"
  );
}

