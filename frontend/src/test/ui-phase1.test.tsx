import { render, screen, within } from "@testing-library/react";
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
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/");

    expect(
      await screen.findByLabelText("Loading Total Courses")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "Loading monthly revenue chart" })
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Portal Navigation Modules")
    ).not.toBeInTheDocument();

    resolveOverview(jsonResponse({ detail: "Not found" }, 404));
    expect(
      await screen.findByText("Sample Data Mode Active")
    ).toBeInTheDocument();
    expect(screen.getByText("$4,050")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Monthly Revenue bar chart" })
    ).toBeInTheDocument();
  });

  it("populates all 5 CRUD modules with requested Sample Data and supports search/filters and toggling API 404 status", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    // 1. Courses
    const coursesView = renderApp("/courses");
    expect(await screen.findByText("Python Full Stack")).toBeInTheDocument();
    expect(screen.getByText("AWS Cloud Computing")).toBeInTheDocument();
    expect(screen.getByText("DevOps Engineering")).toBeInTheDocument();
    const coursesKpis = screen.getByRole("region", {
      name: "Course summary metrics",
    });
    expect(within(coursesKpis).getByText("6")).toBeInTheDocument();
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
  });

  it("populates Orders & Payments and Assessments sample data with interactive search, filters, and detail views", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    const ordersView = renderApp("/orders-payments");
    expect(
      await screen.findByRole("heading", { name: "Orders & Payments" })
    ).toBeInTheDocument();
    expect(screen.getByText("ORD-2026-1048")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "View" })[0]);
    expect(
      screen.getByText("Invoice Detail · ORD-2026-1048")
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Search orders and payments"),
      "NO_SUCH_ORDER"
    );
    expect(
      screen.getByText("No sample orders match your filters")
    ).toBeInTheDocument();
    ordersView.unmount();

    renderApp("/assessments");
    expect(
      await screen.findByRole("heading", { name: "Assessments" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Python Full Stack Capstone Exam")
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Draft" }));
    expect(
      screen.getByText("AWS VPC & IAM Boundary Lab Check")
    ).toBeInTheDocument();
  });

  it("populates Certificates, Reports analytics charts, and Settings sample data interactively", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/me/")) {
        return jsonResponse(mockUser, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    const certView = renderApp("/certificates");
    expect(
      await screen.findByRole("heading", { name: "Certificates" })
    ).toBeInTheDocument();
    expect(screen.getByText("HRX-2026-PY-8841")).toBeInTheDocument();
    await user.click(
      screen.getByRole("tab", { name: "Credential Templates" })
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
