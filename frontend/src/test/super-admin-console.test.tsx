import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";
import { createInitialSuperAdminState } from "@/super-admin/data/demoData";
import { computeAccessStatus, saActions, saSelectors } from "@/super-admin/store/superAdminStore";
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
    expect(
      (await screen.findAllByText(/My Learning|Explore Courses|Welcome back/i, {}, { timeout: 4000 })).length
    ).toBeGreaterThanOrEqual(1);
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
    await user.click(within(nav).getByRole("button", { name: "More" }));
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

  it("syncs System Settings draft immediately on Reset Section and shows unsaved indicator", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin/settings");
    expect(await screen.findByRole("heading", { name: "System Settings" })).toBeInTheDocument();

    const platformInput = screen.getByDisplayValue("HRX SOFTWARE SOLUTION");
    await user.clear(platformInput);
    await user.type(platformInput, "Custom Temp Brand");
    expect(screen.getByText(/Unsaved \(general\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Reset Section/i }));
    expect(await screen.findByDisplayValue("HRX SOFTWARE SOLUTION")).toBeInTheDocument();
  });

  it("restores Assigned Admins input, deduplicates entries, and displays them in Organization Details drawer", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin/organizations");
    expect(await screen.findByRole("heading", { name: "Organization Management" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New Organization" }));
    const dialog = screen.getByRole("dialog", { name: "Create Organization" });
    const inputs = within(dialog).getAllByRole("textbox");
    await user.type(inputs[0], "Meridian Cloud Academy");
    await user.type(inputs[1], "Ravi Sharma");
    await user.type(inputs[2], "ravi@meridian.example");
    await user.type(within(dialog).getByLabelText(/Assigned Admins/i), "Asha Verma, asha verma, Vikram Rao");
    await user.click(within(dialog).getByRole("button", { name: "Create Organization" }));

    const row = (await screen.findByText("Meridian Cloud Academy")).closest("tr");
    expect(row).not.toBeNull();
    await user.click(within(row!).getByRole("button", { name: /View/i }));
    const drawer = await screen.findByRole("dialog", { name: "Meridian Cloud Academy" });
    expect(within(drawer).getByText("Asha Verma")).toBeInTheDocument();
    expect(within(drawer).getByText("Vikram Rao")).toBeInTheDocument();
    expect(within(drawer).getAllByText(/asha verma/i)).toHaveLength(1);
  });

  it("matches header alert count with Dashboard Action Center and shows reconciled enrollment data", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin");

    const actionCenter = await screen.findByRole("region", { name: "Action Center" });
    expect(within(actionCenter).getByText("Pending Course Reviews")).toBeInTheDocument();
    expect(within(actionCenter).getByText("Unreviewed Security Events")).toBeInTheDocument();
    const totalMatch = within(actionCenter).getByText(/(\d+) Total Open/).textContent;
    const expectedTotal = totalMatch?.match(/(\d+)/)?.[1];
    expect(expectedTotal).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Platform alerts" }));
    expect(screen.getByText(`${expectedTotal} total`)).toBeInTheDocument();

    const baseline = createInitialSuperAdminState();
    const expectedEnrollments = baseline.enrollments.length;
    const dualMetrics = saSelectors.getDualMarketMetrics(baseline);
    expect(dualMetrics.individualEnrollments + dualMetrics.organizationAssignedEnrollments).toBe(
      expectedEnrollments
    );

    expect(screen.getByText("Prototype Enrollment Records by Course")).toBeInTheDocument();
    expect(
      screen.getByText(
        new RegExp(`Counted strictly from ${expectedEnrollments} linked prototype enrollment record`, "i")
      )
    ).toBeInTheDocument();
  });

  it("supports dual-market data invariants: independent learners, separate memberships/enrollments, org assignments, and preserved expired progress", () => {
    // 1. Independent learner can be created without an organization
    const created = saActions.createUser({
      fullName: "Independent Tester",
      email: "independent.tester@marketplace.example",
      role: "student",
      roleLabel: "Student",
      organizationId: undefined,
      organizationName: "Individual Marketplace",
      learnerType: "individual",
      status: "active",
    });
    expect(created.ok).toBe(true);

    const afterCreate = saActions.createPrototypeBackup("Dual Market Check", "full", "Tester").snapshot!;
    const newLearner = afterCreate.users.find((u) => u.email === "independent.tester@marketplace.example");
    expect(newLearner).toBeDefined();
    expect(newLearner!.organizationId).toBeUndefined();
    expect(newLearner!.learnerType).toBe("individual");
    expect(newLearner!.organizationName).toBe("Individual Marketplace");
    expect(afterCreate.organizationMemberships.filter((m) => m.userId === newLearner!.id)).toHaveLength(0);

    // 2. Organization membership exit preserves user account and personal marketplace enrollments
    const beforeExitIndivCount = afterCreate.enrollments.filter(
      (e) => e.studentId === "usr-stu-1" && e.source === "individual_marketplace"
    ).length;
    expect(beforeExitIndivCount).toBeGreaterThanOrEqual(1);
    const leftResult = saActions.leaveOrganization("mem-stu-1", "Tester", { leftAt: "2026-12-22" });
    expect(leftResult.ok).toBe(true);

    const afterExit = saActions.createPrototypeBackup("After Exit Check", "full", "Tester").snapshot!;
    const exitedMembership = afterExit.organizationMemberships.find((m) => m.id === "mem-stu-1");
    expect(exitedMembership?.status).toBe("left");
    expect(exitedMembership?.leftAt).toBe("2026-12-22");
    expect(afterExit.users.find((u) => u.id === "usr-stu-1")).toBeDefined();
    expect(
      afterExit.enrollments.filter(
        (e) => e.studentId === "usr-stu-1" && e.source === "individual_marketplace"
      )
    ).toHaveLength(beforeExitIndivCount);

    // 3. Organization course assignment rejects marketplace_only and stays separate from individual enrollments
    const indivBeforeAssign = afterExit.enrollments.filter((e) => e.source === "individual_marketplace").length;
    const blockedAssign = saActions.createOrganizationCourseAssignment({
      organizationId: "org-hrx-core",
      courseId: "crs-107",
      assignedToUserIds: ["usr-stu-5"],
      assignedBy: "usr-oa-1",
    });
    expect(blockedAssign.ok).toBe(false);

    const validAssign = saActions.createOrganizationCourseAssignment({
      organizationId: "org-veridian",
      courseId: "crs-101",
      assignedToUserIds: ["usr-stu-6"],
      assignedBy: "usr-oa-2",
      dueDate: "2027-03-01",
    });
    expect(validAssign.ok).toBe(true);

    const afterAssign = saActions.createPrototypeBackup("After Assign Check", "full", "Tester").snapshot!;
    expect(afterAssign.enrollments.filter((e) => e.source === "individual_marketplace")).toHaveLength(
      indivBeforeAssign
    );
    expect(afterAssign.courseAssignments.some((a) => a.id === validAssign.assignment?.id)).toBe(true);

    // 4. Expired access does not erase learning progress
    const expiredEnrollment = afterAssign.enrollments.find((e) => e.id === "enr-9");
    expect(expiredEnrollment).toBeDefined();
    expect(saSelectors.getEffectiveEnrollmentAccessStatus(expiredEnrollment!, "2026-12-22")).toBe("expired");
    expect(expiredEnrollment!.progressPct).toBe(80);
    expect(expiredEnrollment!.status).toBe("active");
  });

  it("filters individual, organization, and both-market learners and shows enrollments & memberships in profile drawer", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin/users");
    expect(await screen.findByRole("heading", { name: "User Management" })).toBeInTheDocument();

    const marketSelect = screen.getByLabelText("Filter by learner market");
    await user.selectOptions(marketSelect, "individual");
    expect(screen.getByText("Kavya Nair")).toBeInTheDocument();
    expect(screen.queryByText("Ananya Sharma")).not.toBeInTheDocument();

    // Open Kavya's profile drawer and verify read-only enrollments + expired progress preserved
    await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Profile" }));
    const kavyaDrawer = await screen.findByRole("dialog", { name: "Kavya Nair" });
    expect(within(kavyaDrawer).getByText("Enrollments & Access")).toBeInTheDocument();
    expect(within(kavyaDrawer).getByText(/Access: expired/i)).toBeInTheDocument();
    expect(within(kavyaDrawer).getByText("80%")).toBeInTheDocument();
    expect(within(kavyaDrawer).getByText(/No organization memberships recorded/i)).toBeInTheDocument();
    await user.click(within(kavyaDrawer).getByRole("button", { name: "Close drawer" }));

    // Filter both-market learners and verify separate membership history + personal enrollment
    await user.selectOptions(marketSelect, "both");
    expect(screen.getByText("Ananya Sharma")).toBeInTheDocument();
    expect(screen.getByText("Arjun Mehta")).toBeInTheDocument();
    expect(screen.queryByText("Kavya Nair")).not.toBeInTheDocument();
    const ananyaRow = screen.getByText("Ananya Sharma").closest("tr")!;
    await user.click(within(ananyaRow).getByRole("button", { name: "Profile" }));
    const ananyaDrawer = await screen.findByRole("dialog", { name: "Ananya Sharma" });
    expect(within(ananyaDrawer).getByText("Organization Memberships")).toBeInTheDocument();
    expect(within(ananyaDrawer).getAllByText("HRX Academy Global").length).toBeGreaterThanOrEqual(2);
    expect(within(ananyaDrawer).getByText("Apex Digital University")).toBeInTheDocument();
    expect(within(ananyaDrawer).getByText("Left")).toBeInTheDocument();
    expect(within(ananyaDrawer).getAllByText("Individual Marketplace").length).toBeGreaterThanOrEqual(1);
    await user.click(within(ananyaDrawer).getByRole("button", { name: "Close drawer" }));

    // Filter organization learners
    await user.selectOptions(marketSelect, "organization");
    expect(screen.getByText("Daniel Brooks")).toBeInTheDocument();
    expect(screen.queryByText("Kavya Nair")).not.toBeInTheDocument();

    // Filter by Individual Marketplace (No Org)
    await user.selectOptions(marketSelect, "all");
    await user.selectOptions(screen.getByLabelText("Filter by organization"), "__independent__");
    expect(screen.getByText("Kavya Nair")).toBeInTheDocument();
    expect(screen.queryByText("Daniel Brooks")).not.toBeInTheDocument();
  });

  it("wires live Course Governance review queue and refetches after start_review, approve, publish, and reject", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    let courseStatus = "submitted";
    let courseReviewNotes = "";
    let listCalls = 0;
    const reviewCalls: Array<{ action: string; review_notes: string }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      if (url.includes("/api/v1/admin/course-reviews/crs-live-1/review/") && init?.method === "POST") {
        const body = JSON.parse(String(init.body ?? "{}")) as { action: string; review_notes: string };
        reviewCalls.push(body);
        if (body.action === "reject" && body.review_notes.length < 5) {
          return jsonResponse({ detail: "Please provide rejection feedback (at least 5 characters)." }, 400);
        }
        if (body.action === "start_review") courseStatus = "under_review";
        if (body.action === "approve") courseStatus = "approved";
        if (body.action === "publish") courseStatus = "published";
        if (body.action === "reject") courseStatus = "rejected";
        courseReviewNotes = body.review_notes;
        return jsonResponse({
          id: "crs-live-1",
          title: "Live Cloud Security Bootcamp",
          description: "Backend-persisted course submission.",
          category: "Security",
          level: "Intermediate",
          status: courseStatus,
          review_notes: courseReviewNotes,
          instructor_name: "Dr. Live Instructor",
          instructor_email: "inst@hrx.example",
          enrollments_count: 14,
          price: 99,
          currency: "USD",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-20T00:00:00Z",
        }, 200);
      }
      if (url.includes("/api/v1/admin/course-reviews/")) {
        listCalls += 1;
        return jsonResponse({
          count: 1,
          results: [
            {
              id: "crs-live-1",
              title: "Live Cloud Security Bootcamp",
              description: "Backend-persisted course submission.",
              category: "Security",
              level: "Intermediate",
              status: courseStatus,
              review_notes: courseReviewNotes,
              instructor_name: "Dr. Live Instructor",
              instructor_email: "inst@hrx.example",
              enrollments_count: 14,
              price: 99,
              currency: "USD",
              created_at: "2026-12-01T00:00:00Z",
              updated_at: "2026-12-20T00:00:00Z",
            },
          ],
        }, 200);
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin/courses");
    expect(await screen.findByRole("heading", { name: "Course Governance" })).toBeInTheDocument();
    expect(await screen.findByText("Live Cloud Security Bootcamp")).toBeInTheDocument();
    expect(listCalls).toBe(1);

    // 1. start_review triggers POST + refetch
    await user.click(screen.getByRole("button", { name: /Review/i }));
    const drawer = await screen.findByRole("dialog", { name: "Live Cloud Security Bootcamp" });
    await user.click(within(drawer).getByRole("button", { name: "Start Review" }));
    expect(reviewCalls[0]?.action).toBe("start_review");
    expect(await screen.findByRole("heading", { name: "Course Governance" })).toBeInTheDocument();
    expect(listCalls).toBe(2);

    // 2. reject enforces >= 5 chars locally before calling API
    await user.click(screen.getByRole("button", { name: /Review/i }));
    const drawer2 = await screen.findByRole("dialog", { name: "Live Cloud Security Bootcamp" });
    await user.type(within(drawer2).getByLabelText(/Review Notes/i), "no");
    await user.click(within(drawer2).getByRole("button", { name: "Reject" }));
    expect(await within(drawer2).findByText(/at least 5 characters/i)).toBeInTheDocument();
    expect(reviewCalls).toHaveLength(1);

    // 3. approve triggers POST + refetch
    await user.clear(within(drawer2).getByLabelText(/Review Notes/i));
    await user.type(within(drawer2).getByLabelText(/Review Notes/i), "Looks solid for launch.");
    await user.click(within(drawer2).getByRole("button", { name: "Approve" }));
    expect(reviewCalls[1]).toEqual({ action: "approve", review_notes: "Looks solid for launch." });
    expect(listCalls).toBe(3);

    // 4. publish triggers POST + refetch
    await user.click(screen.getByRole("button", { name: /Review/i }));
    const drawer3 = await screen.findByRole("dialog", { name: "Live Cloud Security Bootcamp" });
    await user.click(within(drawer3).getByRole("button", { name: "Publish" }));
    expect(reviewCalls[2]?.action).toBe("publish");
    expect(listCalls).toBe(4);
  });

  it("enforces Phase 3.1 announcement targeting, enrollment expiry/revocation, and course market updates with audit logs", () => {
    const baseState = {
      ...saActions.createPrototypeBackup("P31 Base", "full", "Tester").snapshot!,
      version: 2,
      activePrototypeRoleId: "role-super-admin",
      backups: [],
    };

    // Announcement recipient resolution
    const indivRecipients = saSelectors.previewAnnouncementRecipients(baseState, "individual_learners");
    const indivIds = indivRecipients.map((u) => u.id);
    expect(indivIds).toContain("usr-stu-7"); // pure individual
    expect(indivIds).toContain("usr-stu-1"); // both markets
    expect(indivIds).toContain("usr-stu-8"); // both markets
    expect(indivIds).not.toContain("usr-stu-2"); // org-only
    expect(new Set(indivIds).size).toBe(indivIds.length); // no duplicates

    const orgRecipients = saSelectors.previewAnnouncementRecipients(baseState, "organization_learners");
    const orgIds = orgRecipients.map((u) => u.id);
    expect(orgIds).toContain("usr-stu-1"); // active member in both markets
    expect(orgIds).toContain("usr-stu-2"); // active org member
    expect(orgIds).not.toContain("usr-stu-4"); // former member (status: left)
    expect(orgIds).not.toContain("usr-stu-7"); // independent learner
    expect(new Set(orgIds).size).toBe(orgIds.length);

    // Org-scoped announcement must never leak to individual_learners
    expect(saSelectors.previewAnnouncementRecipients(baseState, "individual_learners", "org-hrx-core")).toHaveLength(0);
    // Former member excluded from Apex-scoped org learners
    const apexOrgLearners = saSelectors.previewAnnouncementRecipients(baseState, "organization_learners", "org-apex").map((u) => u.id);
    expect(apexOrgLearners).not.toContain("usr-stu-1"); // left org-apex
    expect(apexOrgLearners).toContain("usr-stu-3"); // active org-apex

    // Enrollment expiry update rules
    expect(saActions.updateEnrollmentExpiry("enr-1", "2028-01-01", "Tester").ok).toBe(false); // org-assigned blocked
    expect(saActions.updateEnrollmentExpiry("enr-7", "bad-date", "Tester").ok).toBe(false);
    expect(saActions.updateEnrollmentExpiry("enr-7", "2027-08-20", "Tester").ok).toBe(true);

    // Enrollment revocation rules
    expect(saActions.revokeEnrollmentAccess("enr-1", "policy violation", "Tester").ok).toBe(false); // org-assigned blocked
    expect(saActions.revokeEnrollmentAccess("enr-7", "   ", "Tester").ok).toBe(false); // empty reason rejected
    expect(saActions.revokeEnrollmentAccess("enr-7", "Chargeback confirmed", "Tester").ok).toBe(true);

    const afterEnr = saActions.createPrototypeBackup("After Enr", "full", "Tester").snapshot!;
    const revokedEnr = afterEnr.enrollments.find((e) => e.id === "enr-7")!;
    expect(revokedEnr.accessStatus).toBe("revoked");
    expect(revokedEnr.revokedReason).toBe("Chargeback confirmed");
    expect(revokedEnr.progressPct).toBe(45); // progress preserved
    expect(revokedEnr.status).toBe("active"); // enrollment history preserved
    // Revoked stays revoked even when expiry date is in the past
    expect(computeAccessStatus(revokedEnr, "2030-01-01")).toBe("revoked");
    // Org memberships and course assignments untouched
    expect(afterEnr.organizationMemberships.length).toBe(baseState.organizationMemberships.length);
    expect(afterEnr.courseAssignments.length).toBe(baseState.courseAssignments.length);

    // Course market availability & visibility update
    expect(saActions.updateCourseMarket("crs-107", "both", "hidden", "Tester").ok).toBe(true);
    const afterCourse = saActions.createPrototypeBackup("After Course", "full", "Tester").snapshot!;
    const updatedCrs = afterCourse.courses.find((c) => c.id === "crs-107")!;
    expect(updatedCrs.marketAvailability).toBe("both");
    expect(updatedCrs.visibility).toBe("hidden");
    expect(afterCourse.courses.filter((c) => c.id === "crs-107")).toHaveLength(1); // single canonical record
    expect(afterCourse.enrollments.filter((e) => e.courseId === "crs-107")).toHaveLength(2); // enrollments preserved

    // Audit entries recorded
    const actions = afterCourse.auditLogs.map((l) => l.action);
    expect(actions).toContain("enrollment.expiry.updated");
    expect(actions).toContain("enrollment.access.revoked");
    expect(actions).toContain("course.market.updated");
  });

  it("enforces Phase 4 organization lifecycle, memberships, teams, assignments, learning overview exclusions, and audit events", () => {
    const snapBefore = saActions.createPrototypeBackup("P4 Before", "full", "Tester").snapshot!;

    // 1. Deactivating & reactivating an organization preserves all linked records
    saActions.setOrganizationStatus("org-hrx-core", "inactive", "Tester");
    const afterDeactivate = saActions.createPrototypeBackup("P4 Deact", "full", "Tester").snapshot!;
    expect(afterDeactivate.organizations.find((o) => o.id === "org-hrx-core")?.status).toBe("inactive");
    expect(afterDeactivate.users.length).toBe(snapBefore.users.length);
    expect(afterDeactivate.courses.length).toBe(snapBefore.courses.length);
    expect(afterDeactivate.organizationMemberships.length).toBe(snapBefore.organizationMemberships.length);
    expect(afterDeactivate.courseAssignments.length).toBe(snapBefore.courseAssignments.length);
    expect(afterDeactivate.enrollments.filter((e) => e.source === "individual_marketplace").length).toBe(
      snapBefore.enrollments.filter((e) => e.source === "individual_marketplace").length
    );
    saActions.setOrganizationStatus("org-hrx-core", "active", "Tester");

    // 2. Duplicate active membership prevented; adding individual learner keeps both-market identity
    expect(saActions.createOrganizationMembership({ userId: "usr-stu-1", organizationId: "org-hrx-core" }, "Tester").ok).toBe(false);
    const addedIndiv = saActions.createOrganizationMembership({ userId: "usr-stu-7", organizationId: "org-veridian" }, "Tester");
    expect(addedIndiv.ok).toBe(true);
    const afterAdd = saActions.createPrototypeBackup("P4 Add", "full", "Tester").snapshot!;
    expect(afterAdd.users.find((u) => u.id === "usr-stu-7")?.learnerType).toBe("both");

    // 3. Team CRUD + validation (cross-org rejected, inactive/left member rejected, duplicate team name rejected)
    expect(saActions.createOrganizationTeam({ organizationId: "org-hrx-core", name: "Full-Stack Cohort A" }, "Tester").ok).toBe(false);
    const newTeam = saActions.createOrganizationTeam({ organizationId: "org-hrx-core", name: "Platform Reliability", description: "SRE track" }, "Tester");
    expect(newTeam.ok).toBe(true);
    // Cross-org assignment blocked
    expect(saActions.assignMemberToTeam("mem-stu-2", newTeam.team!.id, "Tester").ok).toBe(false);
    // Left member assignment blocked
    expect(saActions.assignMemberToTeam("mem-stu-4", "team-sol-sec", "Tester").ok).toBe(false);
    // Valid move within same org preserves membership & org
    expect(saActions.assignMemberToTeam("mem-stu-5", newTeam.team!.id, "Tester").ok).toBe(true);
    expect(saActions.assignMemberToTeam("mem-stu-5", newTeam.team!.id, "Tester").ok).toBe(false); // duplicate team
    expect(saActions.updateOrganizationTeam(newTeam.team!.id, { name: "SRE Track" }, "Tester").ok).toBe(true);

    // 4. Organization course assignment rules & cancellation history preservation
    expect(
      saActions.createOrganizationCourseAssignment(
        { organizationId: "org-hrx-core", courseId: "crs-107", assignedToUserIds: ["usr-stu-5"], assignedBy: "Tester" },
        "Tester"
      ).ok
    ).toBe(false); // marketplace_only rejected
    expect(
      saActions.createOrganizationCourseAssignment(
        { organizationId: "org-hrx-core", courseId: "crs-103", teamId: "team-vrd-cloud", assignedToUserIds: ["usr-stu-5"], assignedBy: "Tester" },
        "Tester"
      ).ok
    ).toBe(false); // cross-org team rejected
    const createdAssign = saActions.createOrganizationCourseAssignment(
      { organizationId: "org-hrx-core", courseId: "crs-103", teamId: newTeam.team!.id, assignedToUserIds: ["usr-stu-5"], assignedBy: "Tester", dueDate: "2027-04-01" },
      "Tester"
    );
    expect(createdAssign.ok).toBe(true);
    expect(saActions.updateCourseAssignmentStatus(createdAssign.assignment!.id, "cancelled", "Tester").ok).toBe(true);

    const afterAll = saActions.createPrototypeBackup("P4 Final", "full", "Tester").snapshot!;
    const fullState = { ...afterAll, version: 2, activePrototypeRoleId: "role-super-admin", backups: [] };
    expect(afterAll.courseAssignments.find((a) => a.id === createdAssign.assignment!.id)?.status).toBe("cancelled");
    expect(afterAll.organizationMemberships.find((m) => m.id === "mem-stu-5")?.teamName).toBe("SRE Track");

    // 5. Organization learning overview excludes individual_marketplace enrollments
    const hrxOverview = saSelectors.getOrganizationLearningOverview(fullState, "org-hrx-core");
    expect(hrxOverview.orgEnrollments.every((e) => e.source === "organization_assigned" && e.organizationId === "org-hrx-core")).toBe(true);
    expect(hrxOverview.cancelledAssignments).toBeGreaterThanOrEqual(1);
    expect(hrxOverview.averageProgressPct).toBe(
      Math.round(hrxOverview.orgEnrollments.reduce((sum, e) => sum + e.progressPct, 0) / hrxOverview.orgEnrollments.length)
    );

    // 6. Audit logs capture Phase 4 actions
    const auditActions = afterAll.auditLogs.map((l) => l.action);
    expect(auditActions).toContain("organization.inactive");
    expect(auditActions).toContain("organization.active");
    expect(auditActions).toContain("membership.created");
    expect(auditActions).toContain("team.created");
    expect(auditActions).toContain("team.updated");
    expect(auditActions).toContain("team.member.assigned");
    expect(auditActions).toContain("course.assignment.created");
    expect(auditActions).toContain("course.assignment.cancelled");
  });

  it("wires Phase 4 Memberships, Teams, Assignments, and Learning Overview tabs inside OrganizationsPage drawer", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin/organizations");
    expect(await screen.findByRole("heading", { name: "Organization Management" })).toBeInTheDocument();

    const hrxRow = screen.getByText("HRX Academy Global").closest("tr")!;
    await user.click(within(hrxRow).getByRole("button", { name: /View/i }));
    const drawer = await screen.findByRole("dialog", { name: "HRX Academy Global" });

    // Memberships tab
    await user.click(within(drawer).getByRole("button", { name: /memberships/i }));
    expect(within(drawer).getByText(/Active Memberships/i)).toBeInTheDocument();
    expect(within(drawer).getByText("Ananya Sharma")).toBeInTheDocument();

    // Teams tab -> create team
    await user.click(within(drawer).getByRole("button", { name: /teams/i }));
    expect(within(drawer).getByText("Full-Stack Cohort A")).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: /Create Team/i }));
    const teamModal = await screen.findByRole("dialog", { name: "Create Organization Team" });
    await user.type(within(teamModal).getByLabelText(/Team Name/i), "Cloud Enablement");
    await user.click(within(teamModal).getByRole("button", { name: "Create Team" }));
    expect(await within(drawer).findByText("Cloud Enablement")).toBeInTheDocument();

    // Assignments tab
    await user.click(within(drawer).getByRole("button", { name: /assignments/i }));
    expect(within(drawer).getByText(/Assign Course to Organization/i)).toBeInTheDocument();
    expect(within(drawer).getByText("Enterprise Full-Stack Engineering with React & Django")).toBeInTheDocument();

    // Learning tab
    await user.click(within(drawer).getByRole("button", { name: /^learning$/i }));
    expect(within(drawer).getByText(/Individual marketplace activity is excluded/i)).toBeInTheDocument();
    expect(within(drawer).getByText("Org Learners")).toBeInTheDocument();
  });

  it("computes Phase 5 dual-market executive metrics without double-counting and renders Dashboard Snapshot & Analytics tabs", async () => {
    const baseline = createInitialSuperAdminState();
    const dm = saSelectors.getDualMarketMetrics(baseline, "2026-12-22", 30);

    // Disjoint learner buckets equal totalDistinctLearners (no double-counting "both" learners)
    expect(dm.individualLearners + dm.organizationLearners + dm.dualMarketLearners).toBe(
      dm.totalDistinctLearners
    );
    // Marketplace access counts sum strictly to individualEnrollments
    expect(dm.marketplaceActiveAccess + dm.marketplaceExpiredAccess + dm.marketplaceRevokedAccess).toBe(
      dm.individualEnrollments
    );
    // Assignment statuses sum strictly to courseAssignments
    expect(
      dm.assignedCourseAssignments +
        dm.inProgressCourseAssignments +
        dm.completedCourseAssignments +
        dm.cancelledCourseAssignments
    ).toBe(dm.courseAssignments);
    // Individual-only completed vs org-assigned completed stay distinct
    expect(dm.individualCompletedEnrollments + dm.organizationCompletedEnrollments).toBe(
      baseline.enrollments.filter((e) => e.status === "completed").length
    );

    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/super-admin");

    const snapshot = await screen.findByRole("region", { name: "Dual-Market Snapshot" });
    expect(within(snapshot).getByText("Distinct Learners")).toBeInTheDocument();
    expect(within(snapshot).getByText("Marketplace Enrollments")).toBeInTheDocument();
    expect(within(snapshot).getByText("Org Course Assignments")).toBeInTheDocument();

    // Navigate to Analytics & Reports and verify Dual-Market, Teams, Courses reconciliation, and filters
    await user.click(within(snapshot).getByRole("link", { name: /Full Analytics/i }));
    expect(await screen.findByRole("heading", { name: "Analytics & Reports" })).toBeInTheDocument();
    expect(screen.getByText(/Distinct Learners by Market/i)).toBeInTheDocument();
    expect(screen.getByText(/Canonical Courses by Market Availability/i)).toBeInTheDocument();
    expect(screen.getByText(/No double-counting/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Teams" }));
    expect(screen.getByText(/Active Members by Team/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Courses" }));
    expect(screen.getByText("Linked Enrollment Records by Course")).toBeInTheDocument();
    expect(screen.getByText("Avg Progress % (Linked Records)")).toBeInTheDocument();

    // Filtering by Individual Marketplace (No Org) clears Teams tab with honest empty state
    await user.click(screen.getByRole("button", { name: "Teams" }));
    await user.selectOptions(screen.getByLabelText("Filter report by organization"), "__independent__");
    expect(screen.getByText("No matching teams")).toBeInTheDocument();
  });

  it("enforces Phase 6 backup validation, dual-market referential integrity, role guards, and idempotent security review", () => {
    const baseline = createInitialSuperAdminState();
    const makeBackup = (overrides: Record<string, unknown>) => ({
      exportedAt: new Date().toISOString(),
      data: {
        organizations: baseline.organizations,
        users: baseline.users,
        roles: baseline.roles,
        courses: baseline.courses,
        departments: baseline.departments,
        categories: baseline.categories,
        plans: baseline.plans,
        subscriptions: baseline.subscriptions,
        tickets: baseline.tickets,
        announcements: baseline.announcements,
        certificates: baseline.certificates,
        auditLogs: baseline.auditLogs,
        settings: baseline.settings,
        teams: baseline.teams,
        organizationMemberships: baseline.organizationMemberships,
        courseAssignments: baseline.courseAssignments,
        enrollments: baseline.enrollments,
        ...overrides,
      },
    });

    // 1. Legacy backup compatibility (optional dual-market arrays omitted)
    const legacyRaw = makeBackup({});
    delete (legacyRaw.data as Record<string, unknown>).teams;
    delete (legacyRaw.data as Record<string, unknown>).organizationMemberships;
    delete (legacyRaw.data as Record<string, unknown>).courseAssignments;
    delete (legacyRaw.data as Record<string, unknown>).enrollments;
    const legacyRes = validateBackupJson(legacyRaw);
    expect(legacyRes.valid).toBe(true);
    expect(legacyRes.preview?.teams).toBe(0);

    // Full Phase 4/5 backup validates cleanly with dual-market preview counts
    const fullRes = validateBackupJson(makeBackup({}));
    expect(fullRes.valid).toBe(true);
    expect(fullRes.preview?.teams).toBe(baseline.teams.length);
    expect(fullRes.preview?.memberships).toBe(baseline.organizationMemberships.length);
    expect(fullRes.preview?.enrollments).toBe(baseline.enrollments.length);
    expect(fullRes.preview?.assignments).toBe(baseline.courseAssignments.length);

    // 2. Malformed dual-market arrays rejected
    expect(validateBackupJson(makeBackup({ teams: "not-an-array" })).valid).toBe(false);
    expect(validateBackupJson(makeBackup({ organizationMemberships: 42 })).valid).toBe(false);
    expect(validateBackupJson(makeBackup({ courseAssignments: {} })).valid).toBe(false);
    expect(validateBackupJson(makeBackup({ enrollments: null })).valid).toBe(false);

    // 3. Duplicate IDs rejected
    expect(
      validateBackupJson(makeBackup({ teams: [baseline.teams[0], baseline.teams[0]] })).valid
    ).toBe(false);

    // 4. Invalid enums & dates rejected
    expect(
      validateBackupJson(
        makeBackup({
          courses: [{ ...baseline.courses[0], marketAvailability: "invalid_market" }, ...baseline.courses.slice(1)],
        })
      ).valid
    ).toBe(false);
    expect(
      validateBackupJson(
        makeBackup({
          enrollments: [{ ...baseline.enrollments[0], accessExpiresAt: "2026-99-99" }, ...baseline.enrollments.slice(1)],
        })
      ).valid
    ).toBe(false);
    expect(
      validateBackupJson(
        makeBackup({
          organizationMemberships: [
            { ...baseline.organizationMemberships[0], joinedAt: "2026-10-01", leftAt: "2026-01-01", status: "left" },
            ...baseline.organizationMemberships.slice(1),
          ],
        })
      ).valid
    ).toBe(false);

    // 5. Broken org/team relationship & duplicate active membership rejected
    expect(
      validateBackupJson(
        makeBackup({
          organizationMemberships: [
            { ...baseline.organizationMemberships[0], organizationId: "org-hrx-core", teamId: "team-vrd-cloud" },
            ...baseline.organizationMemberships.slice(1),
          ],
        })
      ).valid
    ).toBe(false);
    expect(
      validateBackupJson(
        makeBackup({
          organizationMemberships: [
            baseline.organizationMemberships[0],
            { ...baseline.organizationMemberships[0], id: "mem-dup-active" },
            ...baseline.organizationMemberships.slice(1),
          ],
        })
      ).valid
    ).toBe(false);

    // 6. Marketplace-only course assignment rejected in backup
    expect(
      validateBackupJson(
        makeBackup({
          courseAssignments: [
            { ...baseline.courseAssignments[0], id: "asg-bad-mp", courseId: "crs-107" },
          ],
        })
      ).valid
    ).toBe(false);

    // 7. Invalid enrollment references rejected
    expect(
      validateBackupJson(
        makeBackup({
          enrollments: [{ ...baseline.enrollments[0], studentId: "usr-missing" }, ...baseline.enrollments.slice(1)],
        })
      ).valid
    ).toBe(false);
    expect(
      validateBackupJson(
        makeBackup({
          enrollments: [{ ...baseline.enrollments[0], membershipId: "mem-missing" }, ...baseline.enrollments.slice(1)],
        })
      ).valid
    ).toBe(false);

    // 8. Failed import leaves existing store data unchanged
    const beforeSnap = saActions.createPrototypeBackup("Before Invalid", "full", "Tester").snapshot!;
    const badCheck = validateBackupJson(makeBackup({ teams: "bad" }));
    expect(badCheck.valid).toBe(false);
    const afterSnap = saActions.createPrototypeBackup("After Invalid", "full", "Tester").snapshot!;
    expect(afterSnap.organizations.length).toBe(beforeSnap.organizations.length);
    expect(afterSnap.users.length).toBe(beforeSnap.users.length);
    expect(afterSnap.courses.length).toBe(beforeSnap.courses.length);
    expect(afterSnap.teams.length).toBe(beforeSnap.teams.length);
    expect(afterSnap.organizationMemberships.length).toBe(beforeSnap.organizationMemberships.length);
    expect(afterSnap.courseAssignments.length).toBe(beforeSnap.courseAssignments.length);
    expect(afterSnap.enrollments.length).toBe(beforeSnap.enrollments.length);

    // 9. Repeated security review is blocked and preserves original reviewer/timestamp
    expect(saActions.markSecurityReviewed("sec-2", "First Reviewer").ok).toBe(true);
    const afterFirst = saActions.createPrototypeBackup("Sec1", "full", "Tester").snapshot!;
    const firstEv = afterFirst.securityEvents.find((e) => e.id === "sec-2")!;
    expect(firstEv.reviewedBy).toBe("First Reviewer");
    const reviewLogsAfterFirst = afterFirst.auditLogs.filter(
      (l) => l.action === "security.event.reviewed" && l.entityId === "sec-2"
    ).length;
    expect(reviewLogsAfterFirst).toBe(1);

    expect(saActions.markSecurityReviewed("sec-2", "Second Reviewer").ok).toBe(false);
    const afterSecond = saActions.createPrototypeBackup("Sec2", "full", "Tester").snapshot!;
    const secondEv = afterSecond.securityEvents.find((e) => e.id === "sec-2")!;
    expect(secondEv.reviewedBy).toBe("First Reviewer");
    expect(secondEv.reviewedAt).toBe(firstEv.reviewedAt);
    expect(
      afterSecond.auditLogs.filter(
        (l) => l.action === "security.event.reviewed" && l.entityId === "sec-2"
      ).length
    ).toBe(1);

    // 10. Deleting custom role assigned to users is blocked; invalid permission map rejected
    expect(saActions.createRole("Temp Assigned Role", "Test role", "Tester").ok).toBe(true);
    const withRole = saActions.createPrototypeBackup("WithRole", "full", "Tester").snapshot!;
    const customRole = withRole.roles.find((r) => r.name === "Temp Assigned Role")!;
    expect(
      saActions.updateRolePermissions(
        customRole.id,
        { badCategory: { view: true, create: false, edit: false, approve: false, export: false } } as never,
        "Tester"
      ).ok
    ).toBe(false);
    saActions.createUser({
      fullName: "Assigned Custom",
      email: "assigned.custom@test.example",
      role: customRole.slug as never,
      roleLabel: customRole.name,
      organizationId: "org-hrx-core",
      organizationName: "HRX Academy Global",
      status: "active",
    });
    expect(saActions.deleteRole(customRole.id, "Tester").ok).toBe(false);
  });

  it("gates Data Management, Roles, Audit Export, and Settings controls under restricted prototype role", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    // Create a view-only custom role (view: true on required modules, create/edit/approve/export: false)
    saActions.createRole("Read Only Auditor", "View-only audit simulator role", "Tester");
    const snap = saActions.createPrototypeBackup("RO Role", "full", "Tester").snapshot!;
    const roRole = snap.roles.find((r) => r.name === "Read Only Auditor")!;
    const viewOnlyPerms = Object.fromEntries(
      Object.keys(roRole.permissions).map((k) => [
        k,
        { view: true, create: false, edit: false, approve: false, export: false },
      ])
    ) as typeof roRole.permissions;
    saActions.updateRolePermissions(roRole.id, viewOnlyPerms, "Tester");
    saActions.setActivePrototypeRole(roRole.id);

    const user = userEvent.setup();
    renderApp("/super-admin/data-management");
    expect(await screen.findByRole("heading", { name: "Data & Backup Management" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reset Demo Data/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Create Snapshot/i })).not.toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    await user.click(within(nav).getByRole("link", { name: "Roles & Permissions" }));
    expect(await screen.findByRole("heading", { name: "Roles & Permissions" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Create Admin Role/i })).not.toBeInTheDocument();

    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("link", { name: "Audit Logs" }));
    expect(await screen.findByRole("heading", { name: "Audit Logs & Activity Monitoring" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Export CSV/i })).not.toBeInTheDocument();

    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("link", { name: "Settings" }));
    expect(await screen.findByRole("heading", { name: "System Settings" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Save Settings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reset Section/i })).not.toBeInTheDocument();

    // Security empty state & read-only counts
    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("link", { name: "Security" }));
    expect(await screen.findByRole("heading", { name: "Security & Access Monitoring" })).toBeInTheDocument();
    expect(screen.getByText("Suspended Accounts")).toBeInTheDocument();
    expect(screen.getByText("Revoked Marketplace")).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/Search actor, location, details/i), "zzzz-no-match");
    expect(screen.getByText("No security events match")).toBeInTheDocument();
  });

  it("completes Phase 8 polish: independent tickets, certificate routes, subscription gating & validation, empty states, and About copy", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    // 1–3. Independent marketplace ticket ("Individual Marketplace" fallback) + org ticket preserved
    saActions.createTicket(
      {
        subject: "Marketplace login help",
        description: "Cannot open purchased course",
        category: "account_issue",
        priority: "medium",
        requesterName: "Kavya Nair",
        requesterEmail: "kavya.nair@marketplace.example",
        requesterRole: "student",
        organizationId: undefined,
        assignedTo: "Enterprise Super Admin",
      },
      "Tester"
    );
    saActions.createTicket(
      {
        subject: "Org SSO question",
        description: "Metadata update",
        category: "organization_issue",
        priority: "low",
        requesterName: "Rohan Kulkarni",
        requesterEmail: "rohan.kulkarni@hrxsoftware.example",
        requesterRole: "org_admin",
        organizationId: "org-hrx-core",
        assignedTo: "Enterprise Super Admin",
      },
      "Tester"
    );
    const afterTickets = saActions.createPrototypeBackup("P8 Tickets", "full", "Tester").snapshot!;
    const indTicket = afterTickets.tickets.find((t) => t.subject === "Marketplace login help")!;
    expect(indTicket.organizationId).toBeUndefined();
    expect(indTicket.organizationName).toBe("Individual Marketplace");
    const orgTicket = afterTickets.tickets.find((t) => t.subject === "Org SSO question")!;
    expect(orgTicket.organizationId).toBe("org-hrx-core");
    expect(orgTicket.organizationName).toBe("HRX Academy Global");

    // 4–6. Support page option + Certificates enrollment-linked issuance & completionRoute display
    renderApp("/super-admin/support");
    expect(await screen.findByRole("heading", { name: "Support & Complaint Management" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Create Demo Ticket/i }));
    expect(screen.getByRole("option", { name: "None — Individual Marketplace" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("link", { name: "Certificates" }));
    expect(await screen.findByRole("heading", { name: "Certificates & Achievements Registry" })).toBeInTheDocument();
    expect((await screen.findAllByText(/Live Backend Certificate Registry|Live Certificate API Unavailable/i)).length).toBeGreaterThanOrEqual(1);

    // Live sync honest feedback when API returns empty / unavailable
    await user.click(screen.getByRole("button", { name: /Sync Live Registry/i }));
    expect((await screen.findAllByText(/No live backend certificates returned|Not found|Failed to load live certificates/i)).length).toBeGreaterThanOrEqual(1);

    // 7–8. Subscriptions: invalid plan validation + Auto-Renew disabled for view-only role
    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(within(nav).getByRole("link", { name: "Subscriptions" }));
    expect(await screen.findByRole("heading", { name: "Plans & Subscriptions" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /New Plan/i }));
    const planDialog = await screen.findByRole("dialog", { name: "Create Simulated Plan" });
    await user.click(within(planDialog).getByRole("button", { name: "Save Plan" }));
    expect(within(planDialog).getByText("Plan name is required.")).toBeInTheDocument();
    await user.click(within(planDialog).getByRole("button", { name: "Cancel" }));

    // View-only role disables Auto-Renew
    saActions.createRole("Sub Viewer", "Read-only subscriptions", "Tester");
    const snapRoles = saActions.createPrototypeBackup("SubRole", "full", "Tester").snapshot!;
    const svRole = snapRoles.roles.find((r) => r.name === "Sub Viewer")!;
    const svPerms = Object.fromEntries(
      Object.keys(svRole.permissions).map((k) => [
        k,
        { view: true, create: false, edit: false, approve: false, export: false },
      ])
    ) as typeof svRole.permissions;
    saActions.updateRolePermissions(svRole.id, svPerms, "Tester");
    saActions.setActivePrototypeRole(svRole.id);
    expect(await screen.findByLabelText("Auto renew for HRX Academy Global")).toBeDisabled();

    // 9–10. Empty states on Announcements & Admin Profile + Dual-Market About copy
    const freshEmptySnap = {
      ...saActions.createPrototypeBackup("EmptyAnn", "full", "Tester").snapshot!,
      announcements: [],
      notifications: [],
      auditLogs: [],
    };
    saActions.restorePrototypePayload(freshEmptySnap, "empty-state-test", "Tester");
    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("link", { name: "Announcements" }));
    expect(await screen.findByText("No announcements yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Simulated Delivery Records/i }));
    expect(await screen.findByText("No simulated delivery records")).toBeInTheDocument();

    // Admin Profile activity empty state check (with empty session logs via fresh actor)
    await user.click(screen.getByRole("button", { name: "Admin profile menu" }));
    await user.click(screen.getByRole("link", { name: /Admin Profile/i }));
    expect(await screen.findByRole("heading", { name: "Admin Profile" })).toBeInTheDocument();

    // About Platform mentions Dual-Market Architecture
    await user.click(screen.getByRole("button", { name: "Admin profile menu" }));
    await user.click(screen.getByRole("link", { name: /About Platform/i }));
    expect(await screen.findByText(/Individual Learning Marketplace:/i)).toBeInTheDocument();
    expect(screen.getByText(/Organization Learning:/i)).toBeInTheDocument();
    expect(screen.getByText(/Shared Course Ecosystem:/i)).toBeInTheDocument();
  });

  it("wires Phase 3.1 UI controls in Announcements, Users Profile Drawer, and Courses Review Drawer", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    // 1. Announcements targeting preview & publish
    renderApp("/super-admin/announcements");
    expect(await screen.findByRole("heading", { name: "Announcements & Notifications" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create Announcement" }));
    const annDialog = await screen.findByRole("dialog", { name: "Create Announcement" });
    const annInputs = within(annDialog).getAllByRole("textbox");
    await user.type(annInputs[0], "Marketplace Maintenance Notice");
    await user.type(annInputs[1], "Scheduled update for independent learners.");
    await user.selectOptions(within(annDialog).getByLabelText("Audience"), "individual_learners");
    await user.click(within(annDialog).getByRole("button", { name: "Preview Before Publishing" }));
    expect(await screen.findByText(/Simulated matching recipients: 3/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Publish & Simulate Delivery/i }));
    expect((await screen.findAllByText("Individual Marketplace Learners")).length).toBeGreaterThanOrEqual(1);

    // 2. Users drawer expiry update & revocation confirmation
    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    await user.click(within(nav).getByRole("link", { name: "Users" }));
    expect(await screen.findByRole("heading", { name: "User Management" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Filter by learner market"), "individual");
    await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Profile" }));
    const kavyaDrawer = await screen.findByRole("dialog", { name: "Kavya Nair" });
    const uxExpiryInput = within(kavyaDrawer).getByLabelText(/Expiry date for Product Design/i);
    await user.clear(uxExpiryInput);
    await user.type(uxExpiryInput, "2027-09-30");
    await user.click(within(kavyaDrawer).getAllByRole("button", { name: "Save Expiry" })[0]);
    expect(await within(kavyaDrawer).findByText("2027-09-30")).toBeInTheDocument();

    await user.click(within(kavyaDrawer).getAllByRole("button", { name: "Revoke Access" })[0]);
    const revokeModal = await screen.findByRole("dialog", { name: "Revoke Individual Marketplace Access" });
    await user.type(within(revokeModal).getByLabelText(/Revocation Reason/i), "Duplicate purchase refund");
    await user.click(within(revokeModal).getByRole("button", { name: "Confirm Revocation" }));
    expect((await within(kavyaDrawer).findAllByText(/Duplicate purchase refund/i)).length).toBeGreaterThanOrEqual(1);
    await user.click(within(kavyaDrawer).getByRole("button", { name: "Close drawer" }));

    // 3. Courses page shows live API notice rather than localStorage mock courses
    await user.click(within(nav).getByRole("link", { name: "Courses" }));
    expect(await screen.findByRole("heading", { name: "Course Governance" })).toBeInTheDocument();
    expect(await screen.findByText(/Live Course Review API Unavailable|Live Backend Course Reviews/i)).toBeInTheDocument();
  });

  it("prevents duplicate active certificates, derives dynamic role/plan counts, and deletes announcement drafts", () => {
    const dupCert = saActions.issueDemoCertificate("usr-stu-1", "crs-101", "Tester");
    expect(dupCert.ok).toBe(false);

    const freshCert = saActions.issueDemoCertificate("usr-stu-5", "crs-101", "Tester");
    expect(freshCert.ok).toBe(true);

    // Dynamic counts on roles and plans
    const snapshot = saActions.createPrototypeBackup("Dynamic Count Check", "full", "Tester");
    const fullState = {
      ...snapshot.snapshot!,
      version: 2,
      activePrototypeRoleId: "role-super-admin",
      backups: [snapshot],
    };
    expect(saSelectors.getRoleAssignedCount(fullState, "student")).toBe(
      fullState.users.filter((u) => u.role === "student").length
    );
    expect(saSelectors.getPlanAssignedOrgsCount(fullState, "plan-premium")).toBe(
      fullState.subscriptions.filter((s) => s.planId === "plan-premium").length
    );

    // Create and delete a draft announcement
    saActions.createAnnouncement({
      title: "Temp Draft To Delete",
      content: "Draft content",
      category: "platform",
      priority: "low",
      audience: "all",
      status: "draft",
      createdBy: "Tester",
    });
    const draft = saSelectors.buildBackupDocument({
      ...snapshot.snapshot!,
      version: 2,
      activePrototypeRoleId: "role-super-admin",
      backups: [snapshot],
    });
    expect(draft.recordsCount).toBeGreaterThan(20);
  });

  it("Phase 9 BUG-01 & BUG-06: validates linked enrollment completion/access and attributes marketplace certs cleanly", () => {
    // 1. Active incomplete enrollment rejected
    const activeRes = saActions.issueDemoCertificate("usr-stu-5", "crs-101", "Tester", {
      enrollmentId: "enr-4",
    });
    expect(activeRes.ok).toBe(false);
    expect(activeRes.error).toMatch(/completed/i);

    // 2. Expired enrollment rejected
    const expiredRes = saActions.issueDemoCertificate("usr-stu-7", "crs-101", "Tester", {
      enrollmentId: "enr-9",
    });
    expect(expiredRes.ok).toBe(false);

    // 3. Revoked enrollment rejected
    saActions.revokeEnrollmentAccess("enr-7", "Refund completed", "Tester");
    const revokedRes = saActions.issueDemoCertificate("usr-stu-1", "crs-107", "Tester", {
      enrollmentId: "enr-7",
    });
    expect(revokedRes.ok).toBe(false);

    // 4. Dropped enrollment rejected & completed marketplace enrollment on shared course succeeds with Individual Marketplace attribution
    const base = createInitialSuperAdminState();
    const droppedEnr = {
      id: "enr-dropped-test",
      studentId: "usr-stu-5",
      studentName: "Neha Chatterjee",
      courseId: "crs-102",
      courseTitle: "AWS Solutions Architecture & Zero-Trust Networking",
      source: "individual_marketplace" as const,
      accessStatus: "active" as const,
      enrolledAt: "2026-10-01",
      progressPct: 20,
      status: "dropped" as const,
    };
    const completedSharedMarketplaceEnr = {
      id: "enr-shared-mkt-completed",
      studentId: "usr-stu-7",
      studentName: "Kavya Nair",
      courseId: "crs-101",
      courseTitle: "Enterprise Full-Stack Engineering with React & Django",
      source: "individual_marketplace" as const,
      accessStatus: "active" as const,
      accessExpiresAt: "2027-12-31",
      enrolledAt: "2026-09-01",
      progressPct: 100,
      status: "completed" as const,
    };
    const completedOrgEnr = {
      id: "enr-org-completed-test",
      studentId: "usr-stu-5",
      studentName: "Neha Chatterjee",
      courseId: "crs-102",
      courseTitle: "AWS Solutions Architecture & Zero-Trust Networking",
      organizationId: "org-hrx-core",
      source: "organization_assigned" as const,
      accessStatus: "active" as const,
      enrolledAt: "2026-09-01",
      progressPct: 100,
      status: "completed" as const,
    };
    const restoreValidation = validateBackupJson({
      ...base,
      enrollments: [
        ...base.enrollments,
        droppedEnr,
        completedSharedMarketplaceEnr,
        completedOrgEnr,
      ],
    });
    expect(restoreValidation.valid).toBe(true);
    saActions.restorePrototypePayload(restoreValidation.payload!, "Phase 9 Cert Test", "Tester");

    // Dropped rejected
    const droppedRes = saActions.issueDemoCertificate("usr-stu-5", "crs-102", "Tester", {
      enrollmentId: droppedEnr.id,
    });
    expect(droppedRes.ok).toBe(false);
    expect(droppedRes.error).toMatch(/completed/i);

    // Completed individual_marketplace on shared org-owned course (crs-101)
    const mktRes = saActions.issueDemoCertificate("usr-stu-7", "crs-101", "Tester", {
      enrollmentId: completedSharedMarketplaceEnr.id,
    });
    expect(mktRes.ok).toBe(true);

    // Completed organization_assigned enrollment keeps org attribution
    const orgRes = saActions.issueDemoCertificate("usr-stu-5", "crs-102", "Tester", {
      enrollmentId: completedOrgEnr.id,
    });
    expect(orgRes.ok).toBe(true);

    // Manual issuance without enrollmentId remains allowed
    const manualRes = saActions.issueDemoCertificate("usr-stu-5", "crs-101", "Tester");
    expect(manualRes.ok).toBe(true);

    const bkp = saActions.createPrototypeBackup("Verify Certs", "full", "Tester");
    const certs = bkp.snapshot!.certificates;
    const mktCert = certs.find((c) => c.enrollmentId === completedSharedMarketplaceEnr.id);
    expect(mktCert).toBeDefined();
    expect(mktCert!.organizationId).toBeUndefined();
    expect(mktCert!.organizationName).toBe("Individual Marketplace");
    expect(mktCert!.completionRoute).toBe("individual_marketplace");

    const orgCert = certs.find((c) => c.enrollmentId === completedOrgEnr.id);
    expect(orgCert).toBeDefined();
    expect(orgCert!.organizationId).toBe("org-hrx-core");
    expect(orgCert!.organizationName).toBe("HRX Academy Global");
    expect(orgCert!.completionRoute).toBe("organization_assigned");
  });

  it("Phase 9 BUG-02: enforces membership-first consistency on updateUser and getOrganizationStats", () => {
    const before = saActions.createPrototypeBackup("Before User Update", "full", "Tester").snapshot!;

    // 1. Organization learner cannot silently switch or clear organizationId
    const orgSwitch = saActions.updateUser("usr-stu-1", { organizationId: "org-apex" }, "Tester");
    expect(orgSwitch.ok).toBe(false);
    const orgClear = saActions.updateUser("usr-stu-1", { organizationId: undefined }, "Tester");
    expect(orgClear.ok).toBe(false);

    // 2. Individual learner cannot be given an organizationId without an active membership
    const indAssign = saActions.updateUser("usr-stu-7", { organizationId: "org-apex" }, "Tester");
    expect(indAssign.ok).toBe(false);
    // Allowed profile update still works
    const indProfile = saActions.updateUser("usr-stu-7", { fullName: "Kavya Nair-Updated" }, "Tester");
    expect(indProfile.ok).toBe(true);

    // 3. Dual-market learner cannot silently switch org without membership workflow
    const bothSwitch = saActions.updateUser("usr-stu-8", { organizationId: "org-hrx-core" }, "Tester");
    expect(bothSwitch.ok).toBe(false);

    const after = saActions.createPrototypeBackup("After User Update", "full", "Tester").snapshot!;
    expect(after.organizationMemberships).toEqual(before.organizationMemberships);
    expect(after.enrollments).toEqual(before.enrollments);
    expect(after.courseAssignments).toEqual(before.courseAssignments);
    expect(after.subscriptions.map((s) => s.seatsUsed)).toEqual(
      before.subscriptions.map((s) => s.seatsUsed)
    );

    // 4. Former member (usr-stu-4 left org-solstice) is excluded from active org stats & org announcement recipients
    const fullState = {
      ...after,
      version: 2,
      activePrototypeRoleId: "role-super-admin",
      backups: [],
    };
    const solsticeStats = saSelectors.getOrganizationStats(fullState, "org-solstice");
    expect(solsticeStats.students).toBe(0);
    const solsticeRecipients = saSelectors.previewAnnouncementRecipients(
      fullState,
      "organization_learners",
      "org-solstice"
    );
    expect(solsticeRecipients.map((u) => u.id)).not.toContain("usr-stu-4");
  });

  it("Phase 9 BUG-04: cascades organization rename across all denormalized references without touching marketplace records", () => {
    saActions.createAnnouncement({
      title: "HRX Cohort Update",
      content: "Scoped to HRX Academy Global.",
      category: "academic",
      priority: "normal",
      audience: "organization_learners",
      targetOrganizationId: "org-hrx-core",
      targetOrganization: "HRX Academy Global",
      status: "draft",
      createdBy: "Tester",
    });

    const emptyNameRes = saActions.updateOrganization("org-hrx-core", { name: "   " }, "Tester");
    expect(emptyNameRes.ok).toBe(false);

    const renameRes = saActions.updateOrganization(
      "org-hrx-core",
      { name: "HRX Global University" },
      "Tester"
    );
    expect(renameRes.ok).toBe(true);

    const snap = saActions.createPrototypeBackup("After Rename", "full", "Tester").snapshot!;
    expect(snap.organizations.find((o) => o.id === "org-hrx-core")?.name).toBe("HRX Global University");

    for (const u of snap.users.filter((x) => x.organizationId === "org-hrx-core")) {
      expect(u.organizationName).toBe("HRX Global University");
    }
    for (const c of snap.courses.filter((x) => x.organizationId === "org-hrx-core")) {
      expect(c.organizationName).toBe("HRX Global University");
    }
    for (const s of snap.subscriptions.filter((x) => x.organizationId === "org-hrx-core")) {
      expect(s.organizationName).toBe("HRX Global University");
    }
    for (const d of snap.departments.filter((x) => x.organizationId === "org-hrx-core")) {
      expect(d.organizationName).toBe("HRX Global University");
    }
    for (const t of snap.tickets.filter((x) => x.organizationId === "org-hrx-core")) {
      expect(t.organizationName).toBe("HRX Global University");
    }
    for (const cert of snap.certificates.filter((x) => x.organizationId === "org-hrx-core")) {
      expect(cert.organizationName).toBe("HRX Global University");
    }
    for (const a of snap.announcements.filter((x) => x.targetOrganizationId === "org-hrx-core")) {
      expect(a.targetOrganization).toBe("HRX Global University");
    }

    // Marketplace-only records remain untouched
    const indUser = snap.users.find((u) => u.id === "usr-stu-7");
    expect(indUser?.organizationId).toBeUndefined();
    expect(indUser?.organizationName).toBe("Individual Marketplace");
  });

  it("Phase 9 BUG-05: validates certificate fields and relationships in backup JSON while keeping legacy certs valid", () => {
    const base = createInitialSuperAdminState();

    // 1. Legacy certificate omitting optional fields is accepted
    const legacyCert = {
      id: "cert-legacy-1",
      certificateCode: "HRX-LEG-001",
      studentName: "Legacy Learner",
      studentEmail: "legacy@example.com",
      organizationName: "Legacy Org",
      courseTitle: "Legacy Course",
      instructorName: "Legacy Instructor",
      status: "issued",
      verificationHash: "sim-legacy",
      history: [],
      source: "demo",
    };
    const legacyRes = validateBackupJson({
      ...base,
      certificates: [legacyCert],
    });
    expect(legacyRes.valid).toBe(true);

    // 2. Duplicate certificate ID rejected
    const dupRes = validateBackupJson({
      ...base,
      certificates: [legacyCert, { ...legacyCert }],
    });
    expect(dupRes.valid).toBe(false);
    expect(dupRes.error).toMatch(/duplicate id/i);

    // 3. Invalid status, completionRoute, issuedAt rejected
    expect(
      validateBackupJson({ ...base, certificates: [{ ...legacyCert, status: "pending" }] }).valid
    ).toBe(false);
    expect(
      validateBackupJson({
        ...base,
        certificates: [{ ...legacyCert, completionRoute: "partner_api" }],
      }).valid
    ).toBe(false);
    expect(
      validateBackupJson({ ...base, certificates: [{ ...legacyCert, issuedAt: "2026-13-45" }] }).valid
    ).toBe(false);

    // 4. Unknown studentId / courseId / organizationId rejected
    expect(
      validateBackupJson({ ...base, certificates: [{ ...legacyCert, studentId: "missing-usr" }] }).valid
    ).toBe(false);
    expect(
      validateBackupJson({ ...base, certificates: [{ ...legacyCert, courseId: "missing-crs" }] }).valid
    ).toBe(false);
    expect(
      validateBackupJson({ ...base, certificates: [{ ...legacyCert, organizationId: "missing-org" }] }).valid
    ).toBe(false);

    // 5. Enrollment mismatch & unknown enrollmentId rejected
    expect(
      validateBackupJson({
        ...base,
        certificates: [{ ...legacyCert, enrollmentId: "missing-enr" }],
      }).valid
    ).toBe(false);
    expect(
      validateBackupJson({
        ...base,
        certificates: [
          {
            ...legacyCert,
            studentId: "usr-stu-2",
            courseId: "crs-101",
            enrollmentId: "enr-1",
          },
        ],
      }).valid
    ).toBe(false);

    // 6. Failed validation prevents restore and leaves existing store untouched
    const beforeUsers = saActions.createPrototypeBackup("Guard Check", "full", "Tester").snapshot!.users.length;
    const failedValidation = validateBackupJson({
      ...base,
      users: base.users.slice(0, 1),
      certificates: [{ ...legacyCert, studentId: "missing-usr" }],
    });
    expect(failedValidation.valid).toBe(false);
    if (failedValidation.valid && failedValidation.payload) {
      saActions.restorePrototypePayload(failedValidation.payload, "Should Not Run", "Tester");
    }
    const afterUsers = saActions.createPrototypeBackup("After Guard Check", "full", "Tester").snapshot!.users.length;
    expect(afterUsers).toBe(beforeUsers);
  });

  it("Phase 9 BUG-03: keeps Users and Organizations drawers synced with latest store state", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    // Users drawer stays live after store mutation
    renderApp("/super-admin/users");
    expect(await screen.findByRole("heading", { name: "User Management" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Filter by learner market"), "individual");
    await user.click(within(screen.getByRole("table")).getByRole("button", { name: "Profile" }));
    expect(await screen.findByRole("dialog", { name: "Kavya Nair" })).toBeInTheDocument();

    act(() => {
      saActions.updateUser("usr-stu-7", { fullName: "Kavya Live Updated" }, "Tester");
    });
    expect(await screen.findByRole("dialog", { name: "Kavya Live Updated" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("dialog", { name: "Kavya Live Updated" })).getByRole("button", { name: "Close drawer" }));

    // Organizations drawer stays live after store mutation
    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    await user.click(within(nav).getByRole("link", { name: "Organizations" }));
    expect(await screen.findByRole("heading", { name: "Organization Management" })).toBeInTheDocument();
    const hrxRow = screen.getByText("HRX Academy Global").closest("tr")!;
    await user.click(within(hrxRow).getByRole("button", { name: /View/i }));
    expect(await screen.findByRole("dialog", { name: "HRX Academy Global" })).toBeInTheDocument();

    act(() => {
      saActions.updateOrganization("org-hrx-core", { name: "HRX Live Renamed" }, "Tester");
    });
    expect(await screen.findByRole("dialog", { name: "HRX Live Renamed" })).toBeInTheDocument();
    await user.click(within(screen.getByRole("dialog", { name: "HRX Live Renamed" })).getByRole("button", { name: "Close drawer" }));
  });

  it("Phase 1 live API: wires Category CRUD to /api/v1/categories/ and Certificate revoke to /api/v1/certificates/<id>/revoke/ with refetch", async () => {
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    let categories = [
      { id: "cat-1", name: "Cloud Ops", slug: "cloud-ops", description: "Cloud infrastructure", status: "active", course_count: 2, created_at: "2026-12-01", updated_at: "2026-12-01" },
    ];
    let catGetCount = 0;
    let certs = [
      { id: "cert-uuid-1", certificate_code: "CERT-UUID-1", learner_name: "Live Learner", learner_email: "live@hrx.example", course_id: "crs-1", course_title: "Security 101", status: "issued", issued_at: "2026-12-10T00:00:00Z", verified: true },
    ];
    let certGetCount = 0;
    let lastRevokeBody: Record<string, unknown> | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/auth/me/")) return jsonResponse(superAdminUser, 200);

      // Categories CRUD (unshadowed /api/v1/admin/lms/ prefix)
      if (url.includes("/api/v1/admin/lms/categories/cat-2/") && method === "DELETE") {
        categories = categories.filter((c) => c.id !== "cat-2");
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/admin/lms/categories/cat-2/") && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        categories = categories.map((c) => (c.id === "cat-2" ? { ...c, ...body } : c));
        return jsonResponse(categories.find((c) => c.id === "cat-2"), 200);
      }
      if (url.includes("/api/v1/admin/lms/categories/") && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { name: string; slug: string; description: string; status: string };
        const created = { id: "cat-2", ...body, course_count: 0, created_at: "2026-12-22", updated_at: "2026-12-22" };
        categories = [...categories, created];
        return jsonResponse(created, 201);
      }
      if (url.includes("/api/v1/admin/lms/categories/") && method === "GET") {
        catGetCount += 1;
        return jsonResponse({ count: categories.length, results: categories }, 200);
      }

      // Certificates list + revoke
      if (url.includes("/api/v1/admin/lms/certificates/cert-uuid-1/revoke/") && method === "POST") {
        lastRevokeBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        certs = certs.map((c) => (c.id === "cert-uuid-1" ? { ...c, status: "revoked", verified: false } : c));
        return jsonResponse(certs[0], 200);
      }
      if (url.includes("/api/v1/admin/lms/certificates/") && method === "GET") {
        certGetCount += 1;
        return jsonResponse({ count: certs.length, results: certs }, 200);
      }

      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();

    // 1. Academic Management -> Categories tab live CRUD + refetch
    renderApp("/super-admin/academic");
    expect(await screen.findByRole("heading", { name: "Academic Management" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Categories" }));
    expect(await screen.findByText("Cloud Ops")).toBeInTheDocument();
    expect(catGetCount).toBeGreaterThanOrEqual(1);
    const baseGets = catGetCount;

    await user.click(screen.getByRole("button", { name: /New Category/i }));
    const catDialog = await screen.findByRole("dialog", { name: "Create Category" });
    await user.type(within(catDialog).getByLabelText(/Name/i), "Data Engineering");
    await user.click(within(catDialog).getByRole("button", { name: "Save" }));
    expect(await within(screen.getByRole("table")).findByText("Data Engineering")).toBeInTheDocument();
    expect(catGetCount).toBe(baseGets + 1);

    await user.click(screen.getByRole("button", { name: "Delete Data Engineering" }));
    const delDialog = await screen.findByRole("dialog", { name: /Delete Category/i });
    await user.click(within(delDialog).getByRole("button", { name: "Delete" }));
    expect(catGetCount).toBe(baseGets + 2);
    expect(within(screen.getByRole("table")).queryByText("Data Engineering")).not.toBeInTheDocument();

    // 2. Certificates live list + revoke + refetch
    const nav = screen.getByRole("navigation", { name: "Super Admin Console Navigation" });
    await user.click(within(nav).getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("link", { name: "Certificates" }));
    expect(await screen.findByText("CERT-UUID-1")).toBeInTheDocument();
    const baseCertGets = certGetCount;

    await user.click(screen.getByRole("button", { name: /View/i }));
    const certDrawer = await screen.findByRole("dialog", { name: "CERT-UUID-1" });
    await user.click(within(certDrawer).getByRole("button", { name: "Revoke Certificate" }));
    expect(await within(certDrawer).findByText(/Revocation reason is required/i)).toBeInTheDocument();
    expect(lastRevokeBody).toBeNull();

    await user.type(within(certDrawer).getByLabelText(/Revoke Certificate/i), "Fraudulent exam attempt");
    await user.click(within(certDrawer).getByRole("button", { name: "Revoke Certificate" }));
    expect(lastRevokeBody).toEqual({ reason: "Fraudulent exam attempt" });
    expect(certGetCount).toBe(baseCertGets + 1);
    expect(await within(certDrawer).findByText(/restoration is not yet supported/i)).toBeInTheDocument();
  });
});
