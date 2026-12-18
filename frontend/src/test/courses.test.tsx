import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath = "/courses") {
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

const sampleCourse = {
  id: "crs-101",
  title: "Enterprise Security Foundations",
  description: "Foundational security controls for enterprise engineering teams.",
  category: "Security",
  category_id: "cat-1",
  thumbnail_url: "https://cdn.example.com/security.png",
  price: 299,
  currency: "USD",
  status: "published",
  created_at: "2026-12-10T00:00:00Z",
  updated_at: "2026-12-12T00:00:00Z",
};

describe("Course Management UI (Phase 3)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
  });

  it("renders unavailable state and documents missing endpoint when courses API returns 404", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/courses");

    expect(
      await screen.findByText("Sample Data Mode Active", {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findByText("Course Management API Not Implemented (404)")
    ).toBeInTheDocument();
    expect(screen.getByText(/GET \/ POST \/api\/v1\/courses\//)).toBeInTheDocument();
  });

  it("lists courses, applies search/status filters, and paginates via authenticated API", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.includes("/api/v1/courses/")) {
          if (url.includes("page=2")) {
            return jsonResponse(
              {
                count: 12,
                next: null,
                previous: "/api/v1/courses/?page=1",
                results: [
                  {
                    ...sampleCourse,
                    id: "crs-102",
                    title: "Zero Trust Operations",
                    status: "draft",
                  },
                ],
              },
              200
            );
          }
          return jsonResponse(
            {
              count: 12,
              next: "/api/v1/courses/?page=2",
              previous: null,
              results: [sampleCourse],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/courses");
    const user = userEvent.setup();

    expect(
      await screen.findByText("Enterprise Security Foundations")
    ).toBeInTheDocument();
    expect(screen.getByText("$299")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2 (12 courses)")).toBeInTheDocument();

    // Filter by Draft status
    await user.click(screen.getByRole("button", { name: "Draft" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("/api/v1/courses/?page=1&page_size=10&status=draft")
        )
      ).toBe(true);
    });

    // Search query
    await user.type(screen.getByLabelText("Search courses"), "Zero Trust");
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("search=Zero+Trust")
        )
      ).toBe(true);
    });

    // Pagination Next button
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByText("Zero Trust Operations")
    ).toBeInTheDocument();
  });

  it("validates and creates a new course, then navigates to details", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/categories/")) {
          return jsonResponse(
            { results: [{ id: "cat-1", name: "Security" }] },
            200
          );
        }
        if (url.endsWith("/api/v1/courses/") && method === "POST") {
          return jsonResponse(
            {
              ...sampleCourse,
              id: "crs-new-1",
              title: "Compliance Fundamentals",
              status: "draft",
            },
            201
          );
        }
        if (url.endsWith("/api/v1/courses/crs-new-1/")) {
          return jsonResponse(
            {
              ...sampleCourse,
              id: "crs-new-1",
              title: "Compliance Fundamentals",
              status: "draft",
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/courses/new");
    const user = userEvent.setup();

    // Validation check on empty submit
    await user.click(await screen.findByRole("button", { name: "Create Course" }));
    expect(
      screen.getByText("Course title must be at least 3 characters.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Course description is required.")
    ).toBeInTheDocument();

    // Fill valid values and submit
    await user.type(
      screen.getByLabelText("Course Title"),
      "Compliance Fundamentals"
    );
    await user.type(
      screen.getByLabelText("Description"),
      "Enterprise compliance curriculum."
    );
    await user.selectOptions(screen.getByLabelText("Category"), "cat-1");
    await user.clear(screen.getByLabelText("Price (USD)"));
    await user.type(screen.getByLabelText("Price (USD)"), "199");

    await user.click(screen.getByRole("button", { name: "Create Course" }));

    expect(
      await screen.findByRole("heading", { name: "Compliance Fundamentals" })
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/courses/") && init?.method === "POST"
      )
    ).toBe(true);
  });

  it("loads course details and updates a course via Edit Course view", async () => {
    let currentCourse = { ...sampleCourse };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/categories/")) {
          return jsonResponse({ detail: "Not found" }, 404);
        }
        if (url.endsWith("/api/v1/courses/crs-101/") && method === "GET") {
          return jsonResponse(currentCourse, 200);
        }
        if (url.endsWith("/api/v1/courses/crs-101/") && method === "PATCH") {
          currentCourse = {
            ...currentCourse,
            title: "Enterprise Security Foundations v2",
            status: "archived",
          };
          return jsonResponse(currentCourse, 200);
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/courses/crs-101");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", {
        name: "Enterprise Security Foundations",
      })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Edit Course" }));

    const titleInput = await screen.findByLabelText("Course Title");
    await user.clear(titleInput);
    await user.type(titleInput, "Enterprise Security Foundations v2");
    await user.selectOptions(screen.getByLabelText("Status"), "archived");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByRole("heading", {
        name: "Enterprise Security Foundations v2",
      })
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/courses/crs-101/") &&
          init?.method === "PATCH"
      )
    ).toBe(true);
  });
});
