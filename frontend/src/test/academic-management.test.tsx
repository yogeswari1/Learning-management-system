import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { setTokens } from "@/lib/auth-storage";
import {
  normalizeAcademicLinks,
  saActions,
} from "@/super-admin/store/superAdminStore";

function renderAcademic() {
  return render(
    <MemoryRouter initialEntries={["/super-admin/academic"]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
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

describe("Super Admin Academic Management (Phase 2 Completion)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    saActions.resetDemoState("Academic Test");
    setTokens({ access: "a", refresh: "r", role: "super_admin" });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/auth/me/")) {
        return new Response(JSON.stringify(superAdminUser), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ detail: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  it("enforces parent validation, duplicate checks, and referential integrity across all academic entities", () => {
    // Subject validation: invalid parent, bad credits, duplicate code
    expect(
      saActions.createSubject({ name: "Test", code: "SUB-999", departmentId: "bad-dept", credits: 4 }).ok
    ).toBe(false);
    expect(
      saActions.createSubject({ name: "Test", code: "SUB-999", departmentId: "dept-1", credits: 20 }).ok
    ).toBe(false);
    expect(
      saActions.createSubject({ name: "Dup", code: "SUB-201", departmentId: "dept-1", credits: 3 }).ok
    ).toBe(false);
    expect(
      saActions.createSubject({ name: "API Observability", code: "SUB-505", departmentId: "dept-1", programId: "prg-1", credits: 3 }).ok
    ).toBe(true);

    // Program validation & referential integrity
    expect(
      saActions.createProgram({ name: "Bad Dept Prog", code: "PRG-BAD", departmentId: "missing", durationMonths: 6, status: "active" }).ok
    ).toBe(false);
    expect(
      saActions.createProgram({ name: "Duplicate", code: "PRG-CED", departmentId: "dept-1", durationMonths: 6, status: "active" }).ok
    ).toBe(false);
    expect(saActions.deleteProgram("prg-1").ok).toBe(false); // referenced by batch & subject
    expect(saActions.deleteDepartment("dept-1").ok).toBe(false); // referenced by category/program/subject

    // Academic Year validation & delete guard
    expect(
      saActions.createAcademicYear({ label: "Bad Dates", startDate: "2029-07-01", endDate: "2029-06-30", status: "upcoming" }).ok
    ).toBe(false);
    expect(saActions.deleteAcademicYear("ay-2026").ok).toBe(false); // current year
    expect(
      saActions.createAcademicYear({ label: "2029-2030", startDate: "2029-07-01", endDate: "2030-06-30", status: "upcoming" }).ok
    ).toBe(true);

    // Batch validation & delete guard
    expect(
      saActions.createBatch({ name: "Bad Batch", programId: "missing", academicYearId: "ay-2026", status: "upcoming" }).ok
    ).toBe(false);
    expect(saActions.deleteBatch("bat-1").ok).toBe(false); // referenced by sections

    // Section validation & enrolled delete guard
    expect(
      saActions.createSection({ name: "Over Capacity", batchId: "bat-1", instructorName: "TBA", enrolled: 70, capacity: 60 }).ok
    ).toBe(false);
    expect(saActions.deleteSection("sec-1").ok).toBe(false); // has enrolled students
    expect(
      saActions.createSection({ name: "Section Z (Empty)", batchId: "bat-1", instructorName: "TBA", enrolled: 0, capacity: 40 }).ok
    ).toBe(true);
  });

  it("backfills legacy localStorage records without losing data via normalizeAcademicLinks", () => {
    const result = normalizeAcademicLinks({
      departments: [{ id: "d1", name: "Software Engineering", code: "SWE", organizationId: "o1", organizationName: "HRX", headName: "Head", courseCount: 0, studentCount: 0, status: "active" }],
      categories: [{ id: "c1", name: "Web", slug: "web", departmentName: "Software Engineering", description: "", courseCount: 0, status: "active" }],
      programs: [{ id: "p1", name: "Full-Stack", code: "FS", departmentName: "Software Engineering", durationMonths: 6, coursesCount: 0, enrolledStudents: 0, status: "active" }],
      subjects: [{ id: "s1", name: "APIs", code: "API1", departmentName: "Software Engineering", credits: 4, coursesLinked: 0, status: "active" }],
      academicYears: [{ id: "y1", label: "2026-2027", startDate: "2026-07-01", endDate: "2027-06-30", isCurrent: true, programsCount: 1, status: "active" }],
      batches: [{ id: "b1", name: "Cohort 1", programName: "Full-Stack", academicYear: "2026-2027", sectionsCount: 1, studentsCount: 10, status: "active" }],
      sections: [{ id: "sec1", name: "Sec A", batchName: "Cohort 1", instructorName: "Dr. Rao", enrolled: 10, capacity: 20, status: "active" }],
      users: [{ id: "u1", userCode: "INS-1", fullName: "Dr. Rao", email: "rao@test.example", role: "instructor", roleLabel: "Instructor", organizationId: "o1", organizationName: "HRX", status: "active", registrationDate: "2026-01-01", lastActive: "Now", issuesCount: 0, source: "demo" }],
    });

    expect(result.categories[0].departmentId).toBe("d1");
    expect(result.programs[0].departmentId).toBe("d1");
    expect(result.subjects[0].departmentId).toBe("d1");
    expect(result.batches[0].programId).toBe("p1");
    expect(result.batches[0].academicYearId).toBe("y1");
    expect(result.sections[0].batchId).toBe("b1");
    expect(result.sections[0].instructorId).toBe("u1");
  });

  it("supports creating, editing, and confirming deletion across academic tabs in UI", async () => {
    const user = userEvent.setup();
    renderAcademic();

    expect(await screen.findByRole("heading", { name: "Academic Management" })).toBeInTheDocument();

    // Create & edit Subject
    await user.click(screen.getByRole("button", { name: "Subjects" }));
    await user.click(screen.getByRole("button", { name: "New Subject" }));
    const subjModal = screen.getByRole("dialog", { name: "Create Subject" });
    await user.type(within(subjModal).getByPlaceholderText("System Design Basics"), "Distributed Tracing");
    await user.type(within(subjModal).getByPlaceholderText("SUB-501"), "SUB-701");
    await user.click(within(subjModal).getByRole("button", { name: "Save" }));
    expect(within(await screen.findByRole("table")).getByText("Distributed Tracing")).toBeInTheDocument();

    // Confirm delete removes unreferenced Subject
    await user.click(screen.getByRole("button", { name: "Delete Distributed Tracing" }));
    const confirm = await screen.findByRole("dialog", { name: "Delete Subject?" });
    await user.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(within(screen.getByRole("table")).queryByText("Distributed Tracing")).not.toBeInTheDocument();

    // Create Learning Program
    await user.click(screen.getByRole("button", { name: "Learning Programs" }));
    await user.click(screen.getByRole("button", { name: "New Program" }));
    const prgModal = screen.getByRole("dialog", { name: "Create Learning Program" });
    await user.type(within(prgModal).getByPlaceholderText("Platform Reliability Track"), "DevSecOps Track");
    await user.type(within(prgModal).getByPlaceholderText("PRG-SRE"), "PRG-DSO");
    await user.click(within(prgModal).getByRole("button", { name: "Save" }));
    expect(within(await screen.findByRole("table")).getByText("DevSecOps Track")).toBeInTheDocument();

    // Create Academic Year
    await user.click(screen.getByRole("button", { name: "Academic Years" }));
    await user.click(screen.getByRole("button", { name: "New Academic Year" }));
    const yrModal = screen.getByRole("dialog", { name: "Create Academic Year" });
    await user.type(within(yrModal).getByPlaceholderText("2028-2029"), "2028-2029");
    const dateInputs = yrModal.querySelectorAll('input[type="date"]');
    await user.type(dateInputs[0] as HTMLInputElement, "2028-07-01");
    await user.type(dateInputs[1] as HTMLInputElement, "2029-06-30");
    await user.click(within(yrModal).getByRole("button", { name: "Save" }));
    expect(within(await screen.findByRole("table")).getByText("2028-2029")).toBeInTheDocument();
  }, 15000);
});
