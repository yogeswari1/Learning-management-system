import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath = "/modules-media") {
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
    description: "Core enterprise defense.",
    category: "Security",
    price: 299,
    status: "published",
  },
];

const sampleModuleOne = {
  id: "mod-1",
  course_id: "crs-1",
  course_title: "Enterprise Security Core",
  title: "IAM Architecture",
  description: "Identity and access controls.",
  order_index: 1,
  status: "published",
  media_items: [
    {
      id: "med-1",
      title: "IAM Overview Video",
      media_type: "video",
      url: "https://cdn.example.com/iam.mp4",
      duration_seconds: 540,
      file_size_bytes: 26214400,
    },
  ],
  created_at: "2026-12-10T00:00:00Z",
  updated_at: "2026-12-12T00:00:00Z",
};

const sampleModuleTwo = {
  id: "mod-2",
  course_id: "crs-1",
  course_title: "Enterprise Security Core",
  title: "Policy Lab Workbook",
  description: "Hands-on policy guide.",
  order_index: 2,
  status: "draft",
  media_items: [
    {
      id: "med-2",
      title: "Policy Workbook PDF",
      media_type: "pdf",
      url: "https://cdn.example.com/workbook.pdf",
      duration_seconds: null,
      file_size_bytes: 1048576,
    },
  ],
  created_at: "2026-12-11T00:00:00Z",
  updated_at: "2026-12-12T00:00:00Z",
};

describe("Modules & Media Management UI (Phase 5)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
  });

  it("renders unavailable state and documents missing endpoints when modules API returns 404", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/modules-media");

    expect(
      await screen.findByText("Sample Data Mode Active", {}, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Complete Web Development Bootcamp").length
    ).toBeGreaterThanOrEqual(2);

    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findByText("Modules & Media API Not Implemented (404)")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GET \/ POST \/api\/v1\/modules\//)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GET \/ PATCH \/ DELETE \/api\/v1\/modules\/:id\//)
    ).toBeInTheDocument();
  });

  it("organizes modules under courses, supports search/course/status filters, ordering, and pagination", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.includes("/api/v1/courses/")) {
          return jsonResponse({ count: 1, results: sampleCourses }, 200);
        }
        if (url.includes("/api/v1/modules/mod-2/") && method === "PATCH") {
          return jsonResponse({ ...sampleModuleTwo, order_index: 1 }, 200);
        }
        if (url.includes("/api/v1/modules/mod-1/") && method === "PATCH") {
          return jsonResponse({ ...sampleModuleOne, order_index: 2 }, 200);
        }
        if (url.includes("/api/v1/modules/")) {
          if (url.includes("page=2")) {
            return jsonResponse(
              {
                count: 12,
                next: null,
                previous: "/api/v1/modules/?page=1",
                results: [
                  {
                    ...sampleModuleTwo,
                    id: "mod-11",
                    title: "Audit Compliance Wrap-up",
                    order_index: 3,
                  },
                ],
              },
              200
            );
          }
          return jsonResponse(
            {
              count: 12,
              next: "/api/v1/modules/?page=2",
              previous: null,
              results: [sampleModuleOne, sampleModuleTwo],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/modules-media");
    const user = userEvent.setup();

    expect(await screen.findByText("IAM Architecture")).toBeInTheDocument();
    expect(screen.getByText("Policy Lab Workbook")).toBeInTheDocument();
    expect(screen.getByText("9m 00s")).toBeInTheDocument();
    expect(screen.getByText("25.0 MB")).toBeInTheDocument();
    expect(screen.getByText("1.0 MB")).toBeInTheDocument();

    // Reorder module 2 up (PATCH mod-2 & mod-1)
    await user.click(
      screen.getByRole("button", { name: "Move Policy Lab Workbook up" })
    );
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).includes("/api/v1/modules/mod-2/") &&
            init?.method === "PATCH"
        )
      ).toBe(true);
    });

    // Course filter
    await user.selectOptions(
      screen.getByLabelText("Filter by course"),
      "crs-1"
    );
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("course_id=crs-1")
        )
      ).toBe(true);
    });

    // Status filter
    await user.click(screen.getByRole("button", { name: "Published" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("status=published")
        )
      ).toBe(true);
    });

    // Search
    await user.type(screen.getByLabelText("Search modules and media"), "Audit");
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).includes("search=Audit"))
      ).toBe(true);
    });

    // Pagination Next
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByText("Audit Compliance Wrap-up")
    ).toBeInTheDocument();
  });

  it("validates and creates a new module with media metadata", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.includes("/api/v1/courses/")) {
          return jsonResponse({ count: 1, results: sampleCourses }, 200);
        }
        if (url.endsWith("/api/v1/modules/") && method === "POST") {
          return jsonResponse(
            {
              ...sampleModuleOne,
              id: "mod-new",
              title: "SSO Provisioning",
              order_index: 3,
            },
            201
          );
        }
        if (url.endsWith("/api/v1/modules/mod-new/") && method === "GET") {
          return jsonResponse(
            {
              ...sampleModuleOne,
              id: "mod-new",
              title: "SSO Provisioning",
              order_index: 3,
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/modules-media/new");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Create Module" })
    );
    expect(
      screen.getByText("Course assignment is required.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Module title must be at least 2 characters.")
    ).toBeInTheDocument();
    expect(screen.getByText("Media title is required.")).toBeInTheDocument();
    expect(screen.getByText("Media URL is required.")).toBeInTheDocument();

    await user.selectOptions(await screen.findByLabelText("Course"), "crs-1");
    await user.clear(screen.getByLabelText("Module Order"));
    await user.type(screen.getByLabelText("Module Order"), "3");
    await user.selectOptions(screen.getByLabelText("Status"), "published");
    await user.type(
      screen.getByLabelText("Module Title"),
      "SSO Provisioning"
    );
    await user.type(
      screen.getByLabelText("Media Title"),
      "SAML Walkthrough"
    );
    await user.type(
      screen.getByLabelText("Media URL"),
      "https://cdn.example.com/saml.mp4"
    );
    await user.type(screen.getByLabelText("Duration (seconds)"), "420");
    await user.type(screen.getByLabelText("File Size (bytes)"), "15728640");

    await user.click(screen.getByRole("button", { name: "Create Module" }));

    expect(
      await screen.findByRole("heading", { name: "SSO Provisioning" })
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/modules/") && init?.method === "POST"
      )
    ).toBe(true);
  }, 15000);

  it("views module details, edits module, and deletes module with confirmation dialog", async () => {
    let deleted = false;
    let currentModule = { ...sampleModuleOne };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input, init) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/v1/auth/me/")) {
          return jsonResponse(mockUser, 200);
        }
        if (url.includes("/api/v1/courses/")) {
          return jsonResponse({ count: 1, results: sampleCourses }, 200);
        }
        if (url.endsWith("/api/v1/modules/mod-1/") && method === "GET") {
          return jsonResponse(currentModule, 200);
        }
        if (url.endsWith("/api/v1/modules/mod-1/") && method === "PATCH") {
          currentModule = {
            ...currentModule,
            title: "IAM Architecture v2",
            status: "draft",
          };
          return jsonResponse(currentModule, 200);
        }
        if (url.endsWith("/api/v1/modules/mod-1/") && method === "DELETE") {
          deleted = true;
          return new Response(null, { status: 204 });
        }
        if (url.includes("/api/v1/modules/") && method === "GET") {
          return jsonResponse(
            {
              count: deleted ? 0 : 1,
              next: null,
              previous: null,
              results: deleted ? [] : [currentModule],
            },
            200
          );
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/modules-media/mod-1");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", { name: "IAM Architecture" })
    ).toBeInTheDocument();
    expect(screen.getByText("IAM Overview Video")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Edit Module" }));

    const titleInput = await screen.findByLabelText("Module Title");
    await user.clear(titleInput);
    await user.type(titleInput, "IAM Architecture v2");
    await user.selectOptions(screen.getByLabelText("Status"), "draft");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByRole("heading", { name: "IAM Architecture v2" })
    ).toBeInTheDocument();

    // Navigate back to listing and test delete dialog
    await user.click(
      screen.getByRole("link", { name: "Back to Modules & Media" })
    );
    expect(await screen.findByText("IAM Architecture v2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Module" });
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm Delete" })
    );

    expect(
      await screen.findByText("No modules created yet")
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith("/api/v1/modules/mod-1/") &&
          init?.method === "DELETE"
      )
    ).toBe(true);
  });
});
