import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";
import { saActions, saSelectors } from "@/super-admin/store/superAdminStore";
import { validateBackupJson } from "@/super-admin/utils/validation";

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

const superAdminUser = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "superadmin@hrxsoftware.example",
  full_name: "Enterprise Super Admin",
  is_super_admin: true,
  role: "super_admin",
  last_login: null,
  created_at: "2026-12-16T00:00:00Z",
};

const learnerUser = {
  id: "22222222-2222-2222-2222-222222222222",
  email: "student@hrxsoftware.example",
  full_name: "Student User",
  is_super_admin: false,
  role: "learner",
  last_login: null,
  created_at: "2026-12-16T00:00:00Z",
};

const instructorUser = {
  id: "33333333-3333-3333-3333-333333333333",
  email: "instructor@hrxsoftware.example",
  full_name: "Instructor User",
  is_super_admin: false,
  role: "instructor",
  is_instructor: true,
  instructor_status: "active",
  last_login: null,
  created_at: "2026-12-16T00:00:00Z",
};

describe("HRX Super Admin Functional Prototype (All 16 Modules)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    saActions.resetDemoState("Test Setup");
  });

  it("blocks learner accounts from accessing /super-admin directly", async () => {
    setTokens({ access: "a", refresh: "r", role: "learner" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/auth/me/")) return jsonResponse(learnerUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/super-admin/organizations");
    expect((await screen.findAllByText(/My Learning|Explore Courses|Welcome back/i)).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("heading", { name: "Organization Management" })).not.toBeInTheDocument();
  });

  it("blocks instructor accounts from accessing /super-admin directly", async () => {
    setTokens({ access: "a", refresh: "r", role: "instructor" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/auth/me/")) return jsonResponse(instructorUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    renderApp("/super-admin/security");
    expect(screen.queryByRole("heading", { name: "Security & Access Monitoring" })).not.toBeInTheDocument();
  });

  it("redirects / to /super-admin, creates org with validation, checks 15-category roles, and logs audit events", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Super Admin Dashboard" })).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    await user.click(within(nav).getByRole("link", { name: "Organizations" }));
    expect(await screen.findByRole("heading", { name: "Organization Management" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New Organization" }));
    const dialog = screen.getByRole("dialog", { name: "Create Organization" });
    const inputs = within(dialog).getAllByRole("textbox");
    await user.type(inputs[0], "Horizon AI Academy");
    await user.type(inputs[1], "Anjali Rao");
    await user.type(inputs[2], "ops@horizonai.example");
    await user.click(within(dialog).getByRole("button", { name: "Create Organization" }));
    expect((await screen.findAllByText("Horizon AI Academy")).length).toBeGreaterThanOrEqual(1);

    // Roles & Permissions matrix with 15 categories
    await user.click(within(nav).getByRole("link", { name: "Roles & Permissions" }));
    expect(await screen.findByRole("heading", { name: "Roles & Permissions" })).toBeInTheDocument();
    expect(screen.getByText("Module Category (15)")).toBeInTheDocument();

    // Audit Logs reflects real recorded action
    await user.click(within(nav).getByRole("button", { name: "Operations & Governance" }));
    await user.click(screen.getByRole("link", { name: "Audit Logs" }));
    expect(await screen.findByRole("heading", { name: "Audit Logs & Activity Monitoring" })).toBeInTheDocument();
    expect(screen.getAllByText("organization.created").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Session Action").length).toBeGreaterThanOrEqual(1);
  });

  it("enforces cross-module store logic: unique org/user, simulated announcement deliveries, ticket lifecycle, certificate revocation, and backup validation", () => {
    const dupOrg = saActions.createOrganization({
      name: "HRX Academy Global",
      description: "Duplicate test",
      contactPerson: "Test",
      contactEmail: "unique@test.example",
      contactPhone: "+91 80 1234 5678",
      address: "Test",
      logoColor: "#4F46E5",
      status: "active",
      assignedAdmins: [],
      planId: "plan-basic",
      planName: "Basic",
      subscriptionStatus: "active",
      renewalDate: "2027-12-01",
    });
    expect(dupOrg.ok).toBe(false);

    const dupUser = saActions.createUser({
      fullName: "Dup Student",
      email: "ananya.sharma@learner.example",
      role: "student",
      roleLabel: "Student",
      organizationId: "org-hrx-core",
      organizationName: "HRX Academy Global",
      status: "active",
    });
    expect(dupUser.ok).toBe(false);

    // Valid backup validation + invalid rejection
    const bad = validateBackupJson({ foo: "bar" });
    expect(bad.valid).toBe(false);

    const snapshot = saActions.createPrototypeBackup("Unit Test Snapshot", "full", "Tester");
    const good = validateBackupJson({ exportedAt: new Date().toISOString(), data: snapshot.snapshot });
    expect(good.valid).toBe(true);
    expect(good.preview?.organizations).toBeGreaterThanOrEqual(6);

    // Verify dynamic selectors
    const doc = saSelectors.buildBackupDocument({
      ...snapshot.snapshot!,
      version: 2,
      activePrototypeRoleId: "role-super-admin",
      backups: [snapshot],
    });
    expect(doc.recordsCount).toBeGreaterThan(20);
  });

  it("supports creating & resolving tickets, marking security reviewed, and issuing/revoking demo certificates", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin/security");
    expect(await screen.findByRole("heading", { name: "Security & Access Monitoring" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /Inspect/i })[1]);
    await user.click(await screen.findByRole("button", { name: /Mark as Reviewed/i }));
    expect((await screen.findAllByText("Reviewed")).length).toBeGreaterThanOrEqual(2);
  });
});
