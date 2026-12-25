import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BusinessPublicLayout } from "@/components/business/BusinessPublicLayout";
import { BusinessWorkspaceLayout } from "@/components/business/BusinessWorkspaceLayout";
import { BusinessAuthProvider } from "@/context/BusinessAuthContext";
import { AuthContext, type AuthContextValue } from "@/context/useAuth";
import { setTokens, clearTokens } from "@/lib/auth-storage";
import {
  clearBusinessTokens,
  setBusinessTokens,
} from "@/lib/business-auth-storage";
import { BusinessDashboardPage } from "@/pages/business/BusinessDashboardPage";
import { BusinessGetStartedPage } from "@/pages/business/BusinessGetStartedPage";
import { BusinessLandingPage } from "@/pages/business/BusinessLandingPage";
import { BusinessPublicCatalogPage } from "@/pages/business/BusinessPublicCatalogPage";
import { BusinessSignInPage } from "@/pages/business/BusinessSignInPage";
import { OrganizationsPage } from "@/super-admin/pages/OrganizationsPage";

describe("HRX Business Platform & Separate Authentication", () => {
  afterEach(() => {
    clearBusinessTokens();
    clearTokens();
    vi.restoreAllMocks();
  });

  it("links Sign In to /business/sign-in and Get Started to /business/get-started (never /login)", () => {
    render(
      <BusinessAuthProvider>
        <MemoryRouter initialEntries={["/business"]}>
          <Routes>
            <Route element={<BusinessPublicLayout />}>
              <Route path="/business" element={<BusinessLandingPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </BusinessAuthProvider>
    );

    const signInLink = screen.getByRole("link", { name: /^Sign In$/i });
    expect(signInLink).toHaveAttribute("href", "/business/sign-in");

    const getStartedLink = screen.getByRole("link", { name: /^Get Started$/i });
    expect(getStartedLink).toHaveAttribute("href", "/business/get-started");
  });

  it("authenticates Business Admin on /business/sign-in, redirects to /business/dashboard, and handles invalid credentials", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.includes("/organizations/auth/login/")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          email?: string;
          password?: string;
        };
        if (body.password !== "ValidPass123!") {
          return new Response(
            JSON.stringify({ detail: "Invalid business email or password." }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({
            access: "biz-access-token",
            refresh: "biz-refresh-token",
            user: { id: "u-1", email: "admin@acme.test", full_name: "Acme Admin" },
            role: "org_admin",
            can_manage: true,
            is_org_admin: true,
            organization: {
              id: "org-1",
              name: "Acme Corp",
              slug: "acme-corp",
              seat_limit: 50,
              member_count: 18,
              plan_name: "HRX Business Enterprise (Placeholder)",
              billing_cycle: "annual",
              subscription_status: "active",
              sso_enabled: false,
              allow_self_enrollment: true,
              digest_frequency: "weekly",
              status: "active",
            },
            membership: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/organizations/workspace/dashboard/")) {
        return new Response(
          JSON.stringify({
            range: "30d",
            kpis: {
              total_employees: 18,
              active_learners: 15,
              adoption_rate: 83,
              total_enrolled_courses: 42,
              completed_courses: 29,
              completion_rate: 69,
              pending_learning: 13,
              overall_progress: 74,
              learning_hours: 36.5,
              pending_assignments: 5,
            },
            weekly_activity: [],
            popular_courses: [],
            team_performance: [],
            department_performance: [],
            employee_performance: [],
            learning_path_performance: [],
            recent_activities: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("{}", { status: 404 });
    });

    render(
      <BusinessAuthProvider>
        <MemoryRouter initialEntries={["/business/sign-in"]}>
          <Routes>
            <Route element={<BusinessPublicLayout />}>
              <Route path="/business/sign-in" element={<BusinessSignInPage />} />
            </Route>
            <Route path="/business/dashboard" element={<BusinessWorkspaceLayout />}>
              <Route index element={<BusinessDashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </BusinessAuthProvider>
    );

    // Invalid credentials show error
    await user.type(screen.getByLabelText("Business Email"), "admin@acme.test");
    await user.type(screen.getByLabelText("Password"), "WrongPass");
    await user.click(
      screen.getByRole("button", { name: /Sign In to Business Dashboard/i })
    );
    expect(
      await screen.findByText(/Invalid business email or password/i)
    ).toBeInTheDocument();

    // Valid credentials redirect to /business/dashboard
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "ValidPass123!");
    await user.click(
      screen.getByRole("button", { name: /Sign In to Business Dashboard/i })
    );

    expect(
      await screen.findByRole("heading", { name: "Business Learning Dashboard" })
    ).toBeInTheDocument();

    // Horizontal navigation bar is rendered below header; no left vertical sidebar (<aside>)
    expect(
      screen.getByRole("navigation", { name: "Business dashboard navigation" })
    ).toBeInTheDocument();
    expect(document.querySelector("aside")).toBeNull();
  }, 15000);

  it("submits Business Get Started onboarding request and shows confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "req-1",
          company_name: "NovaTech",
          work_email: "lead@novatech.io",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <BusinessAuthProvider>
        <MemoryRouter initialEntries={["/business/get-started"]}>
          <Routes>
            <Route element={<BusinessPublicLayout />}>
              <Route
                path="/business/get-started"
                element={<BusinessGetStartedPage />}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </BusinessAuthProvider>
    );

    await user.type(screen.getByLabelText("Organization Name"), "NovaTech");
    await user.type(screen.getByLabelText("Contact Person"), "Jordan Lee");
    await user.type(screen.getByLabelText("Business Email"), "lead@novatech.io");
    await user.type(
      screen.getByLabelText("Create Admin Password"),
      "StrongPass123!"
    );
    await user.type(screen.getByLabelText("Confirm Password"), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /Submit Request/i }));

    expect(
      await screen.findByText(/Business Onboarding Request Received/i)
    ).toBeInTheDocument();
  }, 15000);

  it("preserves Business Admin session on refresh and supports Business logout", async () => {
    setBusinessTokens({
      access: "persisted-access",
      refresh: "persisted-refresh",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.includes("/organizations/auth/me/")) {
        return new Response(
          JSON.stringify({
            user: { id: "u-1", email: "admin@acme.test", full_name: "Acme Admin" },
            role: "org_admin",
            can_manage: true,
            is_org_admin: true,
            organization: {
              id: "org-1",
              name: "Acme Corp",
              slug: "acme-corp",
              seat_limit: 50,
              member_count: 18,
              plan_name: "HRX Business Enterprise",
              billing_cycle: "annual",
              subscription_status: "active",
              sso_enabled: false,
              allow_self_enrollment: true,
              digest_frequency: "weekly",
              status: "active",
            },
            membership: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/organizations/workspace/dashboard/")) {
        return new Response(
          JSON.stringify({
            range: "30d",
            kpis: {
              total_employees: 18,
              active_learners: 15,
              adoption_rate: 83,
              total_enrolled_courses: 42,
              completed_courses: 29,
              completion_rate: 69,
              pending_learning: 13,
              overall_progress: 74,
              learning_hours: 36.5,
              pending_assignments: 5,
            },
            weekly_activity: [],
            popular_courses: [],
            team_performance: [],
            department_performance: [],
            employee_performance: [],
            learning_path_performance: [],
            recent_activities: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/organizations/auth/logout/")) {
        return new Response(JSON.stringify({ detail: "Signed out." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response("{}", { status: 404 });
    });

    const user = userEvent.setup();
    render(
      <BusinessAuthProvider>
        <MemoryRouter initialEntries={["/business/dashboard"]}>
          <Routes>
            <Route element={<BusinessPublicLayout />}>
              <Route path="/business/sign-in" element={<BusinessSignInPage />} />
            </Route>
            <Route path="/business/dashboard" element={<BusinessWorkspaceLayout />}>
              <Route index element={<BusinessDashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </BusinessAuthProvider>
    );

    expect(
      await screen.findByRole("heading", { name: "Business Learning Dashboard" })
    ).toBeInTheDocument();

    // Horizontal navigation bar is rendered below header; no left vertical sidebar (<aside>)
    expect(
      screen.getByRole("navigation", { name: "Business dashboard navigation" })
    ).toBeInTheDocument();
    expect(document.querySelector("aside")).toBeNull();

    await user.click(
      screen.getByRole("button", { name: /Sign out of HRX Business/i })
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: /Sign in to your organization workspace/i,
        })
      ).toBeInTheDocument();
    });
  });

  it("renders Business Course Catalogue search", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("Not Found", { status: 404 })
    );

    render(
      <BusinessAuthProvider>
        <MemoryRouter initialEntries={["/business/courses"]}>
          <Routes>
            <Route element={<BusinessPublicLayout />}>
              <Route
                path="/business/courses"
                element={<BusinessPublicCatalogPage />}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </BusinessAuthProvider>
    );

    expect(
      await screen.findByText(/Curated courses for every team/i)
    ).toBeInTheDocument();
  });

  it("displays submitted Business onboarding requests in Super Admin Pending Approvals and approves via backend API", async () => {
    const user = userEvent.setup();
    setTokens({
      access: "sa-access-token",
      refresh: "sa-refresh-token",
      role: "super_admin",
    });

    const approveCalls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (url.includes("/organizations/admin/demo-requests/")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: "req-uuid-1234",
                company_name: "Stark Industries",
                full_name: "Pepper Potts",
                work_email: "pepper@stark.test",
                phone: "+1 555 0100",
                industry: "Defense & AI",
                learning_requirements: "AI upskilling",
                approval_status: "pending",
                created_at: "2026-12-23T10:00:00Z",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/organizations/provision/")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.includes("/organizations/admin/onboarding-requests/req-uuid-1234/approve/")) {
        approveCalls.push(url);
        return new Response(
          JSON.stringify({
            detail: "Approved",
            organization: { id: "org-99", name: "Stark Industries" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("{}", { status: 404 });
    });

    const saAuth: AuthContextValue = {
      isAuthenticated: true,
      isInitializing: false,
      portalRole: "super_admin",
      sessionNotice: null,
      user: {
        id: "sa-1",
        email: "super@hrx.test",
        full_name: "Super Admin",
        is_super_admin: true,
        role: "super_admin",
        last_login: null,
        created_at: "2026-12-01T00:00:00Z",
      },
      login: vi.fn(),
      loginLearner: vi.fn(),
      switchPortal: vi.fn(),
      refreshUserProfile: vi.fn(),
      logout: vi.fn(),
      clearSessionNotice: vi.fn(),
    };

    render(
      <AuthContext.Provider value={saAuth}>
        <MemoryRouter initialEntries={["/super-admin/organizations"]}>
          <Routes>
            <Route
              path="/super-admin/organizations"
              element={<OrganizationsPage />}
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText("Stark Industries")).toBeInTheDocument();
    expect(screen.getByText(/Pepper Potts/i)).toBeInTheDocument();

    const approveButtons = screen.getAllByRole("button", { name: /^Approve$/i });
    await user.click(approveButtons[0]);

    const confirmBtn = await screen.findByRole("button", { name: /^Confirm$/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(approveCalls.length).toBe(1);
    });
  }, 15000);
});
