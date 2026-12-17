import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath = "/categories") {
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

const sampleCategory = {
  id: "cat-1",
  name: "Cloud Security",
  slug: "cloud-security",
  description: "Enterprise cloud governance and threat defense courses.",
  course_count: 6,
  status: "active",
  created_at: "2026-12-10T00:00:00Z",
  updated_at: "2026-12-12T00:00:00Z",
};

describe("Categories Management UI (Phase 4)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
  });

  it("renders unavailable state and documents missing endpoints when categories API returns 404", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/categories");

    expect(
      await screen.findByText("Sample Data Mode Active", {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(screen.getByText("Programming")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findByText("Categories API Not Implemented (404)")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GET \/ POST \/api\/v1\/categories\//)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GET \/ PATCH \/ DELETE \/api\/v1\/categories\/:id\//)
    ).toBeInTheDocument();
  });

  it("lists categories, applies search/status filters, and paginates", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.includes("/api/v1/categories/")) {
          if (url.includes("page=2")) {
            return jsonResponse(
              {
                count: 12,
                next: null,
                previous: "/api/v1/categories/?page=1",
                results: [
                  {
                    ...sampleCategory,
                    id: "cat-2",
                    name: "Compliance Ops",
                    slug: "compliance-ops",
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
              next: "/api/v1/categories/?page=2",
              previous: null,
              results: [sampleCategory],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/categories");
    const user = userEvent.setup();

    expect(await screen.findByText("Cloud Security")).toBeInTheDocument();
    expect(screen.getByText("cloud-security")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2 (12 categories)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Inactive" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes(
            "/api/v1/categories/?page=1&page_size=10&status=inactive"
          )
        )
      ).toBe(true);
    });

    await user.type(screen.getByLabelText("Search categories"), "Compliance");
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("search=Compliance")
        )
      ).toBe(true);
    });

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Compliance Ops")).toBeInTheDocument();
  });

  it("validates and creates a new category with auto-generated slug", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/categories/") && method === "POST") {
          return jsonResponse(
            {
              ...sampleCategory,
              id: "cat-new",
              name: "Data Governance",
              slug: "data-governance",
            },
            201
          );
        }
        if (url.includes("/api/v1/categories/") && method === "GET") {
          return jsonResponse(
            {
              count: 1,
              next: null,
              previous: null,
              results: [
                {
                  ...sampleCategory,
                  id: "cat-new",
                  name: "Data Governance",
                  slug: "data-governance",
                },
              ],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/categories/new");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Create Category" })
    );
    expect(
      screen.getByText("Category name must be at least 2 characters.")
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Category Name"),
      "Data Governance"
    );
    expect(screen.getByLabelText("Slug")).toHaveValue("data-governance");
    await user.type(
      screen.getByLabelText("Description"),
      "Data stewardship curriculum."
    );
    await user.click(screen.getByRole("button", { name: "Create Category" }));

    expect(await screen.findByText("Data Governance")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/categories/") &&
          init?.method === "POST"
      )
    ).toBe(true);
  });

  it("edits a category and deletes a category with confirmation dialog", async () => {
    let deleted = false;
    let currentCategory = { ...sampleCategory };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.endsWith("/api/v1/categories/cat-1/") && method === "GET") {
          return jsonResponse(currentCategory, 200);
        }
        if (url.endsWith("/api/v1/categories/cat-1/") && method === "PATCH") {
          currentCategory = {
            ...currentCategory,
            name: "Cloud Security & IAM",
            status: "inactive",
          };
          return jsonResponse(currentCategory, 200);
        }
        if (url.endsWith("/api/v1/categories/cat-1/") && method === "DELETE") {
          deleted = true;
          return new Response(null, { status: 204 });
        }
        if (url.includes("/api/v1/categories/") && method === "GET") {
          return jsonResponse(
            {
              count: deleted ? 0 : 1,
              next: null,
              previous: null,
              results: deleted ? [] : [currentCategory],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/categories/cat-1/edit");
    const user = userEvent.setup();

    const nameInput = await screen.findByLabelText("Category Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Cloud Security & IAM");
    await user.selectOptions(screen.getByLabelText("Status"), "inactive");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText("Cloud Security & IAM")
    ).toBeInTheDocument();

    // Open delete confirmation dialog and confirm
    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Category" });
    expect(dialog).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Delete" })
    );

    expect(
      await screen.findByText("No categories created yet")
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/categories/cat-1/") &&
          init?.method === "DELETE"
      )
    ).toBe(true);
  });

  it("integrates active categories into Course Management create form", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.endsWith("/api/v1/categories/")) {
        return jsonResponse(
          {
            results: [
              { id: "cat-1", name: "Cloud Security", status: "active" },
              { id: "cat-2", name: "Deprecated Track", status: "inactive" },
            ],
          },
          200
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/courses/new");

    expect(
      await screen.findByRole("option", { name: "Cloud Security" })
    ).toBeInTheDocument();
    const select = screen.getByLabelText("Category");
    expect(
      within(select).queryByText("Deprecated Track")
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Manage Categories" })
    ).toHaveAttribute("href", "/categories");
  });
});
