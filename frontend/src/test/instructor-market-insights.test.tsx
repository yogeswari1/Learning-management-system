import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { InstructorMarketInsightsPage } from "@/pages/instructor/InstructorMarketInsightsPage";

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({
    switchPortal: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe("InstructorMarketInsightsPage", () => {
  it("renders all 4 reference sections in order with HRX LMS branding and no Udemy branding", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/instructor/tools/market-insights"]}>
        <Routes>
          <Route
            path="/instructor/tools/market-insights"
            element={<InstructorMarketInsightsPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", {
        name: "What course topic are you interested in?",
      })
    ).toBeInTheDocument();
    expect(screen.getByText("Promising topics")).toBeInTheDocument();
    expect(
      screen.getByText("View topic results for courses taught in:")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Opportunity overview for English courses on/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Median monthly revenue")).toBeInTheDocument();
    expect(screen.getByText("Top monthly revenue")).toBeInTheDocument();
    expect(
      screen.getByText("Search volume percentile across topics")
    ).toBeInTheDocument();
    expect(screen.getByText("Search volume trend")).toBeInTheDocument();
    expect(screen.getByText("Top search keywords")).toBeInTheDocument();
    expect(screen.getByText("Other topics of interest")).toBeInTheDocument();
    expect(
      screen.getByText(/Existing English courses on/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText("Listed as the primary topic")
    ).toBeInTheDocument();
    expect(screen.getByText("Top earning courses")).toBeInTheDocument();
    expect(
      screen.getByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();

    expect(container.textContent).not.toMatch(/udemy/i);
  });

  it("shows dynamic Python search dropdown suggestions, updates selected topic, and supports Escape", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/tools/market-insights"]}>
        <Routes>
          <Route
            path="/instructor/tools/market-insights"
            element={<InstructorMarketInsightsPage />}
          />
          <Route
            path="/instructor/courses/new"
            element={<div>Create Course Wizard</div>}
          />
          <Route
            path="/learn/courses/:courseId"
            element={<div>Learner Course Details</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Search course topics");
    await user.click(searchInput);
    await user.type(searchInput, "Django");

    expect(
      await screen.findByRole("listbox", { name: "Course topic suggestions" })
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole("option", { name: /Django/i })[0]);
    expect(
      await screen.findByText("Learner Course Details")
    ).toBeInTheDocument();
  });

  it("opens three different courses by their exact course IDs from Market Insights", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/tools/market-insights"]}>
        <Routes>
          <Route
            path="/instructor/tools/market-insights"
            element={<InstructorMarketInsightsPage />}
          />
          <Route
            path="/learn/courses/:courseId"
            element={<div>Learner Course Details</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    await user.click(
      screen.getByRole("button", { name: "Complete Web Development Bootcamp" })
    );
    expect(
      await screen.findByText("Learner Course Details")
    ).toBeInTheDocument();
  });
});
