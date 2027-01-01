import {
  ApiError,
  authenticatedFetch,
  parseErrorMessage,
} from "@/lib/api";

const BASE = "/api/v1/subscriptions/assessments/";

export interface LearnerAssessmentQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface LearnerAssessmentReview {
  question_id: string;
  prompt: string;
  options: string[];
  selected_index: number | null;
  correct_index: number;
  is_correct: boolean;
}

export interface LearnerAssessmentAttempt {
  id: string;
  score_pct: number;
  correct_count: number;
  total_questions: number;
  passed: boolean;
  duration_seconds: number;
  submitted_at: string;
  review: LearnerAssessmentReview[];
}

export interface LearnerAssessment {
  id: string;
  title: string;
  description: string;
  course_id: string;
  course_title: string;
  passing_score_pct: number;
  duration_minutes: number;
  questions: LearnerAssessmentQuestion[];
  attempts: LearnerAssessmentAttempt[];
}

interface AssessmentListResponse {
  count: number;
  results: LearnerAssessment[];
}

interface AssessmentSubmitResponse {
  attempt: LearnerAssessmentAttempt;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await authenticatedFetch(endpoint, {
    ...options,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to complete the assessment request.",
    );

    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export async function fetchLearnerAssessments(
  signal?: AbortSignal,
): Promise<LearnerAssessment[]> {
  const data = await request<AssessmentListResponse>(BASE, {
    method: "GET",
    signal,
  });

  return Array.isArray(data.results) ? data.results : [];
}

export async function submitLearnerAssessment(
  assessmentId: string,
  answers: Record<string, number>,
  durationSeconds: number,
): Promise<LearnerAssessmentAttempt> {
  const data = await request<AssessmentSubmitResponse>(
    `${BASE}${assessmentId}/submit/`,
    {
      method: "POST",
      body: JSON.stringify({
        answers,
        duration_seconds: durationSeconds,
      }),
    },
  );

  return data.attempt;
}