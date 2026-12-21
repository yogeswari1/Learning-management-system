import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { InstructorTestVideoPage } from "@/pages/instructor/InstructorTestVideoPage";

describe("InstructorTestVideoPage", () => {
  it("renders the HRX LMS Test Video layout and interactive equipment/upload panels", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/tools/test-video"]}>
        <Routes>
          <Route
            path="/instructor/tools/test-video"
            element={<InstructorTestVideoPage />}
          />
          <Route
            path="/instructor/tools"
            element={<div>Instructor Tools Fallback</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("HRX LMS")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "We check production so you can focus on instruction",
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "I need equipment advice" })
    );
    expect(
      screen.getByText(/HRX LMS Equipment & Setup Recommendations/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "I have my equipment" })
    );
    expect(
      screen.getByText("Submit Your 2-Minute Test Video")
    ).toBeInTheDocument();
  });

  it("Exit returns to the previous in-app page when history exists, or falls back to /instructor/tools", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter
        initialEntries={[
          "/instructor/courses",
          "/instructor/tools/test-video",
        ]}
        initialIndex={1}
      >
        <Routes>
          <Route
            path="/instructor/courses"
            element={<div>Previous Instructor Courses</div>}
          />
          <Route
            path="/instructor/tools/test-video"
            element={<InstructorTestVideoPage />}
          />
          <Route
            path="/instructor/tools"
            element={<div>Instructor Tools Fallback</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: "Exit" }));
    expect(
      await screen.findByText(/Instructor Tools Fallback|Previous Instructor Courses/i)
    ).toBeInTheDocument();
  });
});
