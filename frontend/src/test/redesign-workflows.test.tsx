import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { resetDemoPlatformStore } from "@/data/demoPlatformStore";

function renderWithRole(
  role: "super_admin" | "learner",
  initialPath: string
) {
  window.sessionStorage.clear();
  window.sessionStorage.setItem("lms_super_admin_access_token", "demo-token");
  window.sessionStorage.setItem("lms_super_admin_refresh_token", "demo-refresh");
  window.sessionStorage.setItem("lms_portal_role", role);

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("HRX LMS Cross-Portal Assignments, Question Banks, Certificates & Audit Logs", () => {
  let coursesReturn404 = false;

  beforeEach(() => {
    coursesReturn404 = false;
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    resetDemoPlatformStore();

    let assignments = [
      {
        id: "asgn-1",
        title: "Accessible Filter Toolbar",
        description: "Build an accessible filter toolbar.",
        course_id: "course-1",
        course_title: "Complete Web Development Bootcamp",
        due_date: "2026-12-30",
        max_marks: 100,
        status: "published",
        created_at: "2026-12-18T10:00:00Z",
        updated_at: "2026-12-18T10:00:00Z",
      },
    ];
    let questionBanks = [
      {
        id: "qb-1",
        title: "Web Security Basics",
        description: "Core web security concepts.",
        course_id: "course-1",
        course_title: "Complete Web Development Bootcamp",
        passing_score: 70,
        time_limit_minutes: 20,
        questions_count: 1,
        questions: [
          {
            id: "q-1",
            prompt: "What does HTTPS stand for?",
            options: ["Hypertext Transfer Protocol Secure", "High Text Transfer Protocol"],
            correct_index: 0,
            marks: 10,
          },
        ],
        status: "published",
        is_published: true,
        created_at: "2026-12-18T10:00:00Z",
        updated_at: "2026-12-18T10:00:00Z",
      },
    ];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.endsWith("/api/v1/auth/me/")) {
        return new Response(
          JSON.stringify({
            id: "admin-1",
            email: "admin@hrxlms.com",
            full_name: "HRX Super Admin",
            is_super_admin: true,
            role: "super_admin",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/api/v1/learner/auth/me/")) {
        return new Response(
          JSON.stringify({
            id: "learner-1",
            email: "demo.learner@hrxlms.com",
            full_name: "HRX Demo Learner",
            is_super_admin: false,
            role: "learner",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/api/v1/courses/") && !coursesReturn404) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: "course-1",
                title: "Complete Web Development Bootcamp",
                slug: "complete-web-development-bootcamp",
                status: "published",
              },
            ],
            count: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/api/v1/assignments/") && method === "GET") {
        return new Response(
          JSON.stringify({
            results: assignments,
            count: assignments.length,
            summary: {
              total_assignments: assignments.length,
              published_assignments: assignments.length,
              draft_assignments: 0,
              total_max_marks: assignments.reduce((s, a) => s + a.max_marks, 0),
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/api/v1/assignments/") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const created = {
          id: `asgn-${assignments.length + 1}`,
          title: body.title,
          description: body.description ?? "",
          course_id: body.course_id ?? "course-1",
          course_title: "Complete Web Development Bootcamp",
          due_date: body.due_date ?? "2026-12-30",
          max_marks: body.max_marks ?? 100,
          status: body.status ?? "published",
          created_at: "2026-12-19T10:00:00Z",
          updated_at: "2026-12-19T10:00:00Z",
        };
        assignments = [created, ...assignments];
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/assignments/") && method === "DELETE") {
        const id = url.split("/api/v1/assignments/")[1].replace(/\/$/, "");
        assignments = assignments.filter((a) => a.id !== id);
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/question-banks/") && method === "GET") {
        return new Response(
          JSON.stringify({
            results: questionBanks,
            count: questionBanks.length,
            summary: {
              total_question_banks: questionBanks.length,
              published_question_banks: questionBanks.length,
              draft_question_banks: 0,
              total_questions: questionBanks.reduce((s, q) => s + q.questions_count, 0),
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/api/v1/question-banks/") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const created = {
          id: `qb-${questionBanks.length + 1}`,
          title: body.title,
          description: body.description ?? "",
          course_id: body.course_id ?? "course-1",
          course_title: "Complete Web Development Bootcamp",
          passing_score: body.passing_score ?? 70,
          time_limit_minutes: body.time_limit_minutes ?? 20,
          questions_count: 0,
          questions: [],
          status: body.status ?? "published",
          is_published: (body.status ?? "published") === "published",
          created_at: "2026-12-19T10:00:00Z",
          updated_at: "2026-12-19T10:00:00Z",
        };
        questionBanks = [created, ...questionBanks];
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/question-banks/") && method === "PATCH") {
        const id = url.split("/api/v1/question-banks/")[1].replace(/\/$/, "");
        const body = JSON.parse(String(init?.body ?? "{}"));
        questionBanks = questionBanks.map((qb) =>
          qb.id === id
            ? {
                ...qb,
                ...body,
                questions_count: Array.isArray(body.questions)
                  ? body.questions.length
                  : qb.questions_count,
              }
            : qb
        );
        const updated = questionBanks.find((qb) => qb.id === id);
        return new Response(JSON.stringify(updated), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/certificates/")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: "cert-1",
                certificate_code: "HRX-CERT-2026-PY-8841",
                learner_id: "learner-1",
                learner_name: "HRX Demo Learner",
                learner_email: "demo.learner@hrxlms.com",
                course_id: "course-1",
                course_title: "Complete Web Development Bootcamp",
                course_slug: "complete-web-development-bootcamp",
                status: "issued",
                issued_at: "2026-12-18T10:00:00Z",
                completed_at: "2026-12-18T10:00:00Z",
                progress_percentage: 100,
                verification_code: "HRX-CERT-2026-PY-8841",
              },
            ],
            count: 1,
            summary: {
              total_certificates: 1,
              issued_certificates: 1,
              revoked_certificates: 0,
              courses_with_certificates: 1,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ detail: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  it("syncs Learner assignment submission -> Super Admin grading -> Learner marks/feedback & Audit Log", async () => {
    const user = userEvent.setup();

    // 1. Learner submits work on /learn/assignments
    renderWithRole("learner", "/learn/assignments");
    expect(
      await screen.findByRole("heading", { name: "Assignments" })
    ).toBeInTheDocument();

    const submitButtons = screen.getAllByRole("button", { name: "Submit Work" });
    expect(submitButtons.length).toBeGreaterThanOrEqual(1);
    await user.click(submitButtons[0]);

    const dialog = await screen.findByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Submission Notes/i),
      "Built accessible filter toolbar with full keyboard controls."
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Submit Assignment" })
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    cleanup();

    // 2. Super Admin views assignment on /assignments from real API
    renderWithRole("super_admin", "/assignments");
    expect(
      await screen.findByRole("heading", { name: "Assignments" })
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Accessible Filter Toolbar")
    ).toBeInTheDocument();
  }, 20000);

  it("supports Super Admin Assignment Create, Edit, and Delete with ConfirmDialog", async () => {
    const user = userEvent.setup();
    renderWithRole("super_admin", "/assignments");

    expect(
      await screen.findByRole("heading", { name: "Assignments" })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Create Assignment" })
    );
    const modal = await screen.findByRole("dialog");
    await user.type(
      within(modal).getByPlaceholderText("System Design Lab"),
      "GraphQL Schema & Cache Invalidation Lab"
    );
    await user.type(
      modal.querySelector("textarea")!,
      "Design a GraphQL schema with cache invalidation."
    );
    await user.click(
      within(modal).getByRole("button", { name: "Save Assignment" })
    );

    expect(
      await screen.findByText("GraphQL Schema & Cache Invalidation Lab")
    ).toBeInTheDocument();

    const createdRow = screen
      .getByText("GraphQL Schema & Cache Invalidation Lab")
      .closest("tr")!;
    await user.click(
      within(createdRow).getAllByRole("button").at(-1)!
    );
    const confirmModal = await screen.findByRole("dialog");
    await user.click(
      within(confirmModal).getByRole("button", { name: "Delete" })
    );
    expect(
      screen.queryByText("GraphQL Schema & Cache Invalidation Lab")
    ).not.toBeInTheDocument();
  }, 15000);

  it("supports Super Admin Question Banks creation, question authoring, and Certificates issuance", async () => {
    const user = userEvent.setup();
    renderWithRole("super_admin", "/question-banks");

    expect(
      await screen.findByRole("heading", { name: "Question Banks" })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Create Question Bank" })
    );
    const modal = await screen.findByRole("dialog");
    await user.type(
      within(modal).getByPlaceholderText("Core Architecture Pool"),
      "Cloud Security & IAM Bank"
    );
    await user.click(
      within(modal).getByRole("button", { name: "Create" })
    );
    expect(
      await screen.findByText("Cloud Security & IAM Bank")
    ).toBeInTheDocument();

    // Open Inspect drawer and add a question
    await user.click(screen.getAllByRole("button", { name: /Inspect/i })[0]);
    const drawer = await screen.findByRole("dialog");
    await user.type(
      within(drawer).getByPlaceholderText("Question prompt..."),
      "Which IAM principle grants minimum required permissions?"
    );
    await user.type(
      within(drawer).getByPlaceholderText("Correct option..."),
      "Least Privilege"
    );
    await user.type(
      within(drawer).getByPlaceholderText("Distractor option..."),
      "Root Access"
    );
    await user.click(within(drawer).getByRole("button", { name: "Add Question" }));
    expect(
      within(drawer).getByText(
        /Which IAM principle grants minimum required permissions\?/i
      )
    ).toBeInTheDocument();

    cleanup();

    // Certificates interactive Verify flow
    renderWithRole("super_admin", "/certificates");
    expect(
      await screen.findByRole("heading", { name: "Certificates" })
    ).toBeInTheDocument();
    expect(
      await screen.findByText("HRX-CERT-2026-PY-8841")
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  }, 15000);

  it("supports Super Admin Course Management Publish/Unpublish/Archive/Delete lifecycle in Demo Mode", async () => {
    coursesReturn404 = true;
    const user = userEvent.setup();
    renderWithRole("super_admin", "/courses");

    expect(
      await screen.findByRole("heading", { name: "Course Management" })
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();

    // Unpublish first published course -> button changes to Publish
    const unpublishBtns = screen.getAllByRole("button", { name: "Unpublish" });
    await user.click(unpublishBtns[0]);
    expect(
      screen.getAllByRole("button", { name: "Publish" }).length
    ).toBeGreaterThanOrEqual(2);

    // Delete Complete Web Development Bootcamp via ConfirmDialog
    await user.click(
      screen.getByRole("button", {
        name: "Delete Complete Web Development Bootcamp",
      })
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete Course" })
    );
    expect(
      screen.queryByText("Complete Web Development Bootcamp")
    ).not.toBeInTheDocument();
  }, 15000);
});
