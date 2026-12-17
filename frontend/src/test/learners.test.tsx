import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath = "/learners") {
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

const sampleLearner = {
  id: "lrn-1",
  full_name: "Priya Nair",
  email: "priya.nair@acme.test",
  phone: "+1-555-0140",
  organization: "Acme Enterprise",
  department: "Security",
  status: "active",
  registered_at: "2026-12-01T00:00:00Z",
  last_login_at: "2026-12-14T10:00:00Z",
  enrollments: [
    {
      id: "enr-10",
      course_id: "crs-1",
      course_title: "Enterprise Security Core",
      status: "active",
      progress_percent: 75,
      enrolled_at: "2026-12-02T00:00:00Z",
      completed_at: null,
    },
  ],
};

describe("Learner Management UI (Phase 6)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
  });

  it("renders unavailable state and documents missing endpoints when learners API returns 404", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/learners");

    expect(
      await screen.findByText("Sample Data Mode Active", {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(screen.getByText("Ananya Sharma")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findByText("Learners API Not Implemented (404)")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GET \/ POST \/api\/v1\/learners\//)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GET \/ PATCH \/api\/v1\/learners\/:id\//)
    ).toBeInTheDocument();
  });

  it("lists learners, applies search/status filters, paginates, and suspends/activates with confirmation", async () => {
    let currentLearner = { ...sampleLearner };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/learners/lrn-1/") && method === "PATCH") {
          const body = JSON.parse(String(init?.body ?? "{}")) as {
            status: string;
          };
          currentLearner = { ...currentLearner, status: body.status };
          return jsonResponse(currentLearner, 200);
        }
        if (url.includes("/api/v1/learners/")) {
          if (url.includes("page=2")) {
            return jsonResponse(
              {
                count: 12,
                next: null,
                previous: "/api/v1/learners/?page=1",
                results: [
                  {
                    ...sampleLearner,
                    id: "lrn-2",
                    full_name: "Rohan Verma",
                    email: "rohan.verma@acme.test",
                    status: "inactive",
                  },
                ],
              },
              200
            );
          }
          return jsonResponse(
            {
              count: 12,
              next: "/api/v1/learners/?page=2",
              previous: null,
              results: [currentLearner],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/learners");
    const user = userEvent.setup();

    expect(await screen.findByText("Priya Nair")).toBeInTheDocument();
    expect(screen.getByText("priya.nair@acme.test")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2 (12 learners)")).toBeInTheDocument();

    // Suspend learner with confirmation dialog
    await user.click(screen.getByRole("button", { name: "Suspend" }));
    const dialog = screen.getByRole("dialog", {
      name: "Suspend Learner Account",
    });
    expect(dialog).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Suspend" })
    );

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith("/api/v1/learners/lrn-1/") &&
            init?.method === "PATCH" &&
            String(init?.body).includes('"suspended"')
        )
      ).toBe(true);
    });

    // Status filter: Suspended
    await user.click(screen.getByRole("button", { name: "Suspended" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("status=suspended")
        )
      ).toBe(true);
    });

    // Search
    await user.type(screen.getByLabelText("Search learners"), "Rohan");
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).includes("search=Rohan"))
      ).toBe(true);
    });

    // Pagination Next
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Rohan Verma")).toBeInTheDocument();
  });

  it("displays learner details, enrollment history, course progress, and account activation/deactivation", async () => {
    let currentLearner = { ...sampleLearner };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/learners/lrn-1/") && method === "GET") {
          return jsonResponse(currentLearner, 200);
        }
        if (url.endsWith("/api/v1/learners/lrn-1/") && method === "PATCH") {
          const body = JSON.parse(String(init?.body ?? "{}")) as {
            status: string;
          };
          currentLearner = { ...currentLearner, status: body.status };
          return jsonResponse(currentLearner, 200);
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/learners/lrn-1");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", { name: "Priya Nair" })
    ).toBeInTheDocument();
    expect(screen.getByText("Enterprise Security Core")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Acme Enterprise · Security")).toBeInTheDocument();

    // Deactivate from details view
    await user.click(screen.getByRole("button", { name: "Deactivate" }));
    const dialog = screen.getByRole("dialog", {
      name: "Deactivate Learner Account",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Deactivate" })
    );

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith("/api/v1/learners/lrn-1/") &&
            init?.method === "PATCH" &&
            String(init?.body).includes('"inactive"')
        )
      ).toBe(true);
    });
  });

  it("validates and creates a learner manually via /learners/new", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/learners/") && method === "POST") {
          return jsonResponse(
            {
              ...sampleLearner,
              id: "lrn-new",
              full_name: "Meera Krishnan",
              email: "meera@acme.test",
            },
            201
          );
        }
        if (url.endsWith("/api/v1/learners/lrn-new/") && method === "GET") {
          return jsonResponse(
            {
              ...sampleLearner,
              id: "lrn-new",
              full_name: "Meera Krishnan",
              email: "meera@acme.test",
              enrollments: [],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/learners/new");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Add Learner" })
    );
    expect(
      screen.getByText("Full name must be at least 2 characters.")
    ).toBeInTheDocument();
    expect(screen.getByText("Email address is required.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Full Name"), "Meera Krishnan");
    await user.type(screen.getByLabelText("Email Address"), "meera@acme.test");
    await user.click(screen.getByRole("button", { name: "Add Learner" }));

    expect(
      await screen.findByRole("heading", { name: "Meera Krishnan" })
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/learners/") && init?.method === "POST"
      )
    ).toBe(true);
  });
});
