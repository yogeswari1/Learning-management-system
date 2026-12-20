import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LearnerDemoProvider } from "@/context/LearnerDemoContext";
import { ExploreCoursesPage } from "@/pages/public/ExploreCoursesPage";
import { LearnerExploreCoursesPage } from "@/pages/learner/LearnerExploreCoursesPage";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PUBLISHED_INSTRUCTOR_COURSE = {
  id: "inst-pub-101",
  title: "PostgreSQL & Django Production Engineering",
  subtitle: "End-to-end backend architecture",
  description: "Build resilient Django REST APIs with PostgreSQL.",
  domain: "Development",
  category: "Backend",
  level: "Intermediate",
  thumbnail_url: "",
  price: "79.00",
  currency: "USD",
  duration_label: "10 hours",
  learning_outcomes: ["Design normalized schemas"],
  status: "published",
  review_notes: "",
  submitted_at: "2026-12-18T10:00:00Z",
  reviewed_at: "2026-12-18T12:00:00Z",
  published_at: "2026-12-18T13:00:00Z",
  instructor_name: "HRX Demo Learner",
  instructor_email: "demo.learner@hrxlms.com",
  sections: [{ id: "s-1", course: "inst-pub-101", title: "Foundations", order_index: 1, lectures: [] }],
  assessments: [],
  assignments: [],
  enrollments_count: 3,
  average_rating: 4.9,
  reviews_count: 2,
  created_at: "2026-12-18T09:00:00Z",
  updated_at: "2026-12-18T13:00:00Z",
};

describe("Published Instructor Course Catalog Sync (Phase 2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays published instructor courses from /api/v1/public/lms/courses/ on public /explore", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/public/lms/courses/")) {
        return jsonResponse({ count: 1, results: [PUBLISHED_INSTRUCTOR_COURSE] });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    render(
      <MemoryRouter initialEntries={["/explore"]}>
        <Routes>
          <Route path="/explore" element={<ExploreCoursesPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText("PostgreSQL & Django Production Engineering")
    ).toBeInTheDocument();
  });

  it("displays published instructor courses on /learn/explore alongside learner catalog", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/public/lms/courses/")) {
        return jsonResponse({ count: 1, results: [PUBLISHED_INSTRUCTOR_COURSE] });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    render(
      <MemoryRouter initialEntries={["/learn/explore"]}>
        <LearnerDemoProvider>
          <Routes>
            <Route path="/learn/explore" element={<LearnerExploreCoursesPage />} />
          </Routes>
        </LearnerDemoProvider>
      </MemoryRouter>
    );

    expect(
      (await screen.findAllByText("PostgreSQL & Django Production Engineering"))
        .length
    ).toBeGreaterThan(0);
  });
});
