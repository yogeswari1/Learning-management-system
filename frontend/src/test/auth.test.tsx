import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import {
  ADMIN_MORE_NAV_ITEMS,
  ADMIN_PRIMARY_NAV_ITEMS,
} from "@/config/navigation";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath = "/") {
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

const mockHealth = {
  status: "ok",
  service: "enterprise-lms-admin-api",
  version: "0.1.0",
  environment: "development",
  timestamp: "2026-12-16T00:00:00Z",
  checks: {
    api: { status: "ok" },
    database: { status: "ok", engine: "postgresql", latency_ms: 1.2, error: null },
  },
};

function mockAuthenticatedSession(
  dashboardResponse?: () => Response,
  analyticsResponses?: {
    trends?: (url: string) => Response;
    enrollments?: (url: string) => Response;
    transactions?: (url: string) => Response;
  }
) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/api/v1/auth/me/")) {
      return jsonResponse(mockUser, 200);
    }
    if (url.endsWith("/api/v1/health/")) {
      return jsonResponse(mockHealth, 200);
    }
    if (url.endsWith("/api/v1/dashboard/overview/")) {
      return dashboardResponse
        ? dashboardResponse()
        : jsonResponse({ detail: "Not found" }, 404);
    }
    if (url.includes("/api/v1/dashboard/trends/")) {
      return analyticsResponses?.trends
        ? analyticsResponses.trends(url)
        : jsonResponse({ detail: "Not found" }, 404);
    }
    if (url.includes("/api/v1/enrollments/recent/")) {
      return analyticsResponses?.enrollments
        ? analyticsResponses.enrollments(url)
        : jsonResponse({ detail: "Not found" }, 404);
    }
    if (url.includes("/api/v1/orders/recent/")) {
      return analyticsResponses?.transactions
        ? analyticsResponses.transactions(url)
        : jsonResponse({ detail: "Not found" }, 404);
    }
    if (url.endsWith("/api/v1/auth/logout/")) {
      return jsonResponse({ detail: "Successfully logged out." }, 200);
    }
    return jsonResponse({ detail: "Not found" }, 404);
  });
}

describe("HRX LMS Super Admin Authentication & Dashboard Shell", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it("redirects unauthenticated users from protected routes to /login with HRX LMS branding", async () => {
    renderApp("/courses");

    expect(await screen.findByText("Sign in to HRX LMS")).toBeInTheDocument();
    expect(screen.getByText("HRX LMS")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign In to Portal" })
    ).toBeInTheDocument();
  });

  it("validates required fields and email format before submitting", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    renderApp("/login");
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Sign In to Portal" }));
    expect(screen.getByText("Work email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Work Email"), "invalid-email");
    await user.type(screen.getByLabelText("Password"), "Str0ng!Pass123");
    await user.click(screen.getByRole("button", { name: "Sign In to Portal" }));

    expect(
      screen.getByText("Enter a valid work email address.")
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles invalid credentials on login without authenticating", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ detail: "Invalid email or password." }, 401)
    );

    renderApp("/login");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Work Email"), mockUser.email);
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign In to Portal" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password."
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem("lms_super_admin_access_token")).toBeNull();
  });

  it("logs in successfully, accesses dashboard overview, and logs out", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/api/v1/auth/login/")) {
          return jsonResponse({
            access: "access-token-1",
            refresh: "refresh-token-1",
            user: mockUser,
          });
        }
        if (url.endsWith("/api/v1/health/")) {
          return jsonResponse(mockHealth);
        }
        if (url.endsWith("/api/v1/auth/logout/")) {
          return jsonResponse({ detail: "Successfully logged out." });
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    renderApp("/login");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Work Email"), mockUser.email);
    await user.type(screen.getByLabelText("Password"), "Str0ng!Pass123");
    await user.click(screen.getByRole("button", { name: "Sign In to Portal" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Dashboard" })
    ).toBeInTheDocument();
    expect(screen.getAllByText(mockUser.email).length).toBeGreaterThanOrEqual(1);
    expect(
      window.sessionStorage.getItem("lms_super_admin_access_token")
    ).toBe("access-token-1");

    await user.click(screen.getByRole("button", { name: "Sign Out" }));

    expect(await screen.findByText("Sign in to HRX LMS")).toBeInTheDocument();
    expect(
      window.sessionStorage.getItem("lms_super_admin_access_token")
    ).toBeNull();
    expect(
      window.sessionStorage.getItem("lms_super_admin_refresh_token")
    ).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/auth/logout/"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("refreshes expired access token automatically on protected route load", async () => {
    setTokens({ access: "expired-access", refresh: "valid-refresh" });

    let meAttempts = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        meAttempts += 1;
        if (meAttempts === 1) {
          return jsonResponse({ detail: "Token expired" }, 401);
        }
        return jsonResponse(mockUser, 200);
      }
      if (url.endsWith("/api/v1/auth/refresh/")) {
        return jsonResponse(
          { access: "fresh-access", refresh: "rotated-refresh" },
          200
        );
      }
      if (url.endsWith("/api/v1/health/")) {
        return jsonResponse(mockHealth, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Dashboard" })
    ).toBeInTheDocument();
    expect(
      window.sessionStorage.getItem("lms_super_admin_access_token")
    ).toBe("fresh-access");
    expect(
      window.sessionStorage.getItem("lms_super_admin_refresh_token")
    ).toBe("rotated-refresh");
  });

  it("clears session and redirects to login when refresh token is expired", async () => {
    setTokens({ access: "expired-access", refresh: "expired-refresh" });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse({ detail: "Token expired" }, 401);
      }
      if (url.endsWith("/api/v1/auth/refresh/")) {
        return jsonResponse(
          { detail: "Refresh token is invalid or expired." },
          401
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/");

    await waitFor(() => {
      expect(screen.getByText("Sign in to HRX LMS")).toBeInTheDocument();
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Refresh token is invalid or expired."
    );
    expect(
      window.sessionStorage.getItem("lms_super_admin_access_token")
    ).toBeNull();
  });

  it("renders horizontal top navigation without a left sidebar, opens More menu, updates breadcrumbs, and toggles mobile menu", async () => {
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
    mockAuthenticatedSession();

    const { container } = renderApp("/");
    const user = userEvent.setup();

    const nav = await screen.findByRole("navigation", {
      name: "Super Admin Navigation",
    });
    expect(container.querySelector("aside")).toBeNull();

    for (const item of ADMIN_PRIMARY_NAV_ITEMS) {
      expect(within(nav).getByRole("link", { name: item.label })).toBeInTheDocument();
    }

    await user.click(
      within(nav).getByRole("button", { name: "More admin tools" })
    );
    const moreMenu = await screen.findByRole("menu", {
      name: "Additional admin links",
    });
    for (const item of ADMIN_MORE_NAV_ITEMS) {
      expect(
        within(moreMenu).getByRole("link", { name: item.label })
      ).toBeInTheDocument();
    }

    await user.click(within(moreMenu).getByRole("link", { name: "Settings" }));
    expect(
      await screen.findByRole("heading", { name: "Settings" })
    ).toBeInTheDocument();
    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb).toHaveTextContent("HRX LMS");
    expect(breadcrumb).toHaveTextContent("Settings");

    await user.click(screen.getByRole("link", { name: "Back to Dashboard" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Dashboard" })
    ).toBeInTheDocument();

    // Open and close top-anchored mobile menu
    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" })
    );
    expect(
      screen.getByRole("dialog", { name: "Super Admin Top Navigation Menu" })
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Close navigation menu" })
    );
    expect(
      screen.queryByRole("dialog", { name: "Super Admin Top Navigation Menu" })
    ).not.toBeInTheDocument();
  });

  it("displays live KPI metrics when the dashboard overview API succeeds", async () => {
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
    const fetchMock = mockAuthenticatedSession(() =>
      jsonResponse(
        {
          total_courses: 24,
          total_learners: 1250,
          total_enrollments: 3420,
          total_revenue: 128500,
          currency: "USD",
        },
        200
      )
    );

    renderApp("/");

    expect(await screen.findByText("Live API Data")).toBeInTheDocument();
    expect(screen.getByText("Total Courses")).toBeInTheDocument();
    expect(screen.getByText("24")).toBeInTheDocument();
    expect(screen.getByText("Total Learners")).toBeInTheDocument();
    expect(screen.getByText("1,250")).toBeInTheDocument();
    expect(screen.getByText("Total Enrollments")).toBeInTheDocument();
    expect(screen.getByText("3,420")).toBeInTheDocument();
    expect(screen.getByText("Total Revenue")).toBeInTheDocument();
    expect(screen.getByText("$128,500")).toBeInTheDocument();

    const overviewCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/dashboard/overview/")
    );
    expect(overviewCall).toBeDefined();
    const requestHeaders = new Headers(overviewCall?.[1]?.headers);
    expect(requestHeaders.get("Authorization")).toBe("Bearer valid-access");
  });

  it("renders unavailable state and documents missing endpoint when metrics API returns 404", async () => {
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
    mockAuthenticatedSession(() => jsonResponse({ detail: "Not found" }, 404));

    const user = userEvent.setup();
    renderApp("/");

    expect(
      await screen.findByText("Sample Data Mode Active")
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findByText("Dashboard Summary Endpoint Unavailable")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Metrics API Not Implemented (404)")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/\/api\/v1\/dashboard\/overview\//)
    ).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable").length).toBeGreaterThanOrEqual(4);
  });

  it("renders analytics charts, recent tables, and date filter queries from live API data", async () => {
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
    const fetchMock = mockAuthenticatedSession(
      () =>
        jsonResponse(
          {
            total_courses: 8,
            total_learners: 210,
            total_enrollments: 415,
            total_revenue: 19400,
            currency: "USD",
          },
          200
        ),
      {
        trends: (url) => {
          const range = url.includes("range=7d") ? "7d" : "30d";
          return jsonResponse(
            {
              range,
              currency: "USD",
              monthly_revenue: [
                { label: "Oct", revenue: 6200 },
                { label: "Nov", revenue: 13200 },
              ],
              enrollment_trends: [
                { label: "Oct", enrollments: 140 },
                { label: "Nov", enrollments: 275 },
              ],
            },
            200
          );
        },
        enrollments: () =>
          jsonResponse(
            {
              results: [
                {
                  id: "enr-1",
                  learner_name: "Asha Mehta",
                  learner_email: "asha@corp.test",
                  course_title: "Cloud Security Core",
                  status: "active",
                  enrolled_at: "2026-12-10T08:00:00Z",
                },
              ],
            },
            200
          ),
        transactions: () =>
          jsonResponse(
            {
              results: [
                {
                  id: "ord-1",
                  order_number: "INV-9041",
                  learner_name: "Asha Mehta",
                  course_title: "Cloud Security Core",
                  amount: 499,
                  currency: "USD",
                  status: "paid",
                  created_at: "2026-12-10T08:01:00Z",
                },
              ],
            },
            200
          ),
      }
    );

    renderApp("/");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("img", { name: "Revenue Overview bar chart" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Enrollment Trends line chart" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("$19,400")).toHaveLength(2);
    expect(screen.getByText("415 enrollments")).toBeInTheDocument();
    expect(screen.getByText("asha@corp.test")).toBeInTheDocument();
    expect(screen.getByText("INV-9041")).toBeInTheDocument();
    expect(screen.getByText("$499")).toBeInTheDocument();

    // Switch date filter to Last 7 Days and verify query param updates
    await user.click(screen.getByRole("button", { name: "Last 7 Days" }));
    await waitFor(() => {
      const trendCall7d = fetchMock.mock.calls.find(([url]) =>
        String(url).includes("/api/v1/dashboard/trends/?range=7d")
      );
      expect(trendCall7d).toBeDefined();
      const headers = new Headers(trendCall7d?.[1]?.headers);
      expect(headers.get("Authorization")).toBe("Bearer valid-access");
    });

    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("/api/v1/enrollments/recent/?range=7d")
      )
    ).toBe(true);
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("/api/v1/orders/recent/?range=7d")
      )
    ).toBe(true);
  });

  it("documents missing analytics endpoints cleanly when trends and tables return 404", async () => {
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
    mockAuthenticatedSession();

    const user = userEvent.setup();
    renderApp("/");

    expect(
      await screen.findByText("Sample Data Mode Active")
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );

    expect(
      await screen.findAllByText("Analytics Trends Endpoint Not Implemented (404)")
    ).toHaveLength(2);
    expect(
      screen.getAllByText(/\/api\/v1\/dashboard\/trends\/\?range=30d/)
    ).toHaveLength(2);
    expect(
      screen.getByText(/\/api\/v1\/enrollments\/recent\/\?range=30d/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/\/api\/v1\/orders\/recent\/\?range=30d/)
    ).toBeInTheDocument();
  });
});
