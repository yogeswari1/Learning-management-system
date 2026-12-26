import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LearnerDemoProvider } from "@/context/LearnerDemoContext";
import { AuthContext, type AuthContextValue } from "@/context/useAuth";
import { clearTokens, setTokens } from "@/lib/auth-storage";
import { LearnerCoursePlayerPage } from "@/pages/learner/LearnerCoursePlayerPage";
import { CodingExercisesAdminPage } from "@/pages/coding-exercises/CodingExercisesAdminPage";

vi.mock("@monaco-editor/react", () => ({
  default: ({
    value,
    language,
    onChange,
  }: {
    value?: string;
    language?: string;
    onChange?: (val: string) => void;
  }) => (
    <textarea
      data-testid="mock-monaco-editor"
      data-language={language}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));

function makeAuthValue(role: "learner" | "super_admin"): AuthContextValue {
  return {
    isAuthenticated: true,
    isInitializing: false,
    switchPortal: vi.fn(),
refreshUserProfile: vi.fn(),
    portalRole: role,
    sessionNotice: null,
    user: {
      id: role === "super_admin" ? "admin-1" : "learner-1",
      email:
        role === "super_admin"
          ? "admin@hrxlms.com"
          : "demo.learner@hrxlms.com",
      full_name: role === "super_admin" ? "Super Admin" : "Demo Learner",
      is_super_admin: role === "super_admin",
      role,
      last_login: null,
      created_at: "2026-12-01T00:00:00Z",
    },
    login: vi.fn(),
    loginLearner: vi.fn(),
    logout: vi.fn(),
    clearSessionNotice: vi.fn(),
  };
}

describe("Udemy-Style Coding Exercises Integration", () => {
  afterEach(() => {
    clearTokens();
    vi.restoreAllMocks();
  });

  it("does not open coding editor automatically on course player load, and opens workspace on clicking Coding Exercise lesson", async () => {
    setTokens({
      access: "test-learner-access",
      refresh: "test-learner-refresh",
      role: "learner",
    });
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      if (url.includes("/exercises/") && url.endsWith("/exercises/")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: "ex-py-1",
                title: "Two Sum Pair Finder (Python)",
                lesson_title: "Coding Exercise: Two Sum Pair Finder",
                order_index: 6,
                description: "Read two integers and print their sum.",
                instructions: "Use input().split()",
                language: "python",
                starter_code: "a, b = map(int, input().split())\nprint(a + b)",
                difficulty: "beginner",
                time_limit_seconds: 5,
                memory_limit_kb: 128000,
                max_score: 100,
                sample_test_cases: [
                  {
                    id: "tc-1",
                    name: "Sample 1",
                    stdin: "2 3",
                    expected_output: "5",
                    order_index: 1,
                  },
                ],
                hidden_test_count: 1,
              },
            ],
            count: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/submissions/")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/submit/")) {
        return new Response(
          JSON.stringify({
            id: "sub-1",
            exercise: "ex-py-1",
            exercise_title: "Two Sum Pair Finder (Python)",
            learner_email: "demo.learner@hrxlms.com",
            course_id: "sample-crs-python-fullstack",
            language: "python",
            source_code: "print(5)",
            submission_type: "submit",
            status: "passed",
            score: 100,
            max_score: 100,
            passed_tests: 2,
            total_tests: 2,
            stdout: "5",
            stderr: "",
            compile_output: "",
            execution_time_ms: 21,
            memory_used_kb: 9400,
            test_results: [
              {
                id: "tr-1",
                test_case_name: "Sample 1",
                is_hidden: false,
                passed: true,
                status_label: "Passed",
                actual_output: "5",
                expected_output: "5",
                stderr: "",
                execution_time_ms: 20,
                memory_used_kb: 9400,
              },
              {
                id: "tr-2",
                test_case_name: "Hidden Test #1",
                is_hidden: true,
                passed: true,
                status_label: "Passed",
                actual_output: "",
                expected_output: "",
                stderr: "",
                execution_time_ms: 21,
                memory_used_kb: 9400,
              },
            ],
            created_at: "2026-12-21T10:00:00Z",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });

    render(
      <AuthContext.Provider value={makeAuthValue("learner")}>
        <LearnerDemoProvider>
          <MemoryRouter
            initialEntries={[
              "/learn/courses/sample-crs-python-fullstack/play",
            ]}
          >
            <Routes>
              <Route
                path="/learn/courses/:courseId/play"
                element={<LearnerCoursePlayerPage />}
              />
            </Routes>
          </MemoryRouter>
        </LearnerDemoProvider>
      </AuthContext.Provider>
    );

    // Enroll in the course first (if not enrolled)
    const enrollBtn = screen.queryByRole("button", { name: /Enroll Now/i });
    if (enrollBtn) {
      await user.click(enrollBtn);
    }

    // Initially opens video lesson, NOT coding editor
    expect(screen.queryByTestId("mock-monaco-editor")).not.toBeInTheDocument();

    const codingTabBtn = await screen.findByRole("button", {
      name: /Coding Exercises \(1\)/i,
    });
    await user.click(codingTabBtn);

    const codingLessonBtn = await screen.findByRole("button", {
      name: /Coding Exercise: Two Sum Pair Finder/i,
    });
    await user.click(codingLessonBtn);

    const editor = await screen.findByTestId("mock-monaco-editor");
    expect(editor).toHaveAttribute("data-language", "python");
    expect(screen.getByText("Problem Description")).toBeInTheDocument();
    expect(screen.getByText("Instructions")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Run Code/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Run Tests/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Submit Solution/i }));
    await waitFor(() => {
      expect(screen.getByText(/2\/2 Passed/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Hidden Test #1/i)).toBeInTheDocument();
  });

  it("hides Coding Exercises tab and compiler for courses without coding exercises", async () => {
    setTokens({
      access: "test-learner-access",
      refresh: "test-learner-refresh",
      role: "learner",
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ results: [], count: 0 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <AuthContext.Provider value={makeAuthValue("learner")}>
        <LearnerDemoProvider>
          <MemoryRouter
            initialEntries={[
              "/learn/courses/sample-crs-aws/play",
            ]}
          >
            <Routes>
              <Route
                path="/learn/courses/:courseId/play"
                element={<LearnerCoursePlayerPage />}
              />
            </Routes>
          </MemoryRouter>
        </LearnerDemoProvider>
      </AuthContext.Provider>
    );

    const enrollBtn = screen.queryByRole("button", { name: /Enroll Now/i });
    if (enrollBtn) {
      await userEvent.setup().click(enrollBtn);
    }

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /Coding Exercises/i })
      ).not.toBeInTheDocument();
    });
    expect(screen.queryByTestId("mock-monaco-editor")).not.toBeInTheDocument();
  });

  it("renders Super Admin Coding Exercises management page", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Not Found", { status: 404 })
    );

    render(
      <AuthContext.Provider value={makeAuthValue("super_admin")}>
        <MemoryRouter initialEntries={["/coding-exercises"]}>
          <Routes>
            <Route
              path="/coding-exercises"
              element={<CodingExercisesAdminPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(
      await screen.findByRole("heading", { name: "Coding Exercises" })
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Two Sum Pair Finder \(Python\)/i)
    ).toBeInTheDocument();
  });
});
