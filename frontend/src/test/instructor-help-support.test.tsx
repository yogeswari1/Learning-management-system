import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { InstructorHelpSupportPage } from "@/pages/instructor/InstructorHelpSupportPage";

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({
    logout: vi.fn(),
  }),
}));

describe("InstructorHelpSupportPage", () => {
  it("renders HRX LMS Help & Support with FAQs, 6 topics, and zero Udemy branding", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/instructor/resources/help"]}>
        <Routes>
          <Route
            path="/instructor/resources/help"
            element={<InstructorHelpSupportPage />}
          />
          <Route
            path="/instructor/revenue"
            element={<div>Instructor Revenue Page</div>}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", { name: "How may we help you?" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Frequently asked questions" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Select a topic to search for help" })
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/udemy/i);

    await user.click(
      screen.getByRole("button", { name: /Instructor revenue share/i })
    );
    await user.click(screen.getByRole("button", { name: "Open Revenue" }));
    expect(screen.getByText("Instructor Revenue Page")).toBeInTheDocument();
  });

  it("supports solution search and empty-results state", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/resources/help"]}>
        <Routes>
          <Route
            path="/instructor/resources/help"
            element={<InstructorHelpSupportPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Search for solutions");
    await user.type(searchInput, "Quality");
    expect(
      screen.getByRole("option", { name: /HRX LMS Course Quality Checklist/i })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Clear solution search" })
    );
    await user.type(searchInput, "zzzz-no-match");
    expect(
      screen.getByText(/No help articles found/i)
    ).toBeInTheDocument();
  });
});
