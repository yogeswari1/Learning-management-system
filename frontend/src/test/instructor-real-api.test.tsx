import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { clearTokens, getPortalRole, setTokens } from "@/lib/auth-storage";
import {
  createCourseLecture,
  createCourseSection,
  createInstructorAnnouncement,
  createInstructorAssessment,
  createInstructorAssignment,
  createInstructorCourse,
  deleteCourseLecture,
  deleteCourseSection,
  fetchInstructorCourses,
  fetchInstructorDashboard,
  INSTRUCTOR_DEMO_MODE_ENABLED,
  isInstructorDemoMode,
  replyInstructorQuestion,
  submitInstructorCourseForReview,
  updateInstructorCourse,
} from "@/lib/instructors-api";
import { InstructorCoursesPage } from "@/pages/instructor/InstructorCoursesPage";
import { InstructorCourseWizardPage } from "@/pages/instructor/InstructorCourseWizardPage";
import { InstructorCurriculumPage } from "@/pages/instructor/InstructorCurriculumPage";
import { InstructorDashboardPage } from "@/pages/instructor/InstructorDashboardPage";
import {
  InstructorAnnouncementsPage,
  InstructorQuestionsPage,
} from "@/pages/instructor/InstructorEngagementPages";
import {
  InstructorAssessmentsPage,
  InstructorAssignmentsPage,
} from "@/pages/instructor/InstructorOperationsPages";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Instructor Portal real Django API integration (non-demo)", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    clearTokens();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearTokens();
  });

  it("disables instructor demo mode unless VITE_HRX_INSTRUCTOR_DEMO_MODE is explicitly true", () => {
    expect(INSTRUCTOR_DEMO_MODE_ENABLED).toBe(false);
    expect(isInstructorDemoMode()).toBe(false);
  });

  it("sends Bearer JWT tokens and executes real endpoints across course, curriculum, assessment, assignment, Q&A, and announcement flows", async () => {
    setTokens({
      access: "inst-access-1",
      refresh: "inst-refresh-1",
      role: "instructor",
    });

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/api/v1/instructor/dashboard/")) {
          return jsonResponse({
            kpis: {
              total_courses: 1,
              published_courses: 0,
              draft_courses: 1,
              submitted_courses: 0,
              approved_courses: 0,
              rejected_courses: 0,
              total_students: 1,
              total_enrollments: 1,
              total_revenue: 99,
              average_rating: 5,
            },
            status_summary: { draft: 1, published: 0 },
            course_performance: [
              {
                id: "c-1",
                title: "Django Systems",
                status: "draft",
                category: "Backend",
                price: 99,
                enrollments: 1,
                revenue: 99,
                average_rating: 5,
              },
            ],
            recent_enrollments: [
              {
                id: "enr-1",
                course: "c-1",
                course_title: "Django Systems",
                learner_name: "Priya",
                learner_email: "priya@example.com",
                progress_pct: 40,
                amount_paid: "99.00",
                status: "active",
                created_at: new Date().toISOString(),
              },
            ],
            recent_reviews: [],
          });
        }
        if (url.endsWith("/api/v1/instructor/courses/")) {
          return jsonResponse({ id: "c-1", title: "Django Systems", status: "draft" }, 201);
        }
        if (url.endsWith("/api/v1/instructor/courses/c-1/")) {
          return jsonResponse({ id: "c-1", title: "Django Systems v2", status: "draft" });
        }
        if (url.endsWith("/api/v1/instructor/courses/c-1/sections/")) {
          return jsonResponse({ id: "s-1", course: "c-1", title: "Module 1", order_index: 1, lectures: [] }, 201);
        }
        if (url.endsWith("/api/v1/instructor/sections/s-1/lectures/")) {
          return jsonResponse({ id: "l-1", section: "s-1", title: "Lesson 1", lecture_type: "video" }, 201);
        }
        if (url.endsWith("/api/v1/instructor/courses/c-1/submit/")) {
          return jsonResponse({ id: "c-1", status: "submitted" });
        }
        if (url.endsWith("/api/v1/instructor/assessments/")) {
          return jsonResponse({ id: "asmt-1", title: "Quiz 1" }, 201);
        }
        if (url.endsWith("/api/v1/instructor/assignments/")) {
          return jsonResponse({ id: "asgn-1", title: "Project 1" }, 201);
        }
        if (url.endsWith("/api/v1/instructor/questions/q-1/reply/")) {
          return jsonResponse({ id: "q-1", status: "answered", instructor_reply: "Use migrations." });
        }
        if (url.endsWith("/api/v1/instructor/announcements/")) {
          return jsonResponse({ id: "ann-1", title: "Welcome" }, 201);
        }
        return new Response(null, { status: 204 });
      });

    const dash = await fetchInstructorDashboard();
    expect(dash.demo_mode).toBe(false);
    expect(dash.revenue_transactions).toHaveLength(1);
    expect(dash.revenue_transactions?.[0]?.amount).toBe(99);

    await createInstructorCourse({
      title: "Django Systems",
      description: "Production Django REST engineering",
      domain: "Development",
      category: "Backend",
      level: "Intermediate",
      price: 99,
    });
    await updateInstructorCourse("c-1", { title: "Django Systems v2" });
    await createCourseSection("c-1", "Module 1");
    await createCourseLecture("s-1", {
      title: "Lesson 1",
      lecture_type: "video",
      video_url: "https://cdn.example.com/v1.mp4",
      duration_minutes: 15,
    });
    await deleteCourseLecture("l-1");
    await deleteCourseSection("s-1");
    await submitInstructorCourseForReview("c-1");
    await createInstructorAssessment({ course: "c-1", title: "Quiz 1" });
    await createInstructorAssignment({
      course: "c-1",
      title: "Project 1",
      instructions: "Build API",
    });
    await replyInstructorQuestion("q-1", "Use migrations.");
    await createInstructorAnnouncement({
      course: "c-1",
      title: "Welcome",
      body: "Course is open.",
    });

    const authHeaders = fetchSpy.mock.calls.map(([, init]) => {
      const h = new Headers((init as RequestInit | undefined)?.headers);
      return h.get("Authorization");
    });
    expect(authHeaders.every((val) => val === "Bearer inst-access-1")).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(12);
  });

  it("refreshes expired 401 tokens, surfaces DRF field validation errors, and handles backend outages", async () => {
    setTokens({
      access: "expired-access",
      refresh: "inst-refresh-valid",
      role: "instructor",
    });

    let attempts = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/instructor/courses/")) {
        attempts += 1;
        if (attempts === 1) {
          return jsonResponse({ detail: "Token expired" }, 401);
        }
        return jsonResponse({ count: 0, results: [] });
      }
      if (url.endsWith("/api/v1/instructor/auth/refresh/")) {
        return jsonResponse({
          access: "fresh-access",
          refresh: "fresh-refresh",
        });
      }
      if (url.endsWith("/api/v1/instructor/sections/s-1/lectures/")) {
        return jsonResponse({ video_url: ["Enter a valid URL."] }, 400);
      }
      throw new TypeError("Failed to fetch");
    });

    const list = await fetchInstructorCourses();
    expect(list.results).toEqual([]);

    await expect(
      createCourseLecture("s-1", {
        title: "Broken URL",
        lecture_type: "video",
        video_url: "not-a-url",
      })
    ).rejects.toThrow("video_url: Enter a valid URL.");

    await expect(fetchInstructorDashboard()).rejects.toThrow(
      /Unable to reach the HRX LMS backend server/i
    );
  });

  it("renders real empty states across Instructor dashboard, courses, curriculum, assessments, assignments, Q&A, and announcements", async () => {
    setTokens({
      access: "inst-access-ok",
      refresh: "inst-refresh-ok",
      role: "instructor",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/instructor/dashboard/")) {
        return jsonResponse({
          kpis: {
            total_courses: 0,
            published_courses: 0,
            draft_courses: 0,
            submitted_courses: 0,
            approved_courses: 0,
            rejected_courses: 0,
            total_students: 0,
            total_enrollments: 0,
            total_revenue: 0,
            average_rating: null,
          },
          status_summary: { draft: 0, submitted: 0, under_review: 0, approved: 0, published: 0, rejected: 0 },
          course_performance: [],
          recent_enrollments: [],
          recent_reviews: [],
        });
      }
      if (url.endsWith("/api/v1/instructor/courses/")) {
        return jsonResponse({ count: 0, results: [] });
      }
      return jsonResponse({ results: [] });
    });

    render(
      <MemoryRouter initialEntries={["/instructor"]}>
        <AuthProvider>
          <Routes>
            <Route path="/instructor" element={<InstructorDashboardPage />} />
            <Route path="/instructor/courses" element={<InstructorCoursesPage />} />
            <Route path="/instructor/curriculum" element={<InstructorCurriculumPage />} />
            <Route path="/instructor/assessments" element={<InstructorAssessmentsPage />} />
            <Route path="/instructor/assignments" element={<InstructorAssignmentsPage />} />
            <Route path="/instructor/questions" element={<InstructorQuestionsPage />} />
            <Route path="/instructor/announcements" element={<InstructorAnnouncementsPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByText("No revenue transactions in this period.")
    ).toBeInTheDocument();
    expect(screen.getByText("No enrollment records yet.")).toBeInTheDocument();
    expect(screen.queryByText(/Alex Morgan/i)).not.toBeInTheDocument();
  });

  it("refreshes user profile to learner and exits /instructor immediately when a 403 indicates instructor suspension", async () => {
    setTokens({
      access: "inst-access-suspended",
      refresh: "inst-refresh-suspended",
      role: "instructor",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/instructor/auth/me/")) {
        return jsonResponse({
          id: "u-1",
          email: "demo.learner@hrxlms.com",
          full_name: "HRX Demo Learner",
          is_super_admin: false,
          role: "instructor",
          is_instructor: true,
          instructor_status: "active",
          can_publish_directly: false,
          last_login: null,
          created_at: "2026-01-01T00:00:00Z",
        });
      }
      if (url.endsWith("/api/v1/instructor/courses/") || url.endsWith("/api/v1/instructor/dashboard/")) {
        return jsonResponse(
          { detail: "Approved instructor privileges are required to access this resource." },
          403
        );
      }
      if (url.endsWith("/api/v1/auth/switch-portal/")) {
        return jsonResponse({
          access: "learner-access-2",
          refresh: "learner-refresh-2",
          portal: "learner",
          user: {
            id: "u-1",
            email: "demo.learner@hrxlms.com",
            full_name: "HRX Demo Learner",
            is_super_admin: false,
            role: "learner",
            is_instructor: false,
            instructor_status: "suspended",
            can_publish_directly: false,
            last_login: null,
            created_at: "2026-01-01T00:00:00Z",
          },
        });
      }
      return jsonResponse({}, 404);
    });

    render(
      <MemoryRouter initialEntries={["/instructor/courses"]}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute allowedRole="instructor" />}>
              <Route path="/instructor/courses" element={<InstructorCoursesPage />} />
            </Route>
            <Route path="/learn/teach" element={<div>Teach Onboarding Suspended View</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByText("Teach Onboarding Suspended View")
    ).toBeInTheDocument();
    expect(getPortalRole()).toBe("learner");
  });

  it("validates invalid price or thumbnail URL in InstructorCourseWizardPage before posting", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(
      <MemoryRouter initialEntries={["/instructor/courses/new"]}>
        <InstructorCourseWizardPage />
      </MemoryRouter>
    );

    await user.type(
      screen.getByPlaceholderText(/Enterprise React & TypeScript Architecture/i),
      "Course Validation Test"
    );
    await user.type(
      screen.getByPlaceholderText(/Describe the target audience/i),
      "Detailed description for course validation."
    );
    await user.type(screen.getByPlaceholderText("https://..."), "invalid-url");
    await user.click(screen.getByRole("button", { name: /Save as Draft/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Course thumbnail URL must start with http:\/\/ or https:\/\//i)
      ).toBeInTheDocument();
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("hides the Instructor Onboarding Application form when onboarding status API fails", async () => {
    window.sessionStorage.setItem("lms_super_admin_access_token", "demo-token");
    window.sessionStorage.setItem("lms_super_admin_refresh_token", "demo-refresh");
    window.sessionStorage.setItem("lms_portal_role", "learner");

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/learner/auth/me/")) {
        return jsonResponse({
          id: "learner-1",
          email: "demo.learner@hrxlms.com",
          full_name: "HRX Demo Learner",
          is_super_admin: false,
          role: "learner",
          is_instructor: false,
          instructor_status: "none",
          last_login: null,
          created_at: "2026-12-16T00:00:00Z",
        });
      }
      if (url.endsWith("/api/v1/learner/instructor-onboarding/")) {
        return jsonResponse({ detail: "Service unavailable" }, 503);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    render(
      <MemoryRouter initialEntries={["/learn/teach"]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Service unavailable/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Instructor Onboarding Application")
    ).not.toBeInTheDocument();
  });
});
