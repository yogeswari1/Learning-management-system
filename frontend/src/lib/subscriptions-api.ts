import {
  ApiError,
  authenticatedFetch,
  publicFetch,
  parseErrorMessage,
} from "@/lib/api";

const BASE = "/api/v1/subscriptions";

export type BillingInterval = "monthly" | "yearly";
export type SubscriptionStatus = "active" | "cancelled" | "expired";
export type SubscriptionPaymentStatus = "pending" | "approved" | "rejected";
export type SubscriptionPaymentMethod = "upi" | "bank_transfer";

export interface TeamPlanPricing {
  price_per_seat: string | number | null;
  currency: string;
  is_active: boolean;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  billing_interval: BillingInterval;
  price: string | number;
  currency: string;
  features: string[];
}

export interface SubscriptionRecord {
  id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  started_at: string;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  cancelled_at: string | null;
  created_at: string;
}

export interface SubscriptionPaymentRecord {
  id: string;
  learner_email: string;
  plan: SubscriptionPlan;
  amount: string | number;
  currency: string;
  payment_method: SubscriptionPaymentMethod;
  utr_number: string;
  proof_image: string | null;
  proof_image_url: string | null;
  status: SubscriptionPaymentStatus;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
}

export interface SubscriptionPaymentInstructions {
  upi_id: string;
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  branch_name: string;
  instructions: string;
}

export interface CurrentSubscriptionResponse {
  subscription: SubscriptionRecord | null;
  has_active_subscription: boolean;
}

export interface CancelSubscriptionResponse {
  message: string;
  subscription: SubscriptionRecord;
}

export interface SubmitSubscriptionPaymentResponse {
  detail: string;
  payment: SubscriptionPaymentRecord;
}

interface ListResponse<T> {
  results?: T[];
}

async function requestJson<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await authenticatedFetch(endpoint, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to complete the subscription request."
    );
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

function normalizeList<T>(data: T[] | ListResponse<T>): T[] {
  return Array.isArray(data) ? data : data.results ?? [];
}

/**
 * Fetches the global Team Plan annual per-seat price.
 * Public endpoint; does not require authentication.
 */
export async function fetchPublicTeamPlanPricing(): Promise<TeamPlanPricing> {
  const response = await publicFetch(
    "/api/v1/organizations/team-pricing/"
  );

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to load Team Plan pricing."
    );

    throw new ApiError(response.status, message);
  }

  return (await response.json()) as TeamPlanPricing;
}

/**
 * Fetches subscription plans for the public pricing page.
 * Does not require learner authentication.
 */
export async function fetchPublicSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const response = await publicFetch(`${BASE}/plans/`);

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to load subscription plans. Please try again later."
    );
    throw new ApiError(response.status, message);
  }

  const data = (await response.json()) as {
    plans: SubscriptionPlan[];
  };

  return Array.isArray(data.plans) ? data.plans : [];
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const data = await requestJson<{ plans: SubscriptionPlan[] }>(
    `${BASE}/plans/`
  );
  return data.plans;
}

export async function fetchCurrentSubscription(): Promise<CurrentSubscriptionResponse> {
  return requestJson(`${BASE}/current/`);
}

export async function fetchSubscriptionPaymentInstructions(): Promise<SubscriptionPaymentInstructions> {
  return requestJson(`${BASE}/payment-instructions/`);
}

export async function submitSubscriptionPayment(input: {
  planId: string;
  paymentMethod: SubscriptionPaymentMethod;
  utrNumber: string;
  proofImage: File;
}): Promise<SubscriptionPaymentRecord> {
  const formData = new FormData();
  formData.append("plan_id", input.planId);
  formData.append("payment_method", input.paymentMethod);
  formData.append("utr_number", input.utrNumber.trim());
  formData.append("proof_image", input.proofImage);

  const data = await requestJson<SubmitSubscriptionPaymentResponse>(
    `${BASE}/payments/submit/`,
    {
      method: "POST",
      body: formData,
    }
  );

  return data.payment;
}

export async function fetchMySubscriptionPayments(): Promise<SubscriptionPaymentRecord[]> {
  const data = await requestJson<
    SubscriptionPaymentRecord[] | ListResponse<SubscriptionPaymentRecord>
  >(`${BASE}/payments/my/`);

  return normalizeList(data);
}

export async function fetchPendingSubscriptionPayments(): Promise<SubscriptionPaymentRecord[]> {
  const data = await requestJson<
    SubscriptionPaymentRecord[] | ListResponse<SubscriptionPaymentRecord>
  >(`${BASE}/admin/payments/pending/`);

  return normalizeList(data);
}

export async function approveSubscriptionPayment(
  paymentId: string
): Promise<unknown> {
  return requestJson(
    `${BASE}/admin/payments/${paymentId}/approve/`,
    { method: "POST" }
  );
}

export async function rejectSubscriptionPayment(
  paymentId: string,
  reason: string
): Promise<unknown> {
  return requestJson(
    `${BASE}/admin/payments/${paymentId}/reject/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    }
  );
}

export async function cancelSubscription(): Promise<CancelSubscriptionResponse> {
  return requestJson(`${BASE}/cancel/`, { method: "POST" });
}

export async function fetchSubscriptionHistory(): Promise<SubscriptionRecord[]> {
  const data = await requestJson<{ history: SubscriptionRecord[] }>(
    `${BASE}/history/`
  );
  return data.history;
}

export interface LearnerLectureNote {
  id: string;
  lecture_id: string;
  timestamp_seconds: number;
  content: string;
  created_at: string;
  updated_at: string;
}

export function fetchCourseNotes(courseId: string): Promise<LearnerLectureNote[]> {
  return requestJson(`${BASE}/courses/${encodeURIComponent(courseId)}/notes/`);
}

export function createCourseNote(courseId: string, payload: {
  lecture_id: string;
  timestamp_seconds: number;
  content: string;
}): Promise<LearnerLectureNote> {
  return requestJson(`${BASE}/courses/${encodeURIComponent(courseId)}/notes/`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}

export function updateCourseNote(courseId: string, noteId: string, payload: {
  timestamp_seconds?: number;
  content?: string;
}): Promise<LearnerLectureNote> {
  return requestJson(`${BASE}/courses/${encodeURIComponent(courseId)}/notes/${encodeURIComponent(noteId)}/`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}

export async function deleteCourseNote(courseId: string, noteId: string): Promise<void> {
  const response = await authenticatedFetch(`${BASE}/courses/${encodeURIComponent(courseId)}/notes/${encodeURIComponent(noteId)}/`, {
    method: "DELETE", headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const message = await parseErrorMessage(response, "Unable to delete this note.");
    throw new ApiError(response.status, message);
  }
}

export interface LearnerCourseContentResponse {
  course: {
    id: string;
    title: string;
    subtitle: string;
    description: string;
    thumbnail_url: string;
    price: string | number;
    currency: string;
    is_subscription_eligible: boolean;
  };
  has_full_access: boolean;
  access_source:
    | "individual_enrollment"
    | "subscription"
    | "team_plan"
    | "preview_only";
  completed_lecture_ids: string[];
  completed_lessons: number;
  total_lessons: number;
  progress_percent: number;
  sections: Array<{
    id: string;
    title: string;
    order_index: number;
    lectures: Array<{
      id: string;
      title: string;
      lecture_type: string;
      video_url: string;
      duration_minutes: number;
      resource_title: string;
      resource_url: string;
      content_summary: string;
      is_free_preview: boolean;
      order_index: number;
    }>;
  }>;
}

export async function fetchLearnerCourseContent(
  courseId: string
): Promise<LearnerCourseContentResponse> {
  return requestJson(
    `${BASE}/courses/${courseId}/content/`
  );
}


export interface LessonProgressResponse {
  lecture_id?: string;
  completed?: boolean;
  completed_lecture_ids?: string[];
  completed_lessons: number;
  total_lessons: number;
  progress_percent: number;
}

export type TrackableActivityType = "lecture_started" | "video_progress";

export interface RecordLectureActivityPayload {
  activity_type: TrackableActivityType;
  watch_seconds?: number;
  progress_milestone?: 25 | 50 | 75 | 90 | 100;
}

export interface RecordLectureActivityResponse {
  id: string;
  activity_type: TrackableActivityType;
  progress_milestone: number | null;
  watch_seconds: number;
  occurred_at: string;
  recorded: boolean;
  deduplicated: boolean;
}

export async function recordLectureActivity(
  courseId: string,
  lectureId: string,
  payload: RecordLectureActivityPayload
): Promise<RecordLectureActivityResponse> {
  return requestJson(
    `${BASE}/courses/${courseId}/lectures/${lectureId}/activity/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
}

export async function markLessonComplete(
  courseId: string,
  lectureId: string
): Promise<LessonProgressResponse> {
  return requestJson(
    `${BASE}/courses/${courseId}/lectures/${lectureId}/progress/`,
    { method: "POST" }
  );
}

export async function markLessonIncomplete(
  courseId: string,
  lectureId: string
): Promise<LessonProgressResponse> {
  return requestJson(
    `${BASE}/courses/${courseId}/lectures/${lectureId}/progress/`,
    { method: "DELETE" }
  );
}

export interface LearnerCourseQuestion {
  id: string; lecture_id: string | null; lecture_title: string | null; title: string;
  question_text: string; timestamp_seconds: number; student_name: string; instructor_reply: string;
  status: string; created_at: string; is_mine: boolean;
}
export const fetchCourseQuestions = (courseId: string) =>
  requestJson<LearnerCourseQuestion[]>(`${BASE}/courses/${courseId}/questions/`);
export const createCourseQuestion = (courseId: string, data: {lecture_id:string;title:string;question_text:string;timestamp_seconds:number}) =>
  requestJson<LearnerCourseQuestion>(`${BASE}/courses/${courseId}/questions/`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
export const updateCourseQuestion = (courseId: string, id: string, data: {title:string;question_text:string}) =>
  requestJson<LearnerCourseQuestion>(`${BASE}/courses/${courseId}/questions/${id}/`, {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
export async function deleteCourseQuestion(courseId: string, id: string) {
  const response = await authenticatedFetch(`${BASE}/courses/${courseId}/questions/${id}/`, {method:"DELETE"});
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response, "Unable to delete question."));
}


export interface LearnerCourseAnnouncement {
  id: string;
  title: string;
  body: string;
  instructor_name: string;
  created_at: string;
}

export function fetchCourseAnnouncements(courseId: string): Promise<LearnerCourseAnnouncement[]> {
  return requestJson(`${BASE}/courses/${encodeURIComponent(courseId)}/announcements/`);
}



export interface CourseReviewRecord {
  id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
  is_mine: boolean;
}
export interface CourseReviewSummary {
  average_rating: number | null;
  reviews_count: number;
  distribution: Record<string, number>;
  results: CourseReviewRecord[];
  my_review: CourseReviewRecord | null;
}
export const fetchCourseReviews = (courseId: string) =>
  requestJson<CourseReviewSummary>(`${BASE}/courses/${courseId}/reviews/`);
export const createCourseReview = (courseId: string, rating: number, comment: string) =>
  requestJson<CourseReviewRecord>(`${BASE}/courses/${courseId}/reviews/`, {
    method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({rating, comment}),
  });
export const updateCourseReview = (courseId: string, reviewId: string, rating: number, comment: string) =>
  requestJson<CourseReviewRecord>(`${BASE}/courses/${courseId}/reviews/${reviewId}/`, {
    method: "PATCH", headers: {"Content-Type":"application/json"}, body: JSON.stringify({rating, comment}),
  });
export async function deleteCourseReview(courseId: string, reviewId: string) {
  const response = await authenticatedFetch(`${BASE}/courses/${courseId}/reviews/${reviewId}/`, {method:"DELETE"});
  if (!response.ok) throw new ApiError(response.status, await parseErrorMessage(response,"Unable to delete review."));
}



export interface LearnerPlaybackPosition { lecture_id: string | null; position_seconds: number }
export function fetchPlaybackPosition(
  courseId: string,
  lectureId?: string
): Promise<LearnerPlaybackPosition> {
  const query = lectureId
    ? `?lecture_id=${encodeURIComponent(lectureId)}`
    : "";

  return requestJson(
    `${BASE}/courses/${encodeURIComponent(courseId)}/playback/${query}`
  );
}

export interface LearnerLectureCaption {
  id: string;
  language_code: string;
  language_name: string;
  caption_url: string;
}

export interface LearnerLectureCaptionsResponse {
  lecture_id: string;
  captions: LearnerLectureCaption[];
}

export function fetchLectureCaptions(
  courseId: string,
  lectureId: string
): Promise<LearnerLectureCaptionsResponse> {
  return requestJson(
    `${BASE}/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}/captions/`
  );
}

export function savePlaybackPosition(courseId: string, lectureId: string, position: number): Promise<LearnerPlaybackPosition> {
  return requestJson(`${BASE}/courses/${encodeURIComponent(courseId)}/playback/`, {method: "PUT", headers: {"Content-Type": "application/json"}, body: JSON.stringify({lecture_id: lectureId, position_seconds: Math.max(0, Math.floor(position))})});
}

export interface LearnerLectureResource {
  id: string;
  title: string;
  resource_url: string;
  order_index: number;
}

export interface LearnerLectureResourcesResponse {
  lecture_id: string;
  resources: LearnerLectureResource[];
}

export function fetchLectureResources(
  courseId: string,
  lectureId: string
): Promise<LearnerLectureResourcesResponse> {
  return requestJson(
    `${BASE}/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}/resources/`
  );
}

export interface LearnerCourseCertificate {
  id: string;
  certificate_code: string;
  learner_name: string;
  course_title: string;
  course_id: string;
  status: "issued";
  progress_percent: number;
  issued_at: string;
}

export function fetchCourseCertificate(
  courseId: string
): Promise<LearnerCourseCertificate> {
  return requestJson(
    `${BASE}/courses/${encodeURIComponent(courseId)}/certificate/`
  );
}

export interface LearnerCertificatesResponse {
  count: number;
  results: LearnerCourseCertificate[];
}

export function fetchMyCertificates(): Promise<LearnerCertificatesResponse> {
  return requestJson(`${BASE}/my-certificates/`);
}


export interface PublicCertificateVerification {
  certificate_code: string;
  learner_name: string;
  course_title: string;
  issued_at: string;
  status: "issued" | "revoked";
  is_valid: boolean;
  message: string;
}

/**
 * Public certificate verification.
 * Does not require learner authentication.
 */
export async function verifyPublicCertificate(
  certificateCode: string
): Promise<PublicCertificateVerification> {
  const response = await publicFetch(
    `${BASE}/verify-certificate/${encodeURIComponent(
      certificateCode.trim()
    )}/`
  );

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to verify this certificate."
    );

    throw new ApiError(response.status, message);
  }

  return (await response.json()) as PublicCertificateVerification;
}
