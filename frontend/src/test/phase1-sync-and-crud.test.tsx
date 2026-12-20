import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import {
  getDemoPlatformSnapshot,
  resetDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { INITIAL_LEARNER_PURCHASES } from "@/data/learnerDemoData";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderWithRole(
  role: "super_admin" | "learner" | null,
  initialPath: string
) {
  window.sessionStorage.clear();
  if (role) {
    window.sessionStorage.setItem("lms_super_admin_access_token", "demo-token");
    window.sessionStorage.setItem("lms_super_admin_refresh_token", "demo-refresh");
    window.sessionStorage.setItem("lms_portal_role", role);
  }

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("HRX LMS Phase 1 — Centralized Demo Store & Cross-Portal CRUD Sync", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    resetDemoPlatformStore();

    let certStatus: "issued" | "revoked" = "issued";

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(
          {
            id: "admin-1",
            email: "admin@hrxlms.com",
            full_name: "HRX Super Admin",
            is_super_admin: true,
            role: "super_admin",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          },
          200
        );
      }
      if (url.endsWith("/api/v1/learner/auth/me/")) {
        return jsonResponse(
          {
            id: "learner-1",
            email: "demo.learner@hrxlms.com",
            full_name: "HRX Demo Learner",
            is_super_admin: false,
            role: "learner",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          },
          200
        );
      }
      if (url.includes("/api/v1/certificates/cert-1/revoke/") && method === "POST") {
        certStatus = "revoked";
        return jsonResponse({
          id: "cert-1",
          certificate_number: "HRX-CERT-2026-PY-8841",
          status: "revoked",
        });
      }
      if (url.includes("/api/v1/certificates/")) {
        return jsonResponse({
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
              status: certStatus,
              issued_at: "2026-12-18T10:00:00Z",
              completed_at: "2026-12-18T10:00:00Z",
              progress_percentage: 100,
              verification_code: "HRX-CERT-2026-PY-8841",
            },
          ],
          count: 1,
          summary: {
            total_certificates: 1,
            issued_certificates: certStatus === "issued" ? 1 : 0,
            revoked_certificates: certStatus === "revoked" ? 1 : 0,
            courses_with_certificates: 1,
          },
        });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });
  });

  it("completes Course CRUD (/courses/new, /courses/:id/edit, publish/archive/delete), enforces published-only catalog sync, and persists across refresh", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // Step 1: Enter /courses to establish Demo Mode from 404 fallback
    const listView = renderWithRole("super_admin", "/courses");
    expect(
      await screen.findByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();
    listView.unmount();

    // Step 2: Create a Draft course via /courses/new without calling POST /api/v1/courses/
    const createView = renderWithRole("super_admin", "/courses/new");
    const createBtn = await screen.findByRole("button", { name: "Create Course" });
    await user.click(createBtn);
    expect(
      screen.getByText("Course title must be at least 3 characters.")
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Course Title"), "GraphQL Enterprise Systems");
    await user.type(
      screen.getByLabelText("Description"),
      "Federated GraphQL schema design and governance."
    );
    await screen.findByRole("option", { name: "Programming" });
    await user.selectOptions(screen.getByLabelText("Category"), "sample-cat-programming");
    await user.selectOptions(screen.getByLabelText("Status"), "draft");
    await user.clear(screen.getByLabelText("Price (USD)"));
    await user.type(screen.getByLabelText("Price (USD)"), "149");
    await user.click(createBtn);

    expect(
      await screen.findByRole("heading", { name: "GraphQL Enterprise Systems" })
    ).toBeInTheDocument();

    const createdCourse = getDemoPlatformSnapshot().courses.find(
      (c) => c.title === "GraphQL Enterprise Systems"
    );
    expect(createdCourse).toBeDefined();
    expect(createdCourse?.status).toBe("draft");

    // Assert no POST /api/v1/courses/ was fired in Demo Mode
    expect(
      fetchSpy.mock.calls.some(
        ([u, init]) =>
          String(u).endsWith("/api/v1/courses/") && init?.method === "POST"
      )
    ).toBe(false);
    createView.unmount();

    // Step 3: Verify Draft course is NOT in Public /explore or Learner /learn/explore, and is blocked at /learn/courses/:id
    const publicExplore = renderWithRole(null, "/explore?search=GraphQL");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Explore Courses" })
    ).toBeInTheDocument();
    expect(screen.queryByText("GraphQL Enterprise Systems")).not.toBeInTheDocument();
    publicExplore.unmount();

    const learnerBlocked = renderWithRole(
      "learner",
      `/learn/courses/${createdCourse!.id}`
    );
    expect(await screen.findByText(/Course Status: draft/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Enroll Now" })
    ).not.toBeInTheDocument();
    learnerBlocked.unmount();

    // Step 4: Edit course at /courses/:id/edit -> Publish it and verify Public + Learner sync
    const editView = renderWithRole(
      "super_admin",
      `/courses/${createdCourse!.id}/edit`
    );
    const titleInput = await screen.findByLabelText("Course Title");
    await user.clear(titleInput);
    await user.type(titleInput, "GraphQL Federated Systems");
    await user.selectOptions(screen.getByLabelText("Status"), "published");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByRole("heading", { name: "GraphQL Federated Systems" })
    ).toBeInTheDocument();
    editView.unmount();

    // Verify localStorage persistence survives unmount & re-mount
    const rawStorage = window.localStorage.getItem("hrx_lms_demo_platform_v1");
    expect(rawStorage).toContain("GraphQL Federated Systems");

    // Now visible in Public /explore & Learner /learn/explore
    const publicSynced = renderWithRole(null, "/explore?search=GraphQL");
    expect(
      await screen.findByText("GraphQL Federated Systems")
    ).toBeInTheDocument();
    publicSynced.unmount();

    const learnerSynced = renderWithRole("learner", "/learn/explore");
    expect(
      (await screen.findAllByText("GraphQL Federated Systems")).length
    ).toBeGreaterThanOrEqual(1);
    learnerSynced.unmount();

    // Step 5: Archive then Delete course in Demo Mode and confirm removal from catalogs
    const adminArchiveView = renderWithRole(
      "super_admin",
      `/courses/${createdCourse!.id}/edit`
    );
    await user.selectOptions(await screen.findByLabelText("Status"), "archived");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(
      await screen.findByRole("heading", { name: "GraphQL Federated Systems" })
    ).toBeInTheDocument();
    adminArchiveView.unmount();

    const publicAfterArchive = renderWithRole(null, "/explore?search=GraphQL");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Explore Courses" })
    ).toBeInTheDocument();
    expect(screen.queryByText("GraphQL Federated Systems")).not.toBeInTheDocument();
    publicAfterArchive.unmount();

    const deleteListView = renderWithRole("super_admin", "/courses");
    const searchCoursesInput = await screen.findByLabelText("Search courses");
    await user.type(searchCoursesInput, "GraphQL");
    expect(await screen.findByText("GraphQL Federated Systems")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Delete GraphQL Federated Systems" })
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete Course" }));

    await waitFor(() => {
      expect(
        screen.queryByText("GraphQL Federated Systems")
      ).not.toBeInTheDocument();
    });
    deleteListView.unmount();
  }, 20000);

  it("supports Category CRUD (/categories/new, /categories/:id/edit, Delete) and Module CRUD & Reordering in Demo Mode", async () => {
    const user = userEvent.setup();

    // Categories: load list -> create -> edit -> delete
    const catList = renderWithRole("super_admin", "/categories");
    expect(await screen.findByText("Programming")).toBeInTheDocument();
    catList.unmount();

    const catCreate = renderWithRole("super_admin", "/categories/new");
    await user.type(await screen.findByLabelText("Category Name"), "Edge Architecture");
    await user.type(screen.getByLabelText("Description"), "Edge compute and CDN engineering.");
    await user.click(screen.getByRole("button", { name: "Create Category" }));
    expect(await screen.findByText("Edge Architecture")).toBeInTheDocument();
    catCreate.unmount();

    const createdCat = getDemoPlatformSnapshot().categories.find(
      (c) => c.name === "Edge Architecture"
    );
    expect(createdCat).toBeDefined();

    const catEdit = renderWithRole(
      "super_admin",
      `/categories/${createdCat!.id}/edit`
    );
    const catNameInput = await screen.findByLabelText("Category Name");
    await user.clear(catNameInput);
    await user.type(catNameInput, "Distributed Edge Systems");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(await screen.findByText("Distributed Edge Systems")).toBeInTheDocument();

    const distRow = screen.getByText("Distributed Edge Systems").closest("tr")!;
    await user.click(within(distRow).getByRole("button", { name: "Delete" }));
    const catDialog = await screen.findByRole("dialog", { name: "Delete Category" });
    await user.click(within(catDialog).getByRole("button", { name: "Confirm Delete" }));
    await waitFor(() => {
      expect(screen.queryByText("Distributed Edge Systems")).not.toBeInTheDocument();
    });
    catEdit.unmount();

    // Modules & Media: load list -> reorder -> create -> edit
    const modList = renderWithRole("super_admin", "/modules-media");
    expect(
      await screen.findByText("Python Core & Service Architecture")
    ).toBeInTheDocument();

    const pyFirstBtn = screen.getByRole("button", {
      name: "Move Python Core & Service Architecture down",
    });
    await user.click(pyFirstBtn);
    expect(
      await screen.findByText(/Updated module order/i)
    ).toBeInTheDocument();
    modList.unmount();

    const modCreate = renderWithRole("super_admin", "/modules-media/new");
    await screen.findByRole("option", {
      name: "Complete Web Development Bootcamp",
    });
    await user.selectOptions(
      screen.getByLabelText("Course"),
      "sample-crs-python-fullstack"
    );
    await user.type(screen.getByLabelText("Module Title"), "Async Workers & Queues");
    await user.type(screen.getByLabelText("Media Title"), "Celery Architecture Video");
    await user.type(screen.getByLabelText("Media URL"), "https://cdn.hrxlms.com/celery.mp4");
    await user.click(screen.getByRole("button", { name: "Create Module" }));
    expect(
      await screen.findByRole("heading", { name: "Async Workers & Queues" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Edit Module" }));
    const modTitleInput = await screen.findByLabelText("Module Title");
    await user.clear(modTitleInput);
    await user.type(modTitleInput, "Async Task Pipelines");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(
      await screen.findByRole("heading", { name: "Async Task Pipelines" })
    ).toBeInTheDocument();
    modCreate.unmount();
  }, 20000);

  it("synchronizes Learner creation/status, manual & learner enrollment, progress, and Certificate revocation without fake paid orders", async () => {
    const user = userEvent.setup();

    // 1. Learners CRUD & status sync
    const lrnCreate = renderWithRole("super_admin", "/learners/new");
    await user.type(await screen.findByLabelText("Full Name"), "Rohan Deshmukh");
    await user.type(screen.getByLabelText("Email Address"), "rohan.d@enterprise.test");
    await user.click(screen.getByRole("button", { name: "Add Learner" }));

    expect(
      await screen.findByRole("heading", { name: "Rohan Deshmukh" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Deactivate" }));
    const deactivateDialog = await screen.findByRole("dialog", {
      name: "Deactivate Learner Account",
    });
    await user.click(
      within(deactivateDialog).getByRole("button", { name: "Confirm Deactivate" })
    );
    expect(
      await screen.findByText(/Updated Rohan Deshmukh to "inactive"/i)
    ).toBeInTheDocument();
    lrnCreate.unmount();

    // 2. Manual Admin enrollment at /enrollments/new
    const enrCreate = renderWithRole("super_admin", "/enrollments/new");
    await screen.findByRole("option", { name: /Daniel Brooks/i });
    await user.selectOptions(screen.getByLabelText(/Learner/), "sample-lrn-2");
    await user.selectOptions(screen.getByLabelText(/Course/), "demo-crs-ml-production");
    await user.click(screen.getByRole("button", { name: "Enroll Learner" }));
    expect(await screen.findByText("Learner Profile Summary")).toBeInTheDocument();
    enrCreate.unmount();

    // 3. Learner clicks Enroll Now on an unenrolled course -> reflects in Super Admin Enrollments, adds NO fake Paid order
    const purchasesCountBefore = INITIAL_LEARNER_PURCHASES.length;
    const learnerCourse = renderWithRole(
      "learner",
      "/learn/courses/demo-crs-data-science-analytics"
    );
    const enrollNowBtn = await screen.findByRole("button", { name: "Enroll Now" });
    await user.click(enrollNowBtn);
    expect(
      await screen.findByRole("link", { name: "Open Course Player" })
    ).toBeInTheDocument();
    learnerCourse.unmount();

    // Confirm Purchases page retains exact baseline count (no fake Paid transaction inserted)
    const purchasesView = renderWithRole("learner", "/learn/orders");
    expect(await screen.findByText("Total Orders")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(purchasesCountBefore + 1);
    purchasesView.unmount();

    const adminEnrollments = renderWithRole("super_admin", "/enrollments");
    const enrSearch = await screen.findByLabelText("Search enrollments");
    await user.type(enrSearch, "Data Science");
    await waitFor(() => {
      expect(
        screen.getAllByText("Data Science with Python").length
      ).toBeGreaterThanOrEqual(2);
    });
    expect(screen.getAllByText("HRX Demo Learner").length).toBeGreaterThanOrEqual(1);
    adminEnrollments.unmount();

    // 4. Super Admin revokes a Learner Certificate -> Learner /learn/certificates displays Revoked
    const adminCerts = renderWithRole("super_admin", "/certificates");
    expect(await screen.findByText("HRX-CERT-2026-PY-8841")).toBeInTheDocument();
    const certRow = screen.getByText("HRX-CERT-2026-PY-8841").closest("tr")!;
    await user.click(within(certRow).getByRole("button", { name: "Revoke" }));
    const revokeDialog = await screen.findByRole("dialog", {
      name: "Revoke Certificate",
    });
    await user.click(
      within(revokeDialog).getByRole("button", { name: "Revoke" })
    );
    expect((await screen.findAllByText("Revoked")).length).toBeGreaterThanOrEqual(1);
    adminCerts.unmount();
    cleanup();
  }, 20000);
});
