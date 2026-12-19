import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InstructorDashboardPage } from "@/pages/instructor/InstructorDashboardPage";
import { getInstructorPeriodAnalytics } from "@/pages/instructor/instructorDashboardAnalytics";
import { InstructorCoursesPage } from "@/pages/instructor/InstructorCoursesPage";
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
    resetDemoPlatformStore();
    vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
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
