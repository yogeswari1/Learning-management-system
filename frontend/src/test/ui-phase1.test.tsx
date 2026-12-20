import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";

function renderApp(initialPath: string) {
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

describe("HRX LMS Frontend UI & Sample Data Population", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setTokens({ access: "valid-access", refresh: "valid-refresh" });
  });

  it("removes stale Portal Navigation Modules grid, renders Dashboard skeletons while loading, and populates labeled Sample Data on 404", async () => {
    let resolveOverview!: (res: Response) => void;
    const overviewPromise = new Promise<Response>((resolve) => {
      resolveOverview = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.endsWith("/api/v1/dashboard/overview/")) {
        return overviewPromise;
      }
      if (url.includes("/api/v1/assessments/")) {
        if (url.includes("status=draft")) {
          return jsonResponse({
            count: 1,
            next: null,
            previous: null,
            summary: { total: 1, published: 0, draft: 1 },
            results: [
              {
                id: "asmt-2",
                course_id: "c-2",
                course_title: "AWS Cloud",
                title: "AWS VPC & IAM Boundary Lab Check",
                description: "Draft lab quiz",
                passing_score_pct: 75,
                time_limit_minutes: 30,
                questions_count: 8,
                questions: [],
                status: "draft",
                is_published: false,
                created_at: "2026-12-18T10:00:00Z",
                updated_at: "2026-12-18T10:00:00Z",
              },
            ],
          });
        }
        return jsonResponse({
          count: 1,
          next: null,
          previous: null,
          summary: { total: 1, published: 1, draft: 0 },
          results: [
            {
              id: "asmt-1",
              course_id: "c-1",
              course_title: "Enterprise Django",
              title: "Architecture Checkpoint",
              description: "Core patterns quiz",
              passing_score_pct: 70,
              time_limit_minutes: 20,
              questions_count: 5,
              questions: [],
              status: "published",
              is_published: true,
              created_at: "2026-12-18T10:00:00Z",
              updated_at: "2026-12-18T10:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/certificates/")) {
        return jsonResponse({
          results: [
            {
              id: "cert-1",
              certificate_code: "HRX-2026-PY-8841",
              learner_id: "learner-1",
              learner_name: "Ananya Verma",
              learner_email: "ananya.verma@hrxlms.com",
              course_id: "course-1",
              course_title: "Complete Web Development Bootcamp",
              course_slug: "complete-web-development-bootcamp",
              status: "issued",
              issued_at: "2026-12-18T10:00:00Z",
              completed_at: "2026-12-18T10:00:00Z",
              progress_percentage: 100,
              verification_code: "HRX-2026-PY-8841",
            },
          ],
          count: 1,
          summary: {
            total_certificates: 1,
            issued_certificates: 1,
            revoked_certificates: 0,
            courses_with_certificates: 1,
          },
        });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/");

    expect(
      await screen.findByLabelText("Loading Total Courses")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "Loading revenue overview chart" })
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Portal Navigation Modules")
    ).not.toBeInTheDocument();

    resolveOverview(jsonResponse({ detail: "Not found" }, 404));
    expect(
      await screen.findByText("Sample Data Mode Active")
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Platform overview and performance.")).toBeInTheDocument();

    // All 6 KPI cards present
    for (const kpi of [
      "Total Courses",
      "Total Learners",
      "Total Enrollments",
      "Total Revenue",
      "Active Learners",
      "Course Completion Rate",
    ]) {
      expect(screen.getByText(kpi)).toBeInTheDocument();
    }

    // Genuine Last 30 Days paid orders sum ($2,305)
    expect(screen.getAllByText("$2,305").length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole("img", { name: "Revenue Overview bar chart" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Enrollment Trends line chart" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Course Performance chart" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Learner Activity bar chart" })
    ).toBeInTheDocument();

    // All 4 Dashboard tables present
    expect(screen.getByText("Recent Enrollments")).toBeInTheDocument();
    expect(screen.getByText("Recent Orders")).toBeInTheDocument();
    expect(screen.getByText("Top Performing Courses")).toBeInTheDocument();
    expect(screen.getByText("Recent Platform Activities")).toBeInTheDocument();

    // Date range selector switching updates KPIs, charts, and tables consistently without random values
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Last 90 Days" }));
    await waitFor(() => {
      expect(screen.getAllByText("$4,151").length).toBeGreaterThanOrEqual(2);
    });

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(
      await screen.findByText(/No paid revenue recorded for today/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No recent enrollments recorded for today/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Custom Range" }));
    expect(screen.getByLabelText("From")).toBeInTheDocument();
    expect(screen.getByLabelText("To")).toBeInTheDocument();
  });

  it("populates all 5 CRUD modules with requested Sample Data and supports search/filters and toggling API 404 status", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/assessments/")) {
        if (url.includes("status=draft")) {
          return jsonResponse({
            count: 1,
            next: null,
            previous: null,
            summary: { total: 1, published: 0, draft: 1 },
            results: [
              {
                id: "asmt-2",
                course_id: "c-2",
                course_title: "AWS Cloud",
                title: "AWS VPC & IAM Boundary Lab Check",
                description: "Draft lab quiz",
                passing_score_pct: 75,
                time_limit_minutes: 30,
                questions_count: 8,
                questions: [],
                status: "draft",
                is_published: false,
                created_at: "2026-12-18T10:00:00Z",
                updated_at: "2026-12-18T10:00:00Z",
              },
            ],
          });
        }
        return jsonResponse({
          count: 1,
          next: null,
          previous: null,
          summary: { total: 1, published: 1, draft: 0 },
          results: [
            {
              id: "asmt-1",
              course_id: "c-1",
              course_title: "Enterprise Django",
              title: "Architecture Checkpoint",
              description: "Core patterns quiz",
              passing_score_pct: 70,
              time_limit_minutes: 20,
              questions_count: 5,
              questions: [],
              status: "published",
              is_published: true,
              created_at: "2026-12-18T10:00:00Z",
              updated_at: "2026-12-18T10:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/certificates/")) {
        return jsonResponse({
          results: [
            {
              id: "cert-1",
              certificate_code: "HRX-2026-PY-8841",
              learner_id: "learner-1",
              learner_name: "Ananya Verma",
              learner_email: "ananya.verma@hrxlms.com",
              course_id: "course-1",
              course_title: "Complete Web Development Bootcamp",
              course_slug: "complete-web-development-bootcamp",
              status: "issued",
              issued_at: "2026-12-18T10:00:00Z",
              completed_at: "2026-12-18T10:00:00Z",
              progress_percentage: 100,
              verification_code: "HRX-2026-PY-8841",
            },
          ],
          count: 1,
          summary: {
            total_certificates: 1,
            issued_certificates: 1,
            revoked_certificates: 0,
            courses_with_certificates: 1,
          },
        });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    // 1. Courses
    const coursesView = renderApp("/courses");
    expect(
      await screen.findByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();
    expect(screen.getByText("AWS Cloud Computing")).toBeInTheDocument();
    expect(
      screen.getByText("DevOps Engineering Fundamentals")
    ).toBeInTheDocument();
    const coursesKpis = screen.getByRole("region", {
      name: "Course summary metrics",
    });
    expect(within(coursesKpis).getByText("22")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "View API Status (404)" })
    );
    expect(
      await within(coursesKpis).findAllByText("--")
    ).toHaveLength(4);
    coursesView.unmount();

    // 2. Categories
    const categoriesView = renderApp("/categories");
    expect(await screen.findByText("Programming")).toBeInTheDocument();
    expect(screen.getByText("Database Management")).toBeInTheDocument();
    categoriesView.unmount();

    // 3. Modules & Media
    const modulesView = renderApp("/modules-media");
    expect(
      await screen.findByText("Python Core & Service Architecture")
    ).toBeInTheDocument();
    modulesView.unmount();

    // 4. Learners
    const learnersView = renderApp("/learners");
    expect(await screen.findByText("Ananya Sharma")).toBeInTheDocument();
    expect(screen.getByText("Daniel Brooks")).toBeInTheDocument();
    learnersView.unmount();

    // 5. Enrollments
    renderApp("/enrollments");
    expect(await screen.findAllByText("Ananya Sharma")).not.toHaveLength(0);
    expect(screen.getAllByText("100%").length).toBeGreaterThanOrEqual(1);
  }, 15000);

  it("populates Orders & Payments and Assessments sample data with interactive search, filters, and detail views", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/orders/")) {
        if (url.includes("NO_SUCH_ORDER")) {
          return jsonResponse({
            count: 0,
            next: null,
            previous: null,
            summary: { total_revenue: 0, paid_count: 0, pending_count: 0, refunded_count: 0 },
            results: [],
          });
        }
        return jsonResponse({
          count: 1,
          next: null,
          previous: null,
          summary: { total_revenue: 149, paid_count: 1, pending_count: 0, refunded_count: 0 },
          results: [
            {
              id: "ord-1048",
              order_number: "ORD-2026-1048",
              enrollment_id: "ord-1048",
              learner_name: "Priya Nair",
              learner_email: "priya@example.com",
              course_id: "c-1",
              course_title: "Enterprise Django",
              amount: 149,
              currency: "USD",
              payment_method: "LMS Checkout",
              status: "paid",
              enrollment_status: "active",
              created_at: "2026-12-18T10:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/assessments/")) {
        if (url.includes("status=draft")) {
          return jsonResponse({
            count: 1,
            next: null,
            previous: null,
            summary: { total: 1, published: 0, draft: 1 },
            results: [
              {
                id: "asmt-2",
                course_id: "c-2",
                course_title: "AWS Cloud",
                title: "AWS VPC & IAM Boundary Lab Check",
                description: "Draft lab quiz",
                passing_score_pct: 75,
                time_limit_minutes: 30,
                questions_count: 8,
                questions: [],
                status: "draft",
                is_published: false,
                created_at: "2026-12-18T10:00:00Z",
                updated_at: "2026-12-18T10:00:00Z",
              },
            ],
          });
        }
        return jsonResponse({
          count: 1,
          next: null,
          previous: null,
          summary: { total: 1, published: 1, draft: 0 },
          results: [
            {
              id: "asmt-1",
              course_id: "c-1",
              course_title: "Enterprise Django",
              title: "Architecture Checkpoint",
              description: "Core patterns quiz",
              passing_score_pct: 70,
              time_limit_minutes: 20,
              questions_count: 5,
              questions: [],
              status: "published",
              is_published: true,
              created_at: "2026-12-18T10:00:00Z",
              updated_at: "2026-12-18T10:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/certificates/")) {
        return jsonResponse({
          results: [
            {
              id: "cert-1",
              certificate_code: "HRX-2026-PY-8841",
              learner_id: "learner-1",
              learner_name: "Ananya Verma",
              learner_email: "ananya.verma@hrxlms.com",
              course_id: "course-1",
              course_title: "Complete Web Development Bootcamp",
              course_slug: "complete-web-development-bootcamp",
              status: "issued",
              issued_at: "2026-12-18T10:00:00Z",
              completed_at: "2026-12-18T10:00:00Z",
              progress_percentage: 100,
              verification_code: "HRX-2026-PY-8841",
            },
          ],
          count: 1,
          summary: {
            total_certificates: 1,
            issued_certificates: 1,
            revoked_certificates: 0,
            courses_with_certificates: 1,
          },
        });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    const ordersView = renderApp("/orders-payments");
    expect(
      await screen.findByRole("heading", { name: "Orders & Payments" })
    ).toBeInTheDocument();
    expect(await screen.findByText("ORD-2026-1048")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "View" })[0]);
    expect(
      screen.getByText("Invoice Detail · ORD-2026-1048")
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Search orders and payments"),
      "NO_SUCH_ORDER"
    );
    expect(
      await screen.findByText("No orders match your filters")
    ).toBeInTheDocument();
    ordersView.unmount();

    renderApp("/assessments");
    expect(
      await screen.findByRole("heading", { name: "Assessments" })
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Architecture Checkpoint")
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Draft" }));
    expect(
      await screen.findByText("AWS VPC & IAM Boundary Lab Check")
    ).toBeInTheDocument();
  });

  it("populates Certificates, Reports analytics charts, and Settings sample data interactively", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      if (url.includes("/api/v1/assessments/")) {
        if (url.includes("status=draft")) {
          return jsonResponse({
            count: 1,
            next: null,
            previous: null,
            summary: { total: 1, published: 0, draft: 1 },
            results: [
              {
                id: "asmt-2",
                course_id: "c-2",
                course_title: "AWS Cloud",
                title: "AWS VPC & IAM Boundary Lab Check",
                description: "Draft lab quiz",
                passing_score_pct: 75,
                time_limit_minutes: 30,
                questions_count: 8,
                questions: [],
                status: "draft",
                is_published: false,
                created_at: "2026-12-18T10:00:00Z",
                updated_at: "2026-12-18T10:00:00Z",
              },
            ],
          });
        }
        return jsonResponse({
          count: 1,
          next: null,
          previous: null,
          summary: { total: 1, published: 1, draft: 0 },
          results: [
            {
              id: "asmt-1",
              course_id: "c-1",
              course_title: "Enterprise Django",
              title: "Architecture Checkpoint",
              description: "Core patterns quiz",
              passing_score_pct: 70,
              time_limit_minutes: 20,
              questions_count: 5,
              questions: [],
              status: "published",
              is_published: true,
              created_at: "2026-12-18T10:00:00Z",
              updated_at: "2026-12-18T10:00:00Z",
            },
          ],
        });
      }
      if (url.includes("/api/v1/certificates/")) {
        return jsonResponse({
          results: [
            {
              id: "cert-1",
              certificate_code: "HRX-2026-PY-8841",
              learner_id: "learner-1",
              learner_name: "Ananya Verma",
              learner_email: "ananya.verma@hrxlms.com",
              course_id: "course-1",
              course_title: "Complete Web Development Bootcamp",
              course_slug: "complete-web-development-bootcamp",
              status: "issued",
              issued_at: "2026-12-18T10:00:00Z",
              completed_at: "2026-12-18T10:00:00Z",
              progress_percentage: 100,
              verification_code: "HRX-2026-PY-8841",
            },
          ],
          count: 1,
          summary: {
            total_certificates: 1,
            issued_certificates: 1,
            revoked_certificates: 0,
            courses_with_certificates: 1,
          },
        });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    const certView = renderApp("/certificates");
    expect(
      await screen.findByRole("heading", { name: "Certificates" })
    ).toBeInTheDocument();
    expect(await screen.findByText("HRX-2026-PY-8841")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Preview Templates/i })
    );
    expect(
      screen.getByText("HRX Enterprise Track Completion")
    ).toBeInTheDocument();
    certView.unmount();

    const reportsView = renderApp("/reports");
    expect(
      await screen.findByRole("heading", { name: "Reports" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Reports trend visualization canvas" })
    ).toBeInTheDocument();
    expect(screen.getByText("Course Performance")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Revenue" }));
    await user.click(screen.getByRole("button", { name: "90 days" }));
    expect(screen.getByText("Revenue Trend Analytics")).toBeInTheDocument();
    expect(screen.getByText("ORD-2026-1037")).toBeInTheDocument();
    reportsView.unmount();

    renderApp("/settings");
    expect(
      await screen.findByRole("heading", { name: "Settings" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to Dashboard" })
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("lms-support@hrx-enterprise.example")
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Security & JWT/ }));
    expect(screen.getByText("Super Admin Only")).toBeInTheDocument();
    expect(screen.getByText("Refresh Rotation")).toBeInTheDocument();
  });
});
