import { ApiError, authenticatedFetch, parseErrorMessage } from "@/lib/api";

export const CODING_EXERCISES_ADMIN_ENDPOINT =
  "/api/v1/coding-exercises/admin/exercises/";
export const CODING_MAPPINGS_ADMIN_ENDPOINT =
  "/api/v1/coding-exercises/admin/mappings/";
export const CODING_SUBMISSIONS_ADMIN_ENDPOINT =
  "/api/v1/coding-exercises/admin/submissions/";

export type CodingLanguage =
  | "python"
  | "javascript"
  | "java"
  | "typescript"
  | "cpp"
  | "c"
  | "go";

export type ExerciseDifficulty = "beginner" | "intermediate" | "advanced";
export type ExerciseStatus = "draft" | "published" | "archived";

export type SubmissionStatus =
  | "pending"
  | "passed"
  | "partial"
  | "failed"
  | "compile_error"
  | "runtime_error"
  | "time_limit_exceeded"
  | "execution_error";

export interface SampleTestCase {
  id: string;
  name: string;
  stdin: string;
  expected_output: string;
  order_index: number;
}

export interface AdminTestCase extends SampleTestCase {
  exercise: string;
  is_hidden: boolean;
  weight: number;
}

export interface CourseExerciseMappingRecord {
  id: string;
  exercise: string;
  exercise_title?: string;
  exercise_language?: CodingLanguage;
  exercise_status?: ExerciseStatus;
  course_id: string;
  course_title: string;
  lesson_title: string;
  order_index: number;
  is_required: boolean;
  is_published: boolean;
}

export interface AdminCodingExerciseRecord {
  id: string;
  title: string;
  description: string;
  instructions: string;
  language: CodingLanguage;
  starter_code: string;
  solution_code: string;
  difficulty: ExerciseDifficulty;
  time_limit_seconds: number;
  memory_limit_kb: number;
  max_score: number;
  status: ExerciseStatus;
  sample_test_count: number;
  hidden_test_count: number;
  test_cases: AdminTestCase[];
  course_mappings: CourseExerciseMappingRecord[];
  created_at: string;
  updated_at: string;
}

export interface LearnerCodingExerciseRecord {
  id: string;
  title: string;
  lesson_title: string;
  order_index: number;
  description: string;
  instructions: string;
  language: CodingLanguage;
  starter_code: string;
  difficulty: ExerciseDifficulty;
  time_limit_seconds: number;
  memory_limit_kb: number;
  max_score: number;
  sample_test_cases: SampleTestCase[];
  hidden_test_count: number;
}

export interface RunCodeResponse {
  status_id: number;
  status_description: string;
  stdout: string;
  stderr: string;
  compile_output: string;
  execution_time_ms: number | null;
  memory_used_kb: number | null;
}

export interface TestCaseExecutionResult {
  id?: string;
  test_case_name: string;
  is_hidden: boolean;
  passed: boolean;
  status_label: string;
  actual_output: string;
  expected_output: string;
  stderr: string;
  execution_time_ms: number | null;
  memory_used_kb: number | null;
}

export interface RunTestsResponse {
  status: SubmissionStatus;
  score: number;
  max_score: number;
  passed_tests: number;
  total_tests: number;
  stdout: string;
  stderr: string;
  compile_output: string;
  execution_time_ms: number | null;
  memory_used_kb: number | null;
  test_results: TestCaseExecutionResult[];
}

export interface CodingSubmissionRecord extends RunTestsResponse {
  id: string;
  exercise: string;
  exercise_title: string;
  learner_email: string;
  course_id: string;
  language: CodingLanguage;
  source_code: string;
  submission_type: "run" | "sample_test" | "submit";
  created_at: string;
}

export interface AdminExercisePayload {
  title: string;
  description: string;
  instructions: string;
  language: CodingLanguage;
  starter_code: string;
  solution_code?: string;
  difficulty: ExerciseDifficulty;
  time_limit_seconds?: number;
  memory_limit_kb?: number;
  max_score?: number;
  status: ExerciseStatus;
}

export interface AdminTestCasePayload {
  name: string;
  stdin: string;
  expected_output: string;
  is_hidden: boolean;
  weight?: number;
  order_index?: number;
}

export interface AdminMappingPayload {
  exercise: string;
  course_id: string;
  course_title: string;
  lesson_title: string;
  order_index: number;
  is_required?: boolean;
  is_published: boolean;
}

export const CODING_LANGUAGE_META: Record<
  CodingLanguage,
  { label: string; monacoId: string; defaultStarter: string }
> = {
  python: {
    label: "Python 3",
    monacoId: "python",
    defaultStarter:
      "# Read input from stdin and print the result\ndata = input().strip()\nprint(data)\n",
  },
  javascript: {
    label: "JavaScript (Node.js)",
    monacoId: "javascript",
    defaultStarter:
      "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim();\nconsole.log(input);\n",
  },
  java: {
    label: "Java",
    monacoId: "java",
    defaultStarter:
      "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        if (sc.hasNextLine()) {\n            System.out.println(sc.nextLine());\n        }\n    }\n}\n",
  },
  typescript: {
    label: "TypeScript",
    monacoId: "typescript",
    defaultStarter:
      "const greet = (name: string): string => `Hello, ${name}`;\nconsole.log(greet('Learner'));\n",
  },
  cpp: {
    label: "C++",
    monacoId: "cpp",
    defaultStarter:
      "#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n",
  },
  c: {
    label: "C",
    monacoId: "c",
    defaultStarter:
      "#include <stdio.h>\n\nint main() {\n    return 0;\n}\n",
  },
  go: {
    label: "Go",
    monacoId: "go",
    defaultStarter:
      'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello")\n}\n',
  },
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await authenticatedFetch(url, {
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

// Super Admin APIs
export async function fetchAdminCodingExercises(params?: {
  search?: string;
  language?: string;
  status?: string;
}): Promise<AdminCodingExerciseRecord[]> {
  const searchParams = new URLSearchParams();
  if (params?.search?.trim()) searchParams.set("search", params.search.trim());
  if (params?.language && params.language !== "all") {
    searchParams.set("language", params.language);
  }
  if (params?.status && params.status !== "all") {
    searchParams.set("status", params.status);
  }
  const qs = searchParams.toString();
  const data = await requestJson<
    AdminCodingExerciseRecord[] | { results?: AdminCodingExerciseRecord[] }
  >(`${CODING_EXERCISES_ADMIN_ENDPOINT}${qs ? `?${qs}` : ""}`);
  return Array.isArray(data) ? data : (data.results ?? []);
}

export async function createAdminCodingExercise(
  payload: AdminExercisePayload
): Promise<AdminCodingExerciseRecord> {
  return requestJson<AdminCodingExerciseRecord>(CODING_EXERCISES_ADMIN_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCodingExercise(
  exerciseId: string,
  payload: Partial<AdminExercisePayload>
): Promise<AdminCodingExerciseRecord> {
  return requestJson<AdminCodingExerciseRecord>(
    `${CODING_EXERCISES_ADMIN_ENDPOINT}${encodeURIComponent(exerciseId)}/`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteAdminCodingExercise(
  exerciseId: string
): Promise<void> {
  await requestJson<void>(
    `${CODING_EXERCISES_ADMIN_ENDPOINT}${encodeURIComponent(exerciseId)}/`,
    { method: "DELETE" }
  );
}

export async function createAdminTestCase(
  exerciseId: string,
  payload: AdminTestCasePayload
): Promise<AdminTestCase> {
  return requestJson<AdminTestCase>(
    `${CODING_EXERCISES_ADMIN_ENDPOINT}${encodeURIComponent(exerciseId)}/test-cases/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteAdminTestCase(testCaseId: string): Promise<void> {
  await requestJson<void>(
    `/api/v1/coding-exercises/admin/test-cases/${encodeURIComponent(testCaseId)}/`,
    { method: "DELETE" }
  );
}

export async function createAdminCourseMapping(
  payload: AdminMappingPayload
): Promise<CourseExerciseMappingRecord> {
  return requestJson<CourseExerciseMappingRecord>(CODING_MAPPINGS_ADMIN_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCourseMapping(
  mappingId: string
): Promise<void> {
  await requestJson<void>(
    `${CODING_MAPPINGS_ADMIN_ENDPOINT}${encodeURIComponent(mappingId)}/`,
    { method: "DELETE" }
  );
}

// Learner APIs
export async function enrollLearnerCodingAccess(courseId: string): Promise<void> {
  await requestJson<unknown>(
    `/api/v1/coding-exercises/learner/courses/${encodeURIComponent(courseId)}/enroll/`,
    { method: "POST", body: JSON.stringify({}) }
  );
}

export async function fetchLearnerCourseExercises(
  courseId: string
): Promise<LearnerCodingExerciseRecord[]> {
  const data = await requestJson<{ results?: LearnerCodingExerciseRecord[] }>(
    `/api/v1/coding-exercises/learner/courses/${encodeURIComponent(courseId)}/exercises/`
  );
  return data.results ?? [];
}

export async function runLearnerExerciseCode(
  courseId: string,
  exerciseId: string,
  payload: { source_code: string; stdin?: string }
): Promise<RunCodeResponse> {
  return requestJson<RunCodeResponse>(
    `/api/v1/coding-exercises/learner/courses/${encodeURIComponent(courseId)}/exercises/${encodeURIComponent(exerciseId)}/run/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function runLearnerExerciseTests(
  courseId: string,
  exerciseId: string,
  payload: { source_code: string }
): Promise<RunTestsResponse> {
  return requestJson<RunTestsResponse>(
    `/api/v1/coding-exercises/learner/courses/${encodeURIComponent(courseId)}/exercises/${encodeURIComponent(exerciseId)}/test/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function submitLearnerExerciseSolution(
  courseId: string,
  exerciseId: string,
  payload: { source_code: string }
): Promise<CodingSubmissionRecord> {
  return requestJson<CodingSubmissionRecord>(
    `/api/v1/coding-exercises/learner/courses/${encodeURIComponent(courseId)}/exercises/${encodeURIComponent(exerciseId)}/submit/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchLearnerExerciseSubmissions(
  courseId: string,
  exerciseId: string
): Promise<CodingSubmissionRecord[]> {
  const data = await requestJson<
    CodingSubmissionRecord[] | { results?: CodingSubmissionRecord[] }
  >(
    `/api/v1/coding-exercises/learner/courses/${encodeURIComponent(courseId)}/exercises/${encodeURIComponent(exerciseId)}/submissions/`
  );
  return Array.isArray(data) ? data : (data.results ?? []);
}
