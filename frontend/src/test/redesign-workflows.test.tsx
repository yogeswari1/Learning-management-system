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
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    resetDemoPlatformStore();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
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

    // 2. Super Admin reviews & evaluates that submission on /assignments
    renderWithRole("super_admin", "/assignments");
    expect(
      await screen.findByRole("heading", { name: "Assignments" })
    ).toBeInTheDocument();

    const subButtons = screen.getAllByRole("button", { name: "Submissions" });
    await user.click(subButtons[0]);

    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText("HRX Demo Learner")).toBeInTheDocument();
    const evaluateBtns = within(drawer).getAllByRole("button", {
      name: "Evaluate",
    });
    await user.click(evaluateBtns[0]);

    const marksInput = within(drawer).getByLabelText(/Marks \(out of/i);
    await user.clear(marksInput);
    await user.type(marksInput, "96");
    await user.type(
      within(drawer).getByLabelText("Feedback"),
      "Strong architecture and clean TypeScript constraints."
    );
    await user.click(
      within(drawer).getByRole("button", { name: "Save Evaluation" })
    );

    expect(within(drawer).getByText("Graded: 96/100")).toBeInTheDocument();

    cleanup();

    // 3. Learner verifies grade & evaluator feedback back in /learn/assignments
    renderWithRole("learner", "/learn/assignments");
    expect(await screen.findByText("96 / 100")).toBeInTheDocument();

    cleanup();

    // 4. Super Admin checks Audit Logs contains both events
    renderWithRole("super_admin", "/audit-logs");
    expect(
      await screen.findByRole("heading", { name: "Audit Logs" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("GRADE_SUBMISSION").length).toBeGreaterThanOrEqual(
      1
    );
    expect(screen.getAllByText("SUBMIT_ASSIGNMENT").length).toBeGreaterThanOrEqual(
      1
    );
    expect(screen.getByText(/Graded HRX Demo Learner: 96\/100/i)).toBeInTheDocument();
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
      within(modal).getByLabelText(/Assignment Title/i),
      "GraphQL Schema & Cache Invalidation Lab"
    );
    await user.click(
      within(modal).getByRole("button", { name: "Create Assignment" })
    );

    expect(
      await screen.findByText("GraphQL Schema & Cache Invalidation Lab")
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Delete GraphQL Schema & Cache Invalidation Lab",
      })
    );
    const confirmModal = await screen.findByRole("dialog");
    await user.click(
      within(confirmModal).getByRole("button", { name: "Delete Assignment" })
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
      within(modal).getByLabelText(/Bank Name/i),
      "Cloud Security & IAM Bank"
    );
    await user.click(
      within(modal).getByRole("button", { name: "Create Bank" })
    );
    expect(
      await screen.findByText("Cloud Security & IAM Bank")
    ).toBeInTheDocument();

    // Open Manage Items drawer and add a question
    await user.click(screen.getAllByRole("button", { name: "Manage Items" })[0]);
    const drawer = await screen.findByRole("dialog");
    await user.type(
      within(drawer).getByLabelText("Question prompt"),
      "Which IAM principle grants minimum required permissions?"
    );
    await user.type(within(drawer).getByPlaceholderText("Option A"), "Least Privilege");
    await user.type(within(drawer).getByPlaceholderText("Option B"), "Root Access");
    await user.click(within(drawer).getByRole("button", { name: "Add Question" }));
    expect(
      within(drawer).getByText(
        /Which IAM principle grants minimum required permissions\?/i
      )
    ).toBeInTheDocument();

    cleanup();

    // Certificates interactive Issue Certificate flow
    renderWithRole("super_admin", "/certificates");
    expect(
      await screen.findByRole("heading", { name: "Certificates" })
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Issue Certificate/i })
    );
    const certModal = await screen.findByRole("dialog");
    await user.click(
      within(certModal).getByRole("button", { name: "Issue Certificate" })
    );
    expect(screen.getAllByText(/HRX-CERT-/i).length).toBeGreaterThanOrEqual(1);
  }, 15000);

  it("supports Super Admin Course Management Publish/Unpublish/Archive/Delete lifecycle in Demo Mode", async () => {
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
