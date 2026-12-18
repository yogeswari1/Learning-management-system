import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuthProvider } from "@/context/AuthContext";
import { DOMAIN_CATEGORIES } from "@/data/domainCategories";

function renderApp(initialPath: string, asLearner = false) {
  if (asLearner) {
    window.sessionStorage.setItem("lms_super_admin_access_token", "lr-token");
    window.sessionStorage.setItem("lms_super_admin_refresh_token", "lr-refresh");
    window.sessionStorage.setItem("lms_portal_role", "learner");
  }
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("HRX LMS Udemy-Style Domain-Based Category Navigation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/learner/auth/me/")) {
        return new Response(
          JSON.stringify({
            id: "learner-1",
            email: "demo.learner@hrxlms.com",
            full_name: "HRX Demo Learner",
            is_super_admin: false,
            role: "learner",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ detail: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  it("renders the 10 top-level domains below the locked main navbar and opens dark hover/click submenus", async () => {
    const user = userEvent.setup();
    renderApp("/learn/explore", true);

    expect(
      await screen.findByRole("heading", { name: "Explore Courses" })
    ).toBeInTheDocument();

    const domainsNav = screen.getByRole("navigation", {
      name: "Course Domains Navigation",
    });

    const expectedDomains = [
      "Development",
      "Business",
      "Finance & Accounting",
      "IT & Software",
      "Office Productivity",
      "Personal Development",
      "Design",
      "Marketing",
      "Health & Fitness",
      "Music",
    ];
    expect(DOMAIN_CATEGORIES).toHaveLength(10);

    for (const domainLabel of expectedDomains) {
      expect(
        within(domainsNav).getByRole("button", { name: domainLabel })
      ).toBeInTheDocument();
    }

    // Top-level row must not show individual technology items like Python, Java, or React.js
    expect(
      within(domainsNav).queryByRole("button", { name: "Python Programming" })
    ).not.toBeInTheDocument();
    expect(
      within(domainsNav).queryByRole("button", { name: "Java Development" })
    ).not.toBeInTheDocument();
    expect(
      within(domainsNav).queryByRole("button", { name: "React.js" })
    ).not.toBeInTheDocument();

    // Hovering Development displays the dark full-width submenu with Development subcategories
    const devButton = within(domainsNav).getByRole("button", {
      name: "Development",
    });
    fireEvent.mouseEnter(devButton);

    const submenu = await screen.findByRole("region", {
      name: "Development subcategories",
    });
    expect(submenu).toHaveClass("bg-[#171717]");

    for (const sub of [
      "Web Development",
      "Mobile App Development",
      "Software Development",
      "Programming Languages",
      "Game Development",
      "Database Development",
      "Data Science",
      "Artificial Intelligence",
      "Machine Learning",
    ]) {
      expect(
        within(submenu).getByRole("link", { name: sub })
      ).toBeInTheDocument();
    }

    // Hovering Web Development inside dark submenu reveals HTML..Full Stack topics
    fireEvent.mouseEnter(
      within(submenu).getByRole("link", { name: "Web Development" })
    );
    for (const topic of [
      "HTML",
      "CSS",
      "JavaScript",
      "React",
      "Angular",
      "Node.js",
      "Django",
      "Full Stack",
    ]) {
      expect(
        within(submenu).getByRole("link", { name: topic })
      ).toBeInTheDocument();
    }

    // Clicking React topic filters Learner Explore Courses to React courses & shows hierarchy bar
    await user.click(within(submenu).getByRole("link", { name: "React" }));

    const hierarchyBar = await screen.findByLabelText("Active domain filter");
    expect(hierarchyBar).toHaveTextContent("Development");
    expect(hierarchyBar).toHaveTextContent("Web Development");
    expect(hierarchyBar).toHaveTextContent("React");

    expect(
      await screen.findByText("Modern JavaScript & React Architecture")
    ).toBeInTheDocument();
    expect(
      screen.getByText("React.js Frontend Development")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Kubernetes")
    ).not.toBeInTheDocument();

    // Switching to an unpopulated domain like Music shows clean EmptyState without fake courses
    await user.click(within(domainsNav).getByRole("button", { name: "Music" }));
    expect(
      await screen.findByText("No courses match your active filters")
    ).toBeInTheDocument();
  }, 15000);

  it("supports domain/subcategory/topic filtering on public /explore, preserves search/sort, and restores from direct URL", async () => {
    const user = userEvent.setup();
    renderApp("/explore?domain=development&subcategory=programming-languages&topic=python");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Explore Courses" })
    ).toBeInTheDocument();

    // Domain hierarchy bar reflects direct URL params cleanly on reload
    const hierarchyBar = await screen.findByLabelText("Active domain filter");
    expect(hierarchyBar).toHaveTextContent("Development");
    expect(hierarchyBar).toHaveTextContent("Programming Languages");
    expect(hierarchyBar).toHaveTextContent("Python");

    // Existing Python courses appear while non-Python and draft/archived courses are excluded
    expect(
      await screen.findByText("Complete Web Development Bootcamp")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Python Programming for Beginners")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Java Programming and Advanced Concepts")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("AWS Cloud Computing")
    ).not.toBeInTheDocument();

    // Existing search and sort remain functional within domain filter
    await user.selectOptions(
      screen.getByLabelText("Sort catalog courses"),
      "highest_rated"
    );
    const searchInput = screen.getByLabelText("Search public courses");
    await user.type(searchInput, "Algorithms");
    await waitFor(() => {
      expect(
        screen.queryByText("Python Programming for Beginners")
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getByText("Data Structures and Algorithms Using Python")
    ).toBeInTheDocument();

    // Switch via public domain bar to IT & Software -> Cybersecurity
    const domainsNav = screen.getByRole("navigation", {
      name: "Course Domains Navigation",
    });
    await user.click(
      within(domainsNav).getByRole("button", { name: "IT & Software" })
    );
    const itSubmenu = await screen.findByRole("region", {
      name: "IT & Software subcategories",
    });
    await user.click(
      within(itSubmenu).getByRole("link", { name: "Cybersecurity" })
    );

    // Search input still filters if active; clearing search reveals Cybersecurity courses
    await user.click(
      screen.getByRole("button", { name: "Clear public course search" })
    );
    expect(
      await screen.findByText("Cybersecurity Fundamentals")
    ).toBeInTheDocument();
  }, 15000);
});
