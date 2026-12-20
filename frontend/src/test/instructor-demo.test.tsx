import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  switchPortal: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({
    user: null,
    logout: authMocks.logout,
    switchPortal: authMocks.switchPortal,
  }),
}));

import { InstructorDashboardPage } from "@/pages/instructor/InstructorDashboardPage";
import { InstructorLayout } from "@/components/layout/InstructorLayout";
import { getInstructorPeriodAnalytics } from "@/pages/instructor/instructorDashboardAnalytics";
import { InstructorCoursesPage } from "@/pages/instructor/InstructorCoursesPage";
import {
  InstructorAnnouncementsPage,
  InstructorQuestionsPage,
} from "@/pages/instructor/InstructorEngagementPages";
import {
  InstructorAssignmentsPage,
} from "@/pages/instructor/InstructorOperationsPages";
import {
  InstructorCourseBundlesPage,
  InstructorMessagesPage,
  InstructorResourceDetailPage,
  InstructorResourcesPage,
  InstructorTrafficConversionPage,
  InstructorToolsPage,
} from "@/pages/instructor/InstructorWorkspacePages";
import {
  createInstructorAnnouncement,
  fetchInstructorAssessments,
  fetchInstructorAssignments,
  fetchInstructorCourses,
  fetchInstructorDashboard,
  fetchInstructorProfile,
  fetchInstructorStudentsAndReviews,
  isInstructorDemoMode,
} from "@/lib/instructors-api";
import {
  getDemoInstructorData,
  resetDemoPlatformStore,
} from "@/data/demoPlatformStore";

describe("Instructor Portal demo data", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_HRX_INSTRUCTOR_DEMO_MODE", "true");
    resetDemoPlatformStore();
    vi.spyOn(globalThis, "fetch");
    authMocks.switchPortal.mockReset().mockResolvedValue({});
    authMocks.logout.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("derives course KPIs, ratings, revenue, and monthly chart from persisted demo records", async () => {
    expect(isInstructorDemoMode()).toBe(true);

    const [
      profile,
      coursesResponse,
      dashboard,
      studentReviewResponse,
      assignmentsResponse,
      assessmentsResponse,
    ] = await Promise.all([
      fetchInstructorProfile(),
      fetchInstructorCourses(),
      fetchInstructorDashboard(),
      fetchInstructorStudentsAndReviews(),
      fetchInstructorAssignments(),
      fetchInstructorAssessments(),
    ]);

    expect(profile.full_name).toBe("Alex Morgan");
    expect(profile.headline).toBe("Full Stack Developer & Technical Trainer");
    expect(profile.teaching_experience).toBe("6 years");
    expect(coursesResponse.count).toBe(8);
    expect(new Set(coursesResponse.results.map((course) => course.status))).toEqual(
      new Set(["published", "draft", "submitted", "under_review", "rejected"])
    );

    const enrollmentCount = studentReviewResponse.students.length;
    const enrollmentSum = coursesResponse.results.reduce(
      (sum, course) => sum + course.enrollments_count,
      0
    );
    const revenueSum = dashboard.revenue_transactions?.reduce(
      (sum, transaction) => sum + transaction.amount,
      0
    );
    const monthlyRevenueSum = dashboard.monthly_revenue?.reduce(
      (sum, month) => sum + month.revenue,
      0
    );
    const monthlyEnrollmentSum = dashboard.monthly_revenue?.reduce(
      (sum, month) => sum + month.enrollments,
      0
    );

    expect(dashboard.demo_mode).toBe(true);
    expect(dashboard.kpis.total_courses).toBe(coursesResponse.count);
    expect(dashboard.kpis.published_courses).toBe(
      coursesResponse.results.filter((course) => course.status === "published").length
    );
    expect(dashboard.kpis.total_enrollments).toBe(enrollmentCount);
    expect(enrollmentSum).toBe(enrollmentCount);
    expect(dashboard.kpis.total_students).toBe(
      new Set(studentReviewResponse.students.map((student) => student.learner_email)).size
    );
    expect(dashboard.kpis.total_revenue).toBe(revenueSum);
    expect(monthlyRevenueSum).toBe(revenueSum);
    expect(monthlyEnrollmentSum).toBe(enrollmentCount);
    expect(studentReviewResponse.reviews.length).toBeGreaterThan(0);
    expect(assignmentsResponse.results.some((item) => item.recent_submissions?.length)).toBe(true);
    expect(assessmentsResponse.results.some((item) => item.recent_results?.length)).toBe(true);
    expect(getDemoInstructorData().activities.length).toBeGreaterThan(0);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("persists demo edits in the existing centralized local snapshot", async () => {
    const course = (await fetchInstructorCourses()).results[0];
    const created = await createInstructorAnnouncement({
      course: course.id,
      title: "Demo persistence check",
      body: "This announcement is stored locally in the shared demo snapshot.",
    });

    const savedSnapshot = JSON.parse(
      window.localStorage.getItem("hrx_lms_demo_platform_v1") ?? "{}"
    ) as { snapshot?: { instructorDemo?: { announcements?: Array<{ id: string }> } } };

    expect(
      savedSnapshot.snapshot?.instructorDemo?.announcements?.some(
        (announcement) => announcement.id === created.id
      )
    ).toBe(true);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("creates and persists course bundles through the existing instructor demo store", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/course-bundles"]}>
        <InstructorCourseBundlesPage />
      </MemoryRouter>
    );

    const coursesNavigation = screen.getByRole("navigation", {
      name: "Courses navigation",
    });
    expect(
      within(coursesNavigation).getAllByRole("link").map((link) => link.textContent)
    ).toEqual(["Courses", "Course Bundles"]);

    await user.type(screen.getByLabelText("Bundle title"), "Cloud Practice Path");
    await user.type(
      screen.getByLabelText("Description"),
      "A focused path for cloud architecture practice."
    );
    await user.type(screen.getByLabelText("Bundle price (USD)"), "99");
    await user.click(
      screen.getByRole("checkbox", {
        name: "Cloud Computing Essentials: AWS Architecture",
      })
    );
    await user.click(screen.getByRole("button", { name: "Create draft" }));

    expect(getDemoInstructorData().bundles[0]).toMatchObject({
      title: "Cloud Practice Path",
      courseIds: ["demo-inst-course-cloud"],
      status: "draft",
      price: 99,
    });
    const persisted = JSON.parse(
      window.localStorage.getItem("hrx_lms_demo_platform_v1") ?? "{}"
    ) as { snapshot?: { instructorDemo?: { bundles?: Array<{ title: string }> } } };
    expect(
      persisted.snapshot?.instructorDemo?.bundles?.some(
        (bundle) => bundle.title === "Cloud Practice Path"
      )
    ).toBe(true);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("switches Profile to the Learner Dashboard without logging out", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor"]}>
        <Routes>
          <Route path="/instructor" element={<InstructorLayout />}>
            <Route index element={<p>Instructor overview test page</p>} />
          </Route>
          <Route path="/learn" element={<p>Learner Dashboard test page</p>} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: "Profile" }));

    expect(await screen.findByText("Learner Dashboard test page")).toBeInTheDocument();
    expect(authMocks.switchPortal).toHaveBeenCalledWith("learner");
    expect(authMocks.logout).not.toHaveBeenCalled();
  });

  it("saves instructor message replies in the centralized demo store", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/messages"]}>
        <InstructorMessagesPage />
      </MemoryRouter>
    );

    await user.type(
      screen.getByLabelText("Message reply"),
      "I have added a note with the recommended viewport checks."
    );
    await user.click(screen.getByRole("button", { name: "Send reply" }));

    expect(getDemoInstructorData().conversations[0]?.messages.at(-1)).toMatchObject({
      sender: "instructor",
      body: "I have added a note with the recommended viewport checks.",
    });
  });

  it("validates bulk coupon values and persists valid coupons locally", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/tools"]}>
        <InstructorToolsPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: "Create coupons" }));
    await user.type(screen.getByLabelText("Coupon code"), "BAD CODE");
    await user.type(screen.getByLabelText("Value"), "25");
    await user.click(
      screen.getByRole("checkbox", {
        name: "Modern Web Development: HTML, CSS & JavaScript",
      })
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: "Python Programming for Practical Automation",
      })
    );
    const today = new Date().toISOString().slice(0, 10);
    const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    fireEvent.change(screen.getByLabelText("Valid from"), {
      target: { value: today },
    });
    fireEvent.change(screen.getByLabelText("Valid until"), {
      target: { value: validUntil },
    });
    await user.click(screen.getByRole("button", { name: "Save coupon" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Use 4–24 letters, numbers, hyphens, or underscores for the code."
    );
    expect(getDemoInstructorData().coupons).toHaveLength(1);

    await user.clear(screen.getByLabelText("Coupon code"));
    await user.type(screen.getByLabelText("Coupon code"), "DEMO25");
    await user.click(screen.getByRole("button", { name: "Save coupon" }));

    expect(getDemoInstructorData().coupons.slice(0, 2)).toMatchObject([
      {
        code: "DEMO25-1",
        discountValue: 25,
        courseIds: ["demo-inst-course-web"],
        status: "active",
      },
      {
        code: "DEMO25-2",
        discountValue: 25,
        courseIds: ["demo-inst-course-python"],
        status: "active",
      },
    ]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("opens each instructor tool action and loads a video preview", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/instructor/tools"]}>
        <InstructorToolsPage />
      </MemoryRouter>
    );

    expect(screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent))
      .toEqual(["Test Video", "Marketplace Insights", "Bulk Coupon Creation", "Course Bundling"]);
    await user.click(screen.getByRole("button", { name: "Test a video" }));
    await user.type(
      screen.getByRole("textbox", { name: "Video URL" }),
      "https://media.example.test/lesson.mp4"
    );
    await user.click(screen.getByRole("button", { name: "Load URL" }));
    expect(container.querySelector("video")?.getAttribute("src")).toBe(
      "https://media.example.test/lesson.mp4"
    );

    await user.click(screen.getByRole("button", { name: "Close tool" }));
    await user.click(screen.getByRole("button", { name: "View insights" }));
    expect(screen.getByText("Sample demand is based on the centralized local enrollment and course records; it is not live marketplace traffic."))
      .toBeInTheDocument();
    expect(screen.getByText("Web Development")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage bundles" })).toHaveAttribute(
      "href",
      "/instructor/course-bundles"
    );
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("navigates from Resources cards to internal resource content", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/resources"]}>
        <Routes>
          <Route path="/instructor/resources" element={<InstructorResourcesPage />} />
          <Route
            path="/instructor/resources/:resourceId"
            element={<InstructorResourceDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(3);
    await user.click(screen.getByRole("link", { name: "Open Teaching Center" }));
    expect(
      await screen.findByText(/Start with measurable outcomes and a short course roadmap/)
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All resources" })).toHaveAttribute(
      "href",
      "/instructor/resources"
    );
  });

  it("calculates traffic KPIs from the centralized instructor demo records", () => {
    const data = getDemoInstructorData();
    const views = data.traffic.courseViews.reduce((sum, item) => sum + item.views, 0);
    const wishlists = data.traffic.wishlistAdds.reduce((sum, item) => sum + item.count, 0);

    render(
      <MemoryRouter initialEntries={["/instructor/traffic-conversion"]}>
        <InstructorTrafficConversionPage />
      </MemoryRouter>
    );

    const metrics = within(screen.getByRole("region", {
      name: "Section key performance indicators",
    }));
    expect(metrics.getByText("Course Page Views")).toBeInTheDocument();
    expect(metrics.getByText(views.toLocaleString())).toBeInTheDocument();
    expect(
      metrics.getByText(data.traffic.uniqueVisitors.toLocaleString())
    ).toBeInTheDocument();
    expect(metrics.getByText(wishlists.toLocaleString())).toBeInTheDocument();
  });

  it("filters Q&A by unanswered status and persists announcement edits and archiving", async () => {
    const user = userEvent.setup();
    const questionsRender = render(
      <MemoryRouter initialEntries={["/instructor/questions"]}>
        <InstructorQuestionsPage />
      </MemoryRouter>
    );
    expect(await screen.findByText("When would you choose CSS Grid over Flexbox for a page layout?"))
      .toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter questions by answer status" }),
      "open"
    );
    expect(screen.getByText("Should I scale numeric features before using a tree-based model?"))
      .toBeInTheDocument();
    expect(screen.queryByText("When would you choose CSS Grid over Flexbox for a page layout?"))
      .not.toBeInTheDocument();
    questionsRender.unmount();

    render(
      <MemoryRouter initialEntries={["/instructor/announcements"]}>
        <InstructorAnnouncementsPage />
      </MemoryRouter>
    );
    expect(await screen.findByText("New responsive layout practice files")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    await user.clear(screen.getByPlaceholderText("New downloadable project files added"));
    await user.type(screen.getByPlaceholderText("New downloadable project files added"), "Updated demo announcement");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(getDemoInstructorData().announcements.some((item) => item.title === "Updated demo announcement"))
      .toBe(true);

    await user.click(screen.getAllByRole("button", { name: "Archive" })[0]);
    expect(getDemoInstructorData().announcements.some((item) => item.status === "archived"))
      .toBe(true);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("allows an instructor to grade a sample assignment submission with feedback", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/assignments"]}>
        <InstructorAssignmentsPage />
      </MemoryRouter>
    );

    await screen.findByText("Accessible Responsive Portfolio");
    await user.click(screen.getAllByRole("button", { name: "Review" })[0]);
    await user.type(screen.getByRole("spinbutton", { name: "Submission mark" }), "95");
    await user.type(
      screen.getByRole("textbox", { name: "Submission feedback" }),
      "Clear structure and strong keyboard support."
    );
    await user.click(screen.getByRole("button", { name: "Save review" }));

    expect(
      getDemoInstructorData().assignments
        .flatMap((assignment) => assignment.recent_submissions ?? [])
        .some(
          (submission) =>
            submission.status === "graded" &&
            submission.marks === 95 &&
            submission.feedback === "Clear structure and strong keyboard support."
        )
    ).toBe(true);
  });

  it("filters transaction analytics by selected period without changing catalog status totals", async () => {
    const dashboard = await fetchInstructorDashboard();
    const now = new Date("2026-12-19T12:00:00Z");
    const week = getInstructorPeriodAnalytics(dashboard, "7-days", now);
    const quarter = getInstructorPeriodAnalytics(dashboard, "90-days", now);
    const year = getInstructorPeriodAnalytics(dashboard, "this-year", now);

    expect(week.buckets).toHaveLength(7);
    expect(quarter.buckets).toHaveLength(6);
    expect(year.buckets).toHaveLength(12);
    expect(week.transactions.length).toBeLessThan(quarter.transactions.length);
    expect(year.transactions).toHaveLength(dashboard.revenue_transactions?.length ?? 0);
    expect(week.courses.reduce((sum, course) => sum + course.enrollments, 0)).toBe(
      week.transactions.length
    );
  });

  it("renders dashboard KPIs, charts, and recent records", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <InstructorDashboardPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Alex Morgan's local demo courses/)
    ).toBeInTheDocument();
    expect(screen.getByText("Total Courses")).toBeInTheDocument();
    expect(screen.getByText("Pending Course Reviews")).toBeInTheDocument();
    expect(screen.getByText("Draft Courses")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Monthly revenue overview area chart" }))
      .toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Student enrollment trends bar chart" }))
      .toBeInTheDocument();
    expect(screen.getByText("Recent Student Activity")).toBeInTheDocument();
    expect(screen.getAllByRole("table")).toHaveLength(4);
    fireEvent.change(screen.getByRole("combobox", { name: "Analytics date range" }), {
      target: { value: "7-days" },
    });
    expect(screen.getByRole("combobox", { name: "Analytics date range" })).toHaveValue(
      "7-days"
    );

    unmount();
    render(
      <MemoryRouter>
        <InstructorCoursesPage />
      </MemoryRouter>
    );
    expect(
      await screen.findByText("Modern Web Development: HTML, CSS & JavaScript")
    ).toBeInTheDocument();
    expect(screen.getByText("Python Programming for Practical Automation"))
      .toBeInTheDocument();
    expect(screen.getByText("Cloud Computing Essentials: AWS Architecture"))
      .toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Preview" })[0]);
    expect(screen.getByRole("dialog", { name: "Course preview" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close preview" }));

    await user.click(screen.getByRole("button", { name: "Table view" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Sort courses" }), {
      target: { value: "students-desc" },
    });
    expect(screen.getByRole("combobox", { name: "Sort courses" })).toHaveValue(
      "students-desc"
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Select all visible courses" }));
    expect(screen.getByText(/6 selected/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Filter courses by category" }), {
      target: { value: "Python Programming" },
    });
    expect(screen.getByText("Python Programming for Practical Automation"))
      .toBeInTheDocument();
    expect(screen.queryByText("Cloud Computing Essentials: AWS Architecture"))
      .not.toBeInTheDocument();
    expect(screen.getByText(/^1 course/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Filter courses by category" }), {
      target: { value: "all" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Search instructor courses" }), {
      target: { value: "missing-course-title" },
    });
    expect(screen.getByText("No courses match the active filters")).toBeInTheDocument();
  });
});
