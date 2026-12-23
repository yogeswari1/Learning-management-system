
import {
  authenticatedFetch,
  parseErrorMessage,
} from "@/lib/api";

const PROFILE_URL = "/api/v1/learner/auth/profile/";
const SETTINGS_URL = "/api/v1/learner/auth/settings/";

export interface LearnerProfileData {
  full_name: string;
  email: string;
  headline: string;
  location: string;
  primary_track: string;
  occupation: string;
  skills: string[];
  learning_interests: string[];
  bio: string;
  linkedin_url: string;
  github_url: string;
  profile_picture: string | null;
  profile_completion: number;
}

export interface LearnerSettingsData {
  daily_goal_minutes: number;
  weekly_hours_target: number;
  playback_speed: string | number;
  autoplay_next_lesson: boolean;
  email_digest: boolean;
  assessment_reminders: boolean;
  profile_public: boolean;
}

async function requestData<T>(
  url: string,
  method: "GET" | "PATCH",
  payload?: object| FormData,
): Promise<T> {
  const isFormData = payload instanceof FormData;

  const response = await authenticatedFetch(url, {
    method,
    ...(payload
      ? {
          body: isFormData
            ? payload
            : JSON.stringify(payload),
        }
      : {}),
  });

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Unable to save your changes."),
    );
  }

  return response.json() as Promise<T>;
}

export function fetchLearnerProfile() {
  return requestData<LearnerProfileData>(PROFILE_URL, "GET");
}

export function updateLearnerProfile(
  payload: Partial<LearnerProfileData> | FormData,
) {
  return requestData<LearnerProfileData>(PROFILE_URL, "PATCH", payload);
}

export function fetchLearnerSettings() {
  return requestData<LearnerSettingsData>(SETTINGS_URL, "GET");
}

export function updateLearnerSettings(
  payload: Partial<LearnerSettingsData>,
) {
  return requestData<LearnerSettingsData>(SETTINGS_URL, "PATCH", payload);
}
export async function changeLearnerPassword(payload: {
  current_password: string;
  new_password: string;
  confirm_password: string;
}) {
  const response = await authenticatedFetch(
    "/api/v1/learner/auth/password/change/",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );

  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, "Unable to change your password."),
    );
  }

  return response.json() as Promise<{ detail: string }>;
}