import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import {
  LEARNER_MORE_NAV_ITEMS,
  LEARNER_NAV_ITEMS,
  LEARNER_PRIMARY_NAV_ITEMS,
} from "@/config/learnerNavigation";
import { AuthProvider } from "@/context/AuthContext";

function renderLearnerRoute(initialPath = "/learn") {
  window.sessionStorage.setItem("lms_super_admin_access_token", "lr-token");
  window.sessionStorage.setItem("lms_super_admin_refresh_token", "lr-refresh");
  window.sessionStorage.setItem("lms_portal_role", "learner");

  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("HRX LMS Complete Learner Portal (11 Pages, KPIs, Interactive Demo Flows)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/learner/auth/me/")) {
        return new Response(
          JSON.stringify({
            id: "learner-1",
            email: "demo.learner@hrxlms.com",
            full_name: "HRX Demo Learner",
            is_super_admin: false,
            role: "learner",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ detail: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  it("renders horizontal Learner top navigation without a left sidebar, More menu, 6 KPI cards, Continue Learning, and both charts", async () => {
    const user = userEvent.setup();
    const { container } = renderLearnerRoute("/learn");

    expect(
      await screen.findByRole("heading", { name: "Learner Dashboard" })
    ).toBeInTheDocument();
    expect(container.querySelector("aside")).toBeNull();

    const nav = screen.getByRole("navigation", { name: "Learner Navigation" });
    expect(LEARNER_NAV_ITEMS).toHaveLength(13);
    for (const item of LEARNER_PRIMARY_NAV_ITEMS) {
      expect(
        within(nav).getByRole("link", { name: new RegExp(item.label, "i") })
      ).toBeInTheDocument();
    }

    // 6 KPI Cards
    for (const kpiTitle of [
      "Enrolled Courses",
      "Courses In Progress",
      "Completed Courses",
      "Learning Hours",
      "Average Assessment Score",
      "Certificates Earned",
    ]) {
      expect(screen.getByText(kpiTitle)).toBeInTheDocument();
    }

    // Continue Learning + Popular Courses -> My Learning Summary (below Popular Courses) -> Analytics
    const continueHeading = screen.getByRole("heading", {
      name: "Continue Learning",
    });
    const popularHeading = screen.getByRole("heading", {
      name: "Popular Courses",
    });
    const summaryHeadings = screen.getAllByRole("heading", {
      name: "My Learning Summary",
    });
    expect(summaryHeadings).toHaveLength(1);
    const summaryHeading = summaryHeadings[0];

    expect(
      continueHeading.compareDocumentPosition(popularHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      popularHeading.compareDocumentPosition(summaryHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(
      screen.getByRole("img", { name: "Learning Activity trend chart" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Weekly Learning Hours bar chart" })
    ).toBeInTheDocument();
    expect(screen.getByText("Upcoming Assessments")).toBeInTheDocument();
    expect(
      screen.getByText("Recently Earned Certificates")
    ).toBeInTheDocument();
    expect(screen.getByText("Recommended for You")).toBeInTheDocument();
    expect(screen.getByText("Recent Notifications")).toBeInTheDocument();

    // Open Explore mega menu
    await user.click(
      screen.getByRole("button", { name: "Explore categories menu" })
    );
    expect(
      await screen.findByRole("menu", { name: "Explore categories mega menu" })
    ).toBeInTheDocument();

    // Open "More" dropdown to verify secondary links
    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    const moreMenu = await screen.findByRole("menu", {
      name: "More learner navigation",
    });
    for (const item of LEARNER_MORE_NAV_ITEMS) {
      expect(
        within(moreMenu).getByRole("link", { name: new RegExp(item.label, "i") })
      ).toBeInTheDocument();
    }
  }, 15000);

  it("supports Explore Courses filters, Wishlist actions, Enrollment sync, and My Learning tabs", async () => {
    const user = userEvent.setup();
    renderLearnerRoute("/learn/explore");

    expect(
      await screen.findByRole("heading", { name: "Explore Courses" })
    ).toBeInTheDocument();

    // Filter by level and enroll in a demo course
    await user.selectOptions(
      screen.getByLabelText("Filter by level"),
      "Advanced"
    );
    const enrollButtons = screen.getAllByRole("button", {
      name: "Enroll Now",
    });
    expect(enrollButtons.length).toBeGreaterThanOrEqual(1);
    await user.click(enrollButtons[0]);

    // Navigate to My Learning via sidebar and verify tabs
    const nav = screen.getByRole("navigation", { name: "Learner Navigation" });
    await user.click(within(nav).getByRole("link", { name: /My Learning/i }));
    expect(
      await screen.findByRole("heading", { name: "My Learning" })
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /All Enrolled \(6\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /In Progress \(3\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Completed \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Not Started \(2\)/i })).toBeInTheDocument();

    // Navigate to Wishlist
    await user.click(within(nav).getByRole("link", { name: /Wishlist/i }));
    expect(
      await screen.findByRole("heading", { name: "Wishlist" })
    ).toBeInTheDocument();
  }, 15000);

  it("runs interactive Demo Assessment submission and score calculation on /learn/assessments", async () => {
    const user = userEvent.setup();
    renderLearnerRoute("/learn/assessments");

    expect(
      await screen.findByRole("heading", { name: "Assessments" })
    ).toBeInTheDocument();

    await user.click(
      screen.getAllByRole("button", { name: "Start Assessment" })[0]
    );
    const dialog = await screen.findByRole("dialog");

    // Select an answer for each question inside the modal
    const fieldsets = within(dialog).getAllByRole("group");
    for (const group of fieldsets) {
      const radios = within(group).getAllByRole("radio");
      await user.click(radios[1]);
    }

    await user.click(
      within(dialog).getByRole("button", { name: "Submit Assessment" })
    );
    expect(within(dialog).getByText(/Demo Score: 100%/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Done" }));

    // View Results works
    await user.click(screen.getAllByRole("button", { name: "View Results" })[0]);
    expect(
      await screen.findByRole("heading", {
        name: "React 19 State & TypeScript Mastery Check",
      })
    ).toBeInTheDocument();
  }, 15000);

  it("navigates across Learning Progress, Certificates, Purchase History, Notifications, Profile, and Settings", async () => {
    const user = userEvent.setup();
    renderLearnerRoute("/learn/progress");

    expect(
      await screen.findByRole("heading", { name: "Learning Progress" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Overall Course Completion")
    ).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Learner Navigation" });

    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    await user.click(
      within(
        await screen.findByRole("menu", { name: "More learner navigation" })
      ).getByRole("link", { name: /Certificates/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Certificates" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/HRX-CERT-2026-PY-8841/i)
    ).toBeInTheDocument();

    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    await user.click(
      within(
        await screen.findByRole("menu", { name: "More learner navigation" })
      ).getByRole("link", { name: /Purchase History/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Purchase History" })
    ).toBeInTheDocument();
    expect(screen.getByText("ORD-2026-1042")).toBeInTheDocument();

    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    await user.click(
      within(
        await screen.findByRole("menu", { name: "More learner navigation" })
      ).getByRole("link", { name: /Notifications/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Notifications" })
    ).toBeInTheDocument();

    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    await user.click(
      within(
        await screen.findByRole("menu", { name: "More learner navigation" })
      ).getByRole("link", { name: /Profile/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Profile" })
    ).toBeInTheDocument();

    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    await user.click(
      within(
        await screen.findByRole("menu", { name: "More learner navigation" })
      ).getByRole("link", { name: /Settings/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Settings" })
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Save Settings" })
    );
    expect(
      await screen.findByText(
        "Learner study preferences saved in Demo Workspace."
      )
    ).toBeInTheDocument();
  }, 15000);

  it("supports Course Details, Udemy-style Course Player navigation, and Attendance & Activity", async () => {
    const user = userEvent.setup();
    renderLearnerRoute("/learn/courses/demo-crs-python-masterclass");

    expect(
      await screen.findByRole("heading", { level: 1 })
    ).toBeInTheDocument();
    expect(screen.getByText(/Course Syllabus/i)).toBeInTheDocument();

    // Open Course Player from Course Details
    await user.click(
      screen.getByRole("link", { name: /Open Course Player/i })
    );
    expect(await screen.findByText(/Course Content/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Python 3.12 Runtime & Typing Basics/i).length
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /Next Lesson/i }));
    expect(
      screen.getAllByText(/Object-Oriented Design & Dataclasses/i).length
    ).toBeGreaterThanOrEqual(1);

    // Check Attendance & Activity page via More dropdown
    const nav = screen.getByRole("navigation", { name: "Learner Navigation" });
    await user.click(
      within(nav).getByRole("button", { name: "More learner options" })
    );
    await user.click(
      within(
        await screen.findByRole("menu", { name: "More learner navigation" })
      ).getByRole("link", { name: /Attendance/i })
    );
    expect(
      await screen.findByRole("heading", { name: "Attendance & Activity" })
    ).toBeInTheDocument();
    expect(screen.getByText("Active Study Days")).toBeInTheDocument();
  }, 15000);
});
