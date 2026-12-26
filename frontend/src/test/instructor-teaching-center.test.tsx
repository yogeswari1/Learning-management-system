import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { InstructorTeachingCenterArticlePage } from "@/pages/instructor/InstructorTeachingCenterArticlePage";
import { InstructorTeachingCenterPage } from "@/pages/instructor/InstructorTeachingCenterPage";

describe("InstructorTeachingCenterPage", () => {
  it("renders HRX LMS Teaching Center sections with zero Udemy branding", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/instructor/resources/teaching-center"]}>
        <Routes>
          <Route
            path="/instructor/resources/teaching-center"
            element={<InstructorTeachingCenterPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: "Welcome to the Teaching Center" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Something for every part of your journey",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Have questions?" })
    ).toBeInTheDocument();
    expect(screen.getByText("HRX LMS")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/udemy/i);
  });

  it("opens top navigation dropdowns with exact reference items and navigates on click", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/resources/teaching-center"]}>
        <Routes>
          <Route
            path="/instructor/resources/teaching-center"
            element={<InstructorTeachingCenterPage />}
          />
          <Route
            path="/instructor/tools/test-video"
            element={<div>Test Video Destination</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    await user.click(
      screen.getByRole("button", { name: "Teaching on HRX LMS" })
    );
    expect(
      screen.getByRole("menuitem", { name: "Why teach online with HRX LMS" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", {
        name: "Maggie’s story: From employee to entrepreneur",
      })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Production Hub" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Check your quality with Test Video" })
    );
    expect(screen.getByText("Test Video Destination")).toBeInTheDocument();
  });

  it("supports Teaching Center search, empty state, and navigation to destinations", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/resources/teaching-center"]}>
        <Routes>
          <Route
            path="/instructor/resources/teaching-center"
            element={<InstructorTeachingCenterPage />}
          />
          <Route
            path="/instructor/tools/market-insights"
            element={<div>Market Insights Destination</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Search the Teaching Center");
    await user.click(searchInput);
    await user.type(searchInput, "zzzz-no-match");
    expect(
      screen.getByText(/No Teaching Center guides found/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    await user.type(searchInput, "Market");
    await user.click(
      screen.getByRole("option", { name: /Market your course/i })
    );
    expect(screen.getByText("Market Insights Destination")).toBeInTheDocument();
  });

  it("renders all 6 Learn More categories and opens dedicated article pages", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/resources/teaching-center"]}>
        <Routes>
          <Route
            path="/instructor/resources/teaching-center"
            element={<InstructorTeachingCenterPage />}
          />
          <Route
            path="/instructor/resources/teaching-center/:slug"
            element={<InstructorTeachingCenterArticlePage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: "Learn More" })
    ).toBeInTheDocument();
    expect(screen.getByText("Getting Started with HRX LMS")).toBeInTheDocument();
    expect(screen.getByText("Create Your First Course")).toBeInTheDocument();
    expect(screen.getByText("Course Quality Guidelines")).toBeInTheDocument();
    expect(screen.getByText("Grow Your Teaching Business")).toBeInTheDocument();
    expect(screen.getByText("Instructor Communication")).toBeInTheDocument();
    expect(screen.getByText("Instructor Help & Support")).toBeInTheDocument();

    const learnMoreLinks = screen.getAllByRole("link", { name: "Learn More" });
    expect(learnMoreLinks).toHaveLength(6);
    await user.click(learnMoreLinks[0]);

    expect(
      await screen.findByText("Getting Started with HRX LMS")
    ).toBeInTheDocument();
    expect(screen.getByText("Step-by-Step Instructions")).toBeInTheDocument();
  });
});
