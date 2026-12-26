import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LearnerDemoProvider } from "@/context/LearnerDemoContext";
import {
  getDemoCourseId,
} from "@/data/demoCourseBackendMap";
import { LearnerCourseDetailsPage } from "@/pages/learner/LearnerCourseDetailsPage";
import { LearnerCoursePlayerPage } from "@/pages/learner/LearnerCoursePlayerPage";

const COURSE_ID = "8f30760c-8ab1-4c5e-a3be-54cbcff55bcc";
const VIDEO_URL = "https://cdn.example.test/actual-lecture.mp4";

function contentResponse() {
  return {
    course: {
      id: COURSE_ID,
      title: "AWS Backend Course",
      subtitle: "",
      description: "A real backend course.",
      thumbnail_url: "",
      price: "99.00",
      currency: "USD",
      is_subscription_eligible: true,
    },
    has_full_access: true,
    access_source: "subscription",
    sections: [
      {
        id: "section-1",
        title: "Actual Backend Section",
        order_index: 1,
        lectures: [
          {
            id: "lecture-1",
            title: "Actual Backend Lecture",
            lecture_type: "video",
            video_url: VIDEO_URL,
            duration_minutes: 18,
            resource_title: "",
            resource_url: "",
            content_summary: "Backend-provided lecture summary.",
            is_free_preview: false,
            order_index: 1,
          },
        ],
      },
    ],
  };
}

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("learner backend course content", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it("uses the subscription content endpoint and plays the backend video", async () => {
    window.sessionStorage.setItem("lms_super_admin_access_token", "learner-token");
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      response(contentResponse())
    );

    render(
      <MemoryRouter
        initialEntries={[`/learn/courses/${COURSE_ID}/play`]}
      >
        <Routes>
          <Route
            path="/learn/courses/:courseId/play"
            element={<LearnerCoursePlayerPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText("Access provided by your active subscription")
    ).toBeInTheDocument();
    expect(await screen.findAllByText("Actual Backend Lecture")).toHaveLength(2);
    expect(document.querySelector("video")?.getAttribute("src")).toBe(VIDEO_URL);
    expect(String(fetch.mock.calls[0][0])).toContain(
      `/api/v1/subscriptions/courses/${COURSE_ID}/content/`
    );
  });

  it("renders backend curriculum on course details rather than a generated syllabus", async () => {
    window.sessionStorage.setItem("lms_super_admin_access_token", "learner-token");
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/subscriptions/courses/")) {
        return response(contentResponse());
      }
      return response([]);
    });

    render(
      <MemoryRouter initialEntries={["/learn/courses/demo-crs-aws-architect"]}>
        <LearnerDemoProvider>
          <Routes>
            <Route
              path="/learn/courses/:courseId"
              element={<LearnerCourseDetailsPage />}
            />
          </Routes>
        </LearnerDemoProvider>
      </MemoryRouter>
    );

    await screen.findByText(/Course Syllabus/i);
    expect(
      fetch.mock.calls.some(([input]) =>
        String(input).includes(`/subscriptions/courses/${COURSE_ID}/content/`)
      )
    ).toBe(true);
    expect(
      await screen.findByText(/Actual Backend Section/)
    ).toBeInTheDocument();
    expect(screen.getByText("Actual Backend Lecture")).toBeInTheDocument();
    expect(
      screen.queryByText(/Foundations & Environment Setup/i)
    ).not.toBeInTheDocument();
  });

  it("resolves AWS and DevOps backend UUIDs to a single canonical demo ID", () => {
    expect(getDemoCourseId(COURSE_ID)).toBe("demo-crs-aws-architect");
    expect(getDemoCourseId("d8d5f801-1fe1-4f6c-999b-4cedf01a3af1")).toBe(
      "demo-crs-devops-cicd"
    );
  });
});
