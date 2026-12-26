
import {
  ApiError,
  authenticatedFetch,
  parseErrorMessage,
} from "@/lib/api";

const ENDPOINT = "/api/v1/subscriptions/my-learning/";

export type MyLearningStatus = "active" | "completed";

export interface MyLearningRecord {
  id: string;
  course_id: string;
  course_title: string;
  enrollment_type?: "company_assigned" | "self_enrolled";
  course_category: string | null;
  course_status: string | null;
  description: string;
  subtitle: string;
  thumbnail_url: string | null;
  instructor_name: string;
  price: string | number;
  currency: string;
  level: string;
  duration_label: string;
  progress_percent: number;
  status: MyLearningStatus;
  enrolled_at: string;
  updated_at: string;
  source: "lms" | "legacy";
  is_subscription_eligible: boolean;
}

interface MyLearningResponse {
  count: number;
  results: MyLearningRecord[];
}

export async function fetchLearnerMyLearning(
  signal?: AbortSignal
): Promise<MyLearningRecord[]> {
  const response = await authenticatedFetch(ENDPOINT, {
    method: "GET",
    signal,
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Unable to load your enrolled courses."
    );

    throw new ApiError(response.status, message);
  }

  const data = (await response.json()) as MyLearningResponse;

  return Array.isArray(data.results) ? data.results : [];
}
