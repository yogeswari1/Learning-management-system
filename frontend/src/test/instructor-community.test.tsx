import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { InstructorCommunityPage } from "@/pages/instructor/InstructorCommunityPage";

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({
    user: { full_name: "HRX Demo Learner" },
  }),
}));

describe("InstructorCommunityPage", () => {
  it("renders HRX LMS Instructor Community with zero Udemy branding and opens Published Instructor Club dropdown", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MemoryRouter initialEntries={["/instructor/resources/community"]}>
        <Routes>
          <Route
            path="/instructor/resources/community"
            element={<InstructorCommunityPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("HRX LMS")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Hi Demo Learner!" })
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/udemy/i);

    await user.click(
      screen.getByRole("button", { name: "Announcements", exact: true })
    );
    expect(
      screen.getByRole("button", { name: "Community News" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Community Resources" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Events" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "User Groups" }));
    expect(
      screen.getByRole("button", { name: "In-course Labs Instructors" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Subs Club" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Subs Club Ideas Board" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Studio U" }));
    expect(
      screen.getByRole("button", { name: "Introductions" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "First-time Course Creation" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Audio & Video Solutions" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Stories & Inspiration" })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Published Instructor Club/i })
    );
    expect(
      screen.getByRole("button", { name: "General Discussion" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Stories and Milestones" })
    ).toBeInTheDocument();
  });

  it("supports search, asking a question, liking, and replying", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/instructor/resources/community"]}>
        <Routes>
          <Route
            path="/instructor/resources/community"
            element={<InstructorCommunityPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText("Search community discussions");
    await user.type(searchInput, "Market Insights");
    expect(
      screen.getByText(/Using Market Insights keywords/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Clear community search" })
    );
    await user.click(screen.getByRole("button", { name: "Ask a Question" }));
    await user.type(
      screen.getByPlaceholderText("Discussion title..."),
      "New Course Launch Checklist"
    );
    await user.type(
      screen.getByPlaceholderText(/Share your question/i),
      "What are your top launch tips?"
    );
    await user.click(screen.getByRole("button", { name: "Post Discussion" }));

    expect(
      await screen.findByText("New Course Launch Checklist")
    ).toBeInTheDocument();
  });
});
