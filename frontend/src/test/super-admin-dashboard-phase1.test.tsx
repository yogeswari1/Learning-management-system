import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";
import { createInitialSuperAdminState } from "@/super-admin/data/demoData";
import { sanitizeCsvCell } from "@/super-admin/services/superAdminApi";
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

describe("Super Admin — Phase 1A P0 Corrections, Navigation & INR Dashboard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    saActions.resetDemoState("Phase 1A Test");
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

  it("P0-1: separates instructor verification from suspension with zero duplicate alerts", () => {
    const base = createInitialSuperAdminState();
    const alerts = saSelectors.getAdminAlerts(base);

    // usr-ins-3 is suspended + verified -> counted ONLY under Suspended / Restricted Accounts
    expect(alerts.find((a) => a.id === "suspended-accounts")?.count).toBe(1);
    expect(alerts.find((a) => a.id === "instructor-verification")).toBeUndefined();

    // Adding an independent pending-verification active instructor increments ONLY verification alert
    const withPendingInstructor = {
      ...base,
      users: [
        ...base.users,
        {
          id: "usr-ins-pending",
          userCode: "INS-0999",
          fullName: "Pending Instructor",
          email: "pending.inst@hrxsoftware.example",
          role: "instructor" as const,
          roleLabel: "Instructor",
          organizationName: "Individual Marketplace",
          status: "active" as const,
          verificationStatus: "pending" as const,
          registrationDate: "2026-12-28",
          lastActive: "2026-12-28 10:00",
          issuesCount: 0,
          source: "demo" as const,
        },
      ],
    };
    const nextAlerts = saSelectors.getAdminAlerts(withPendingInstructor);
    expect(nextAlerts.find((a) => a.id === "instructor-verification")?.count).toBe(1);
    expect(nextAlerts.find((a) => a.id === "suspended-accounts")?.count).toBe(1);
  });

  it("P0-2: surfaces failed payments and pending manual transfers in Action Center & excludes from revenue", () => {
    const base = createInitialSuperAdminState();
    const alerts = saSelectors.getAdminAlerts(base);
    expect(alerts.find((a) => a.id === "failed-payments")?.count).toBe(1);
    expect(alerts.find((a) => a.id === "pending-payments")?.count).toBe(1);

    const data = saSelectors.getExecutiveDashboardData(base, {
      range: "all",
      market: "all",
      asOfIso: "2026-12-30",
    });
    expect(data.financial.failedCount).toBe(1);
    expect(data.financial.failedAmount).toBe(14999);
    expect(data.financial.pendingCount).toBe(1);
    expect(data.financial.pendingAmount).toBe(14999);

    // Completed revenue strictly excludes failed, pending, and refunded transactions
    const completedSum =
      Math.round(
        (base.transactions ?? [])
          .filter((t) => t.status === "completed")
          .reduce((acc, t) => acc + t.grossAmountUsd, 0) * 100
      ) / 100;
    expect(data.financial.totalRevenue).toBe(completedSum);
  });

  it("P0-3: reconciles all instructor payouts against valid completed non-refunded transactions", () => {
    const base = createInitialSuperAdminState();
    // Refunded txn-19 (usr-ins-3) must NOT have a payout record
    expect(base.instructorPayouts?.some((p) => p.id === "pay-5")).toBe(false);
    expect(
      base.instructorPayouts?.some((p) => p.transactionIds?.includes("txn-19"))
    ).toBe(false);

    // pay-2 maps accurately to Priya Subramanian's Sep-Oct 2026 sales
    const pay2 = base.instructorPayouts?.find((p) => p.id === "pay-2");
    expect(pay2?.transactionIds).toEqual(["txn-12", "txn-17"]);
    expect(pay2?.grossSalesUsd).toBe(8498);

    const audit = saSelectors.reconcilePayouts(base);
    expect(audit.allValid).toBe(true);
    expect(audit.invalidCount).toBe(0);
    // pay-4 references txn-28 which currently has pending refund ref-2
    expect(audit.pendingRefundExposureCount).toBe(1);

    // Injecting a refunded transaction into a payout MUST fail reconciliation
    const corrupted = {
      ...base,
      instructorPayouts: [
        ...(base.instructorPayouts ?? []),
        {
          id: "pay-bad",
          payoutCode: "PAY-BAD",
          instructorId: "usr-ins-3",
          instructorName: "Vikramjeet Singh",
          instructorEmail: "vikram.s@apexdigital.example",
          periodLabel: "Oct 2026",
          transactionIds: ["txn-19"],
          coursesSold: 1,
          grossSalesUsd: 4499,
          platformFeeUsd: 1349.7,
          netPayoutUsd: 3149.3,
          status: "on_hold" as const,
          scheduledDate: "2027-01-05",
          method: "bank_transfer" as const,
          isSimulated: true as const,
          source: "demo" as const,
        },
      ],
    };
    const badAudit = saSelectors.reconcilePayouts(corrupted);
    expect(badAudit.allValid).toBe(false);
    expect(badAudit.invalidCount).toBe(1);
    expect(badAudit.results.find((r) => r.payoutId === "pay-bad")?.issues[0]).toMatch(/refunded/i);
  });

  it("P0-4 & P0-5: builds exact 7d/30d buckets and keeps KPIs & queues consistent across filters", () => {
    const base = createInitialSuperAdminState();

    const d7 = saSelectors.getExecutiveDashboardData(base, {
      range: "7d",
      market: "all",
      asOfIso: "2026-12-30",
    });
    expect(d7.trends.revenueTrend).toHaveLength(7);
    const d7BucketSum =
      Math.round(d7.trends.revenueTrend.reduce((a, b) => a + b.total, 0) * 100) / 100;
    expect(d7BucketSum).toBe(d7.financial.totalRevenue);

    const d30 = saSelectors.getExecutiveDashboardData(base, {
      range: "30d",
      market: "all",
      asOfIso: "2026-12-30",
    });
    expect(d30.trends.revenueTrend).toHaveLength(6);
    const d30BucketSum =
      Math.round(d30.trends.revenueTrend.reduce((a, b) => a + b.total, 0) * 100) / 100;
    expect(d30BucketSum).toBe(d30.financial.totalRevenue);

    // Organization market filter excludes individual marketplace courses, org payouts, and individual-only learners
    const orgScope = saSelectors.getExecutiveDashboardData(base, {
      range: "all",
      market: "organization",
      asOfIso: "2026-12-30",
    });
    expect(orgScope.kpis.pendingPayoutsCount).toBe(0);
    expect(orgScope.financial.individualCourseRevenue).toBe(0);

    // Individual market filter excludes tenant organizations & org subscriptions
    const indScope = saSelectors.getExecutiveDashboardData(base, {
      range: "all",
      market: "individual",
      asOfIso: "2026-12-30",
    });
    expect(indScope.kpis.totalOrganizations).toBe(0);
    expect(indScope.scoped.subscriptionsCount).toBe(0);
    expect(indScope.financial.orgSubscriptionRevenue).toBe(0);
  });

  it("P0-6: exposes refund reconciliation mismatches explicitly without Math.max masking", () => {
    const base = createInitialSuperAdminState();
    const clean = saSelectors.getExecutiveDashboardData(base, {
      range: "all",
      market: "all",
      asOfIso: "2026-12-30",
    });
    expect(clean.financial.processedRefundAmount).toBe(4499);
    expect(clean.financial.refundedTransactionsAmount).toBe(4499);
    expect(clean.financial.refundReconciliationDelta).toBe(0);
    expect(clean.financial.hasRefundReconciliationMismatch).toBe(false);

    // Introduce divergence (extra processed refund without transaction marked refunded)
    const mismatched = {
      ...base,
      refundRequests: [
        ...(base.refundRequests ?? []),
        {
          id: "ref-extra",
          refundCode: "REF-EXTRA",
          transactionId: "txn-29",
          transactionRef: "TXN-2026-1205",
          channel: "individual_course" as const,
          learnerName: "Sneha Banerjee",
          learnerEmail: "sneha.b@marketplace.example",
          amountUsd: 4999,
          reason: "Test reconciliation mismatch",
          status: "processed" as const,
          requestedAt: "2026-12-27",
          isSimulated: true as const,
          source: "demo" as const,
        },
      ],
    };
    const mm = saSelectors.getExecutiveDashboardData(mismatched, {
      range: "all",
      market: "all",
      asOfIso: "2026-12-30",
    });
    expect(mm.financial.hasRefundReconciliationMismatch).toBe(true);
    expect(mm.financial.refundReconciliationDelta).toBe(4999);
    expect(mm.financial.processedRefundAmount).toBe(9498);
    expect(mm.financial.refundedTransactionsAmount).toBe(4499);
  });

  it("P0-7: neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(sanitizeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("-1+2")).toBe("'-1+2");
    expect(sanitizeCsvCell("@IMPORTXML")).toBe("'@IMPORTXML");
    expect(sanitizeCsvCell("=1+1,2")).toBe("\"'=1+1,2\"");
    expect(sanitizeCsvCell("Normal text")).toBe("Normal text");
    expect(sanitizeCsvCell(125000)).toBe("125000");
    expect(sanitizeCsvCell(-500)).toBe("-500");
  });

  it("renders 7-section HRX navigation without Classic Admin wording and syncs deduplicated alerts", async () => {
    const user = userEvent.setup();
    renderAt("/super-admin");

    expect(await screen.findByRole("heading", { name: "Executive Dashboard" })).toBeInTheDocument();
    expect(screen.queryByText(/Classic(?:al)?\s+Admin/i)).not.toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    expect(within(nav).getByRole("link", { name: "Overview" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Platform Management" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Financial Management" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Analytics & Reports" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Governance & Security" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Operations" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "System Configuration" })).toBeInTheDocument();

    // Action Center shows Failed Payments & Pending Manual Transfers, NOT duplicate Instructor Verification
    const actionCenter = screen.getByRole("region", { name: "Action Center" });
    expect(within(actionCenter).getByText("Failed Payments")).toBeInTheDocument();
    expect(within(actionCenter).getByText("Pending Manual Transfers")).toBeInTheDocument();
    expect(within(actionCenter).queryByText("Instructor Verification Review")).not.toBeInTheDocument();

    const openBadge = within(actionCenter).getByText(/(\d+) Total Open/).textContent;
    const expectedTotal = openBadge?.match(/(\d+)/)?.[1];
    expect(expectedTotal).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Platform alerts" }));
    expect(screen.getByText(`${expectedTotal} total`)).toBeInTheDocument();
  });

  it("supports failed/pending payment drawers, INR queues, filters, and Recent Activity count footer", async () => {
    const user = userEvent.setup();
    renderAt("/super-admin");

    expect(await screen.findByRole("heading", { name: "Executive Dashboard" })).toBeInTheDocument();

    const finSection = screen.getByRole("region", { name: "Financial Overview" });
    expect(within(finSection).getAllByText(/₹/).length).toBeGreaterThanOrEqual(4);
    expect(within(finSection).queryByText(/\$[0-9]/)).not.toBeInTheDocument();

    // Failed Payments preview drawer
    await user.click(within(finSection).getByRole("button", { name: /Failed \(1\)/i }));
    const failedDrawer = await screen.findByRole("dialog", { name: /Failed Payments/i });
    expect(within(failedDrawer).getByText(/TXN-2026-1103/)).toBeInTheDocument();
    await user.click(within(failedDrawer).getByRole("button", { name: "Close drawer" }));

    // Pending Transfers preview drawer
    await user.click(within(finSection).getByRole("button", { name: /Pending Transfers \(1\)/i }));
    const pendingDrawer = await screen.findByRole("dialog", { name: /Pending Manual Transfers/i });
    expect(within(pendingDrawer).getByText(/TXN-2026-1208/)).toBeInTheDocument();
    await user.click(within(pendingDrawer).getByRole("button", { name: "Close drawer" }));

    // Filters update dashboard subtitles honestly
    await user.selectOptions(screen.getByLabelText("Dashboard date range"), "7d");
    expect(screen.getByText(/Daily buckets \(last 7 days\)/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Dashboard market filter"), "individual");
    expect(within(finSection).getByText("Last 7 days")).toBeInTheDocument();

    // Recent Activity tabs, count footer & empty state
    const activitySection = screen.getByRole("region", { name: "Recent Activity" });
    await user.click(within(activitySection).getByRole("button", { name: /Transactions \(INR\)/i }));
    expect(within(activitySection).getByText(/Showing \d+ of \d+ record\(s\)/i)).toBeInTheDocument();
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
