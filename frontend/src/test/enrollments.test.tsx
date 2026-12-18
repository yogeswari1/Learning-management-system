import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath = "/enrollments") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const mockUser = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "superadmin@hrx-lms.test",
  full_name: "Enterprise Super Admin",
  is_super_admin: true,
  last_login: null,
  created_at: "2026-12-16T00:00:00Z",
};

const sampleCourses = [
  {
    id: "crs-1",
    title: "Enterprise Security Core",
    description: "Core security training",
    category: "Compliance",
    thumbnail_url: "",
    price: "0.00",
    currency: "USD",
    status: "published",
    updated_at: "2026-12-10T00:00:00Z",
  },
  {
    id: "crs-2",
    title: "Data Privacy Governance",
    description: "Privacy controls",
    category: "Privacy",
    thumbnail_url: "",
    price: "0.00",
    currency: "USD",
    status: "published",
    updated_at: "2026-12-11T00:00:00Z",
  },
];

const sampleLearners = [
  {
    id: "lrn-1",
    full_name: "Priya Nair",
    email: "priya.nair@acme.test",
    status: "active",
    registered_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "lrn-2",
    full_name: "Marcus Chen",
    email: "marcus.chen@acme.test",
    status: "active",
    registered_at: "2026-12-03T00:00:00Z",
  },
];

const sampleEnrollment = {
  id: "enr-101",
  learner_id: "lrn-1",
  learner_name: "Priya Nair",
  learner_email: "priya.nair@acme.test",
  learner_status: "active",
  course_id: "crs-1",
  course_title: "Enterprise Security Core",
  course_category: "Compliance",
  course_status: "published",
  enrolled_at: "2026-12-05T12:00:00Z",
  progress_percent: 65,
  status: "active",
  completed_at: null,
  cancelled_at: null,
  cancellation_reason: null,
  updated_at: "2026-12-14T08:00:00Z",
};

describe("Enrollments Management UI (Phase 7)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
  });

  it("renders unavailable state and documents expected endpoints on 404", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments");

    expect(
      await screen.findByText("Sample Data Mode Active", {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(screen.getAllByText("Ananya Sharma").length).toBeGreaterThanOrEqual(
      1
    );

    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findByText("Enrollments API Unavailable (HTTP 404)")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /GET \/api\/v1\/enrollments\/\?page=&page_size=&search=&course_id=&status=/
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/POST \/api\/v1\/enrollments\//)).toBeInTheDocument();
    expect(
      screen.getByText(/PATCH \/api\/v1\/enrollments\/:id\//)
    ).toBeInTheDocument();
  });

  it("renders empty state when zero enrollments exist and recovers from server error", async () => {
    let shouldFail = true;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/courses/")) {
        return jsonResponse({ count: 0, results: [] }, 200);
      }
      if (url.includes("/api/v1/enrollments/")) {
        if (shouldFail) {
          return jsonResponse({ detail: "Upstream timeout" }, 500);
        }
        return jsonResponse({ count: 0, results: [] }, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments");

    expect(
      await screen.findByText("Unable to Load Enrollments")
    ).toBeInTheDocument();
    expect(screen.getByText("HTTP 500")).toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(
      await screen.findByText("No enrollments recorded yet")
    ).toBeInTheDocument();
  });

  it("lists enrollments, filters by search/status/course, and paginates", async () => {
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);

      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/courses/")) {
        return jsonResponse(
          { count: sampleCourses.length, results: sampleCourses },
          200
        );
      }
      if (url.includes("/api/v1/enrollments/")) {
        const parsed = new URL(url, "http://localhost");
        const page = parsed.searchParams.get("page") ?? "1";
        const status = parsed.searchParams.get("status");
        const courseId = parsed.searchParams.get("course_id");
        const search = parsed.searchParams.get("search");

        if (status === "completed") {
          return jsonResponse(
            {
              count: 1,
              next: null,
              previous: null,
              results: [
                {
                  ...sampleEnrollment,
                  id: "enr-102",
                  learner_name: "Marcus Chen",
                  learner_email: "marcus.chen@acme.test",
                  course_id: "crs-2",
                  course_title: "Data Privacy Governance",
                  progress_percent: 100,
                  status: "completed",
                  completed_at: "2026-12-12T00:00:00Z",
                },
              ],
            },
            200
          );
        }

        if (page === "2") {
          return jsonResponse(
            {
              count: 12,
              next: null,
              previous: "/api/v1/enrollments/?page=1",
              results: [
                {
                  ...sampleEnrollment,
                  id: "enr-201",
                  learner_name: "Elena Rostova",
                  learner_email: "elena.rostova@acme.test",
                  progress_percent: 40,
                },
              ],
            },
            200
          );
        }

        if (courseId === "crs-2" || search === "Priya") {
          return jsonResponse(
            {
              count: 1,
              next: null,
              previous: null,
              results: [sampleEnrollment],
            },
            200
          );
        }

        return jsonResponse(
          {
            count: 12,
            next: "/api/v1/enrollments/?page=2",
            previous: null,
            results: [sampleEnrollment],
          },
          200
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments");

    expect(await screen.findByText("Priya Nair")).toBeInTheDocument();
    expect(screen.getByText("priya.nair@acme.test")).toBeInTheDocument();
    expect(
      screen.getByRole("cell", { name: /Enterprise Security Core/ })
    ).toBeInTheDocument();
    expect(screen.getByText("65%")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();

    // Next page
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Elena Rostova")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();

    // Status tab filter resets page and requests status=completed
    await user.click(screen.getByRole("tab", { name: "Completed" }));
    expect(await screen.findByText("Marcus Chen")).toBeInTheDocument();
    expect(
      requestedUrls.some(
        (u) => u.includes("/api/v1/enrollments/") && u.includes("status=completed")
      )
    ).toBe(true);

    // Course dropdown filter
    await user.selectOptions(
      screen.getByLabelText("Filter by course"),
      "crs-2"
    );
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) => u.includes("/api/v1/enrollments/") && u.includes("course_id=crs-2")
        )
      ).toBe(true);
    });

    // Search input
    await user.type(screen.getByLabelText("Search enrollments"), "Priya");
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) => u.includes("/api/v1/enrollments/") && u.includes("search=Priya")
        )
      ).toBe(true);
    });
  });

  it("displays enrollment details and cancels enrollment after confirmation", async () => {
    let currentEnrollment: Record<string, unknown> = { ...sampleEnrollment };
    let patchBody: Record<string, unknown> | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.endsWith("/api/v1/enrollments/enr-101/")) {
        if (method === "PATCH") {
          patchBody = JSON.parse(String(init?.body ?? "{}")) as Record<
            string,
            unknown
          >;
          currentEnrollment = {
            ...currentEnrollment,
            status: "cancelled",
            cancelled_at: "2026-12-16T12:00:00Z",
            cancellation_reason: patchBody.cancellation_reason ?? null,
          };
          return jsonResponse(currentEnrollment, 200);
        }
        return jsonResponse(currentEnrollment, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments/enr-101");

    expect(
      await screen.findByText("Learner Profile Summary")
    ).toBeInTheDocument();
    expect(screen.getByText("Priya Nair")).toBeInTheDocument();
    expect(screen.getByText("Enterprise Security Core")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "65"
    );

    await user.click(
      screen.getByRole("button", { name: "Cancel Enrollment" })
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Cancel Enrollment")
    ).toBeInTheDocument();

    await user.type(
      within(dialog).getByLabelText("Cancellation Reason (optional)"),
      "Transferred department"
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Cancel" })
    );

    await waitFor(() => {
      expect(patchBody).toEqual({
        status: "cancelled",
        cancellation_reason: "Transferred department",
      });
    });

    expect(
      await screen.findByText(/Reason: Transferred department/)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel Enrollment" })
    ).not.toBeInTheDocument();
  });

  it("manually enrolls an existing learner into an existing course", async () => {
    let createdPayload: Record<string, unknown> | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/learners/")) {
        return jsonResponse(
          { count: sampleLearners.length, results: sampleLearners },
          200
        );
      }
      if (url.includes("/api/v1/courses/")) {
        return jsonResponse(
          { count: sampleCourses.length, results: sampleCourses },
          200
        );
      }
      if (url.endsWith("/api/v1/enrollments/") && method === "POST") {
        createdPayload = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        return jsonResponse(
          {
            ...sampleEnrollment,
            id: "enr-new-1",
            learner_id: createdPayload.learner_id,
            learner_name: "Marcus Chen",
            learner_email: "marcus.chen@acme.test",
            course_id: createdPayload.course_id,
            course_title: "Data Privacy Governance",
            progress_percent: 0,
            status: createdPayload.status ?? "active",
          },
          201
        );
      }
      if (url.endsWith("/api/v1/enrollments/enr-new-1/")) {
        return jsonResponse(
          {
            ...sampleEnrollment,
            id: "enr-new-1",
            learner_id: "lrn-2",
            learner_name: "Marcus Chen",
            learner_email: "marcus.chen@acme.test",
            course_id: "crs-2",
            course_title: "Data Privacy Governance",
            progress_percent: 0,
            status: "active",
          },
          200
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments/new");

    const learnerSelect = await screen.findByLabelText(/Learner/);
    const courseSelect = await screen.findByLabelText(/Course/);

    await user.selectOptions(learnerSelect, "lrn-2");
    await user.selectOptions(courseSelect, "crs-2");
    await user.click(screen.getByRole("button", { name: "Enroll Learner" }));

    await waitFor(() => {
      expect(createdPayload).toEqual({
        learner_id: "lrn-2",
        course_id: "crs-2",
        status: "active",
      });
    });

    expect(
      await screen.findByText("Learner Profile Summary")
    ).toBeInTheDocument();
    expect(screen.getByText("Marcus Chen")).toBeInTheDocument();
    expect(screen.getByText("Data Privacy Governance")).toBeInTheDocument();
  });

  it("enrolls via Demo Mode store without hitting POST /api/v1/enrollments/ when directory endpoints return 404, and surfaces 404 POST errors on live directories", async () => {
    let postCallCount = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.endsWith("/api/v1/enrollments/") && method === "POST") {
        postCallCount += 1;
        return jsonResponse(
          { detail: "Enrollments endpoint not implemented yet." },
          404
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments/new");

    const learnerSelect = await screen.findByLabelText(/Learner/);
    const courseSelect = await screen.findByLabelText(/Course/);

    await user.selectOptions(learnerSelect, "sample-lrn-2");
    await user.selectOptions(courseSelect, "sample-crs-python-fullstack");
    await user.click(screen.getByRole("button", { name: "Enroll Learner" }));

    expect(
      await screen.findByText("Learner Profile Summary")
    ).toBeInTheDocument();
    expect(screen.getByText("Daniel Brooks")).toBeInTheDocument();
    expect(
      screen.getByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();
    expect(postCallCount).toBe(0);
  });

  it("displays 404 endpoint unavailable feedback when live directory endpoints return 200 but enrollment POST returns 404", async () => {
    let createdPayload: Record<string, unknown> | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/learners/")) {
        return jsonResponse(
          { count: sampleLearners.length, results: sampleLearners },
          200
        );
      }
      if (url.includes("/api/v1/courses/")) {
        return jsonResponse(
          { count: sampleCourses.length, results: sampleCourses },
          200
        );
      }
      if (url.endsWith("/api/v1/enrollments/") && method === "POST") {
        createdPayload = JSON.parse(String(init?.body ?? "{}")) as Record<
          string,
          unknown
        >;
        return jsonResponse(
          { detail: "Enrollments endpoint not implemented yet." },
          404
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/enrollments/new");

    const learnerSelect = await screen.findByLabelText(/Learner/);
    const courseSelect = await screen.findByLabelText(/Course/);

    await user.selectOptions(learnerSelect, "lrn-2");
    await user.selectOptions(courseSelect, "crs-2");
    await user.click(screen.getByRole("button", { name: "Enroll Learner" }));

    await waitFor(() => {
      expect(createdPayload).toEqual({
        learner_id: "lrn-2",
        course_id: "crs-2",
        status: "active",
      });
    });

    expect(
      await screen.findByText("Enrollment Endpoint Unavailable (404)")
    ).toBeInTheDocument();
  });
});
