import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";
import { createInitialSuperAdminState } from "@/super-admin/data/demoData";
import { saActions, saSelectors } from "@/super-admin/store/superAdminStore";
import { formatInr } from "@/super-admin/utils/currency";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const superAdminUser = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "superadmin@hrxsoftware.example",
  full_name: "Enterprise Super Admin",
  is_super_admin: true,
  role: "super_admin",
  last_login: null,
  created_at: "2026-12-16T00:00:00Z",
};

function renderAt(path = "/super-admin") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Super Admin — Navigation, INR Standardization & Executive Command Center", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    saActions.resetDemoState("Command Center Test");
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });
  });

  it("formats Indian Rupee amounts accurately using en-IN conventions", () => {
    expect(formatInr(1000)).toBe("₹1,000.00");
    expect(formatInr(25000)).toBe("₹25,000.00");
    expect(formatInr(125000)).toBe("₹1,25,000.00");
    expect(formatInr(1000000)).toBe("₹10,00,000.00");
  });

  it("computes consistent INR financial metrics and isolates date ranges & markets", () => {
    const base = createInitialSuperAdminState();
    expect(base.transactions?.every((t) => t.currency === "INR")).toBe(true);
    expect(base.courses.every((c) => c.currency === "INR")).toBe(true);

    const allData = saSelectors.getExecutiveDashboardData(base, {
      range: "all",
      market: "all",
      asOfIso: "2026-12-30",
    });

    const channelSum =
      Math.round(
        (allData.financial.individualCourseRevenue +
          allData.financial.individualSubscriptionRevenue +
          allData.financial.orgSubscriptionRevenue) *
          100
      ) / 100;
    expect(channelSum).toBe(allData.financial.totalRevenue);

    const shareSum =
      Math.round((allData.financial.platformCommission + allData.financial.instructorEarnings) * 100) /
      100;
    expect(shareSum).toBe(allData.financial.totalRevenue);

    const d7 = saSelectors.getExecutiveDashboardData(base, {
      range: "7d",
      market: "all",
      asOfIso: "2026-12-30",
    });
    const d30 = saSelectors.getExecutiveDashboardData(base, {
      range: "30d",
      market: "all",
      asOfIso: "2026-12-30",
    });
    expect(d7.financial.totalRevenue).toBeGreaterThan(0);
    expect(d7.financial.totalRevenue).toBeLessThanOrEqual(d30.financial.totalRevenue);
    expect(d30.financial.totalRevenue).toBeLessThanOrEqual(allData.financial.totalRevenue);
  });

  it("renders 7-section HRX navigation without Classic Admin wording and syncs header alerts", async () => {
    const user = userEvent.setup();
    renderAt("/super-admin");

    expect(await screen.findByRole("heading", { name: "Executive Dashboard" })).toBeInTheDocument();

    // No Classic Admin / Classical Admin anywhere in portal UI
    expect(screen.queryByText(/Classic(?:al)?\s+Admin/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Global Super Admin/i).length).toBeGreaterThanOrEqual(1);

    // 7 organized sections in navigation bar
    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    expect(within(nav).getByRole("link", { name: "Overview" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Platform Management" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Financial Management" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Analytics & Reports" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Governance & Security" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Operations" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "System Configuration" })).toBeInTheDocument();

    // Action Center matches header alert bell
    const actionCenter = screen.getByRole("region", { name: "Action Center" });
    const openBadge = within(actionCenter).getByText(/(\d+) Total Open/).textContent;
    const expectedTotal = openBadge?.match(/(\d+)/)?.[1];
    expect(expectedTotal).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Platform alerts" }));
    expect(screen.getByText(`${expectedTotal} total`)).toBeInTheDocument();

    // Navigate to Instructors via Platform Management dropdown -> filters Users page to instructors
    await user.click(within(nav).getByRole("button", { name: "Platform Management" }));
    const platformMenu = screen.getByRole("menu", { name: "Platform Management" });
    await user.click(within(platformMenu).getByRole("menuitem", { name: /Instructors/i }));
    expect(await screen.findByRole("heading", { name: "User Management" })).toBeInTheDocument();
    expect(screen.getByText("Dr. Arvind Deshmukh")).toBeInTheDocument();
  });

  it("supports Command Center KPIs, Quick Actions, INR queues, Recent Activity search, and filters", async () => {
    const user = userEvent.setup();
    renderAt("/super-admin");

    expect(await screen.findByRole("heading", { name: "Executive Dashboard" })).toBeInTheDocument();

    // INR amounts rendered (₹ symbol, no $)
    const finSection = screen.getByRole("region", { name: "Financial Overview" });
    expect(within(finSection).getAllByText(/₹/).length).toBeGreaterThanOrEqual(4);
    expect(within(finSection).queryByText(/\$[0-9]/)).not.toBeInTheDocument();

    // Quick Actions present
    const quickActions = screen.getByRole("region", { name: "Quick Actions" });
    expect(within(quickActions).getByRole("link", { name: /Manage Users/i })).toBeInTheDocument();
    expect(within(quickActions).getByRole("link", { name: /Manage Instructors/i })).toBeInTheDocument();
    expect(within(quickActions).getByRole("link", { name: /Review Financial Activity/i })).toBeInTheDocument();
    expect(within(quickActions).getByRole("link", { name: /Platform Settings/i })).toBeInTheDocument();

    // Operational status section present
    const statusSection = screen.getByRole("region", { name: "Platform Overview and Operational Status" });
    expect(within(statusSection).getByText("User Account Status")).toBeInTheDocument();
    expect(within(statusSection).getByText("Course Publishing")).toBeInTheDocument();
    expect(within(statusSection).getByText("Organization Status")).toBeInTheDocument();
    expect(within(statusSection).getByText("Subscription Status")).toBeInTheDocument();
    expect(within(statusSection).getByText("Security Events (Sim)")).toBeInTheDocument();

    // Filters update dashboard
    await user.selectOptions(screen.getByLabelText("Dashboard date range"), "7d");
    await user.selectOptions(screen.getByLabelText("Dashboard market filter"), "individual");
    expect(within(finSection).getByText("Last 7 days")).toBeInTheDocument();

    // Refund & Payout read-only preview drawers show INR and Phase 2 notice
    await user.click(within(finSection).getByRole("button", { name: /Refund Queue/i }));
    const refDrawer = await screen.findByRole("dialog", { name: /Pending Refund Requests/i });
    expect(within(refDrawer).getByText(/₹5,999\.00/)).toBeInTheDocument();
    await user.click(within(refDrawer).getByRole("button", { name: "Close drawer" }));

    await user.click(within(finSection).getByRole("button", { name: /Payout Queue/i }));
    const payDrawer = await screen.findByRole("dialog", { name: /Pending Instructor Payouts/i });
    expect(within(payDrawer).getByText(/PAY-2026-1201/)).toBeInTheDocument();
    await user.click(within(payDrawer).getByRole("button", { name: "Close drawer" }));

    // Recent Activity tabs & search
    const activitySection = screen.getByRole("region", { name: "Recent Activity" });
    await user.click(within(activitySection).getByRole("button", { name: /Transactions \(INR\)/i }));
    await user.type(within(activitySection).getByLabelText("Search recent activity"), "zzzz-no-match");
    expect(within(activitySection).getByText("No matching activity")).toBeInTheDocument();
  });

  it("standardizes Subscriptions page to INR formatting", async () => {
    renderAt("/super-admin/subscriptions");
    expect(await screen.findByRole("heading", { name: "Plans & Subscriptions" })).toBeInTheDocument();
    expect((await screen.findAllByText(/₹1,25,000\.00/)).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/\$1,299/)).not.toBeInTheDocument();
  });
});
