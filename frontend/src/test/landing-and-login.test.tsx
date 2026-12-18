import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import type { DemoCredentialsConfig } from "@/config/demo-credentials";
import { AuthProvider } from "@/context/AuthContext";
import { LoginPage } from "@/pages/LoginPage";

function renderApp(initialPath = "/") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("HRX LMS Redesigned Public Landing Page, Marketplace & Demo Login Panel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it("renders the editorial hero, course categories, platform spotlight, catalog search, and marketplace sections", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({ detail: "Not found" }, 404)
    );

    const user = userEvent.setup();
    renderApp("/");

    const heroHeading = await screen.findByRole("heading", {
      level: 1,
      name: /Find suitable courses from the/i,
    });
    expect(heroHeading).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Explore All Courses" })
    ).toBeInTheDocument();

    // Verify editorial hero sits directly below navigation inside <main>
    const main = screen.getByRole("main");
    const firstSection = main.querySelector("section");
    expect(firstSection?.id).toBe("hero");

    // Top navigation remains intact
    expect(
      screen.getAllByRole("link", { name: "Home" }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole("link", { name: /Explore Courses/i }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole("link", { name: "Categories" }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole("link", { name: "About" }).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole("link", { name: "Contact" }).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/login"
    );
    const getStartedLinks = screen.getAllByRole("link", {
      name: "Get Started",
    });
    expect(getStartedLinks.length).toBeGreaterThanOrEqual(1);
    expect(getStartedLinks[0]).toHaveAttribute("href", "/learn/register");

    // Clearly labeled Sample Demo Catalog notice and section ordering
    expect(
      await screen.findByText("Sample Demo Catalog")
    ).toBeInTheDocument();

    const orderedHeadings = [
      heroHeading,
      screen.getByRole("heading", { name: "Explore course categories" }),
      screen.getByRole("heading", {
        name: "Inside the HRX learning workspace",
      }),
      screen.getByRole("heading", { name: "Explore All Courses" }),
      screen.getByRole("heading", {
        name: "Built for deep mastery across teams",
      }),
      screen.getByRole("heading", { name: "How it works in 5 simple steps" }),
      screen.getByRole("heading", { name: "Trending Now Across Teams" }),
      screen.getByRole("heading", {
        name: "Highest Rated by Verified Reviews",
      }),
      screen.getByRole("heading", { name: "Freshly Published Releases" }),
      screen.getByRole("heading", { name: "Recommended Starting Tracks" }),
      screen.getByRole("heading", {
        name: "Unlock your potential with HRX LMS",
      }),
    ];
    for (let i = 0; i < orderedHeadings.length - 1; i += 1) {
      expect(
        orderedHeadings[i].compareDocumentPosition(orderedHeadings[i + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }

    // All 12 Marketplace Categories
    const categoriesSection = screen
      .getByRole("heading", { name: "Explore course categories" })
      .closest("section");
    expect(categoriesSection).not.toBeNull();
    for (const category of [
      "Python Programming",
      "Full Stack Web Development",
      "Java Development",
      "React.js",
      "Data Science",
      "Artificial Intelligence",
      "Machine Learning",
      "Cloud Computing",
      "AWS",
      "DevOps",
      "Cybersecurity",
      "UI/UX Design",
    ]) {
      expect(
        within(categoriesSection as HTMLElement).getByRole("button", {
          name: new RegExp(category, "i"),
        })
      ).toBeInTheDocument();
    }

    // Both specified notices are completely removed while sample cards & tracks remain intact
    expect(
      screen.queryByText(/Sample \/ Demo Ratings & Reviews Notice/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Demo Preview Active/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Showing 20 of 20 frontend sample demo courses/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /View All Courses/i })
    ).toHaveAttribute("href", "/explore");
    expect(screen.getAllByText(/demo reviews/i).length).toBeGreaterThanOrEqual(
      1
    );
    expect(
      screen.getByRole("heading", { name: "Python Developer Starter Track" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Full Stack Developer Track" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Cloud & DevOps Starter Track" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "AI & Machine Learning Starter Track",
      })
    ).toBeInTheDocument();

    // Functional search & category filtering in Explore All Courses
    const catalogSearchInput = screen.getByLabelText("Search all courses");
    await user.click(catalogSearchInput);
    await user.paste("Kubernetes");
    expect(
      screen.getByText(/Showing 1 of 20 frontend sample demo courses/i)
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Clear catalog search" })
    );
    await user.selectOptions(
      screen.getByLabelText("Filter courses by category"),
      "UI/UX Design"
    );
    expect(
      screen.getByText(/Showing 1 of 20 frontend sample demo courses/i)
    ).toBeInTheDocument();

    // Popular Learning Topics quick-discovery section
    expect(
      screen.getByRole("heading", { name: "Popular Learning Topics" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Kubernetes" })
    ).toHaveAttribute("href", "/explore?search=Kubernetes");

    // Why Learn with HRX LMS?
    expect(screen.getByText("Structured Learning")).toBeInTheDocument();
    expect(screen.getByText("Video Lessons")).toBeInTheDocument();
    expect(screen.getByText("Assessments")).toBeInTheDocument();
    expect(screen.getByText("Assignments")).toBeInTheDocument();
    expect(screen.getByText("Progress Tracking")).toBeInTheDocument();
    expect(screen.getByText("Certificates")).toBeInTheDocument();

    // How It Works
    expect(screen.getByText("Discover")).toBeInTheDocument();
    expect(screen.getByText("Enroll")).toBeInTheDocument();
    expect(screen.getByText("Learn")).toBeInTheDocument();
    expect(screen.getByText("Practice")).toBeInTheDocument();
    expect(screen.getByText("Earn Certificates")).toBeInTheDocument();

    // Footer links
    expect(screen.getByRole("link", { name: "About Us" })).toHaveAttribute(
      "href",
      "/about"
    );
    expect(screen.getByRole("link", { name: "Contact Us" })).toHaveAttribute(
      "href",
      "/contact"
    );
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy"
    );
    expect(
      screen.getByRole("link", { name: "Terms and Conditions" })
    ).toHaveAttribute("href", "/terms");
  }, 15000);

  it("prioritizes live API courses without mixing demo courses when backend returns records", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/categories/")) {
        return jsonResponse({
          count: 1,
          results: [
            {
              id: "cat-1",
              name: "Python Programming",
              slug: "python-programming",
              description: "Python tracks",
              course_count: 1,
              status: "active",
            },
          ],
        });
      }
      if (url.includes("/api/v1/courses/")) {
        return jsonResponse({
          count: 2,
          results: [
            {
              id: "crs-py-1",
              title: "Python Enterprise Engineering",
              description: "Backend systems in Python.",
              category: "Python Programming",
              instructor_name: "Dr. Elena Vance",
              price: 199,
              currency: "USD",
              status: "published",
              rating: 4.9,
              reviews_count: 42,
              duration_minutes: 240,
              is_trending: true,
              created_at: "2026-12-10T00:00:00Z",
            },
            {
              id: "crs-cloud-1",
              title: "Cloud Infrastructure Foundations",
              description: "Production cloud architecture.",
              category: "Cloud Computing",
              price: 249,
              currency: "USD",
              status: "published",
              rating: 4.6,
              reviews_count: 18,
              duration_minutes: 180,
              is_trending: false,
              created_at: "2026-12-15T00:00:00Z",
            },
          ],
        });
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    const user = userEvent.setup();
    renderApp("/");

    expect(
      (await screen.findAllByText("Python Enterprise Engineering")).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Live Catalog")).toBeInTheDocument();
    expect(screen.queryByText("Sample Demo Catalog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Enterprise DevOps, CI/CD & Kubernetes Automation")
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByText("Dr. Elena Vance").length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("$199").length).toBeGreaterThanOrEqual(1);

    // Filter Explore All Courses by category select
    await user.selectOptions(
      screen.getByLabelText("Filter courses by category"),
      "Cloud Computing"
    );
    await user.selectOptions(
      screen.getByLabelText("Sort courses"),
      "highest_rated"
    );

    // Open Course Detail Drawer
    await user.click(
      screen.getAllByRole("button", { name: /Explore Course/i })[0]
    );
    expect(await screen.findByText("Course Summary")).toBeInTheDocument();
  });

  it("navigates via Header Course Search to /explore, Learner Register, and Footer legal/info routes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({ detail: "Not found" }, 404)
    );

    const user = userEvent.setup();
    renderApp("/");

    const headerSearch = screen.getByLabelText("Global public course search");
    await user.type(headerSearch, "Python{Enter}");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Explore Courses" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Search public courses")).toHaveValue("Python");

    await user.click(screen.getByRole("link", { name: "Get Started" }));
    expect(
      await screen.findByRole("heading", { name: "Create a Learner Account" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Super Admin public registration remains disabled/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Full Name"), "Priya Nair");
    await user.type(screen.getByLabelText("Email Address"), "priya@hrx.test");
    await user.type(screen.getByLabelText("Password"), "Str0ngPass!9");
    await user.type(screen.getByLabelText("Confirm Password"), "Str0ngPass!9");
    await user.click(
      screen.getByRole("button", { name: "Register as Learner" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "/api/v1/learner/auth/register/"
    );

    await user.click(screen.getByRole("link", { name: "About Us" }));
    expect(
      await screen.findByRole("heading", { name: "About HRX LMS" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Privacy Policy" }));
    expect(
      await screen.findByRole("heading", { name: "Privacy Policy" })
    ).toBeInTheDocument();
  });

  it("hides demo credentials and displays a clear error if Try Demo Account buttons are unconfigured", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginPage
            demoCredentialsOverride={{ superAdmin: null, learner: null }}
          />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("heading", { name: "Try Demo Account" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Demo Learner" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Demo Super Admin" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Copy/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Demo Login Credentials/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Demo Learner" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Demo Learner account is not configured in this environment."
    );
  });

  it("never exposes credentials in the UI and authenticates via Demo Super Admin button", async () => {
    const user = userEvent.setup();

    const overrideConfig: DemoCredentialsConfig = {
      superAdmin: {
        role: "super_admin",
        label: "Super Admin Demo",
        email: "demo-admin@hrx.test",
        password: "DemoAdmin!Pass1",
      },
      learner: {
        role: "learner",
        label: "Learner Demo",
        email: "demo-learner@hrx.test",
        password: "DemoLearner!Pass1",
      },
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({
        access: "demo-access",
        refresh: "demo-refresh",
        user: {
          id: "admin-uuid",
          email: "demo-admin@hrx.test",
          full_name: "Demo Admin",
          is_super_admin: true,
          role: "super_admin",
          last_login: null,
          created_at: "2026-12-16T00:00:00Z",
        },
      })
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={<LoginPage demoCredentialsOverride={overrideConfig} />}
            />
            <Route path="/" element={<h1>Super Admin Dashboard</h1>} />
            <Route path="/learn" element={<h1>Learner Dashboard</h1>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    // Ensure no credentials appear anywhere in DOM or inputs
    expect(screen.queryByText("demo-admin@hrx.test")).not.toBeInTheDocument();
    expect(screen.queryByText("DemoAdmin!Pass1")).not.toBeInTheDocument();
    expect(screen.queryByText("demo-learner@hrx.test")).not.toBeInTheDocument();
    expect(screen.queryByText("DemoLearner!Pass1")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Work Email")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveValue("");

    await user.click(screen.getByRole("button", { name: "Demo Super Admin" }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Super Admin Dashboard" })
      ).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/auth/login/"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("authenticates Learner via Demo Learner button, opens Learner Dashboard, isolates roles, and logs out", async () => {
    const user = userEvent.setup();
    const overrideConfig: DemoCredentialsConfig = {
      superAdmin: {
        role: "super_admin",
        label: "Super Admin Demo",
        email: "demo-admin@hrx.test",
        password: "DemoAdmin!Pass1",
      },
      learner: {
        role: "learner",
        label: "Learner Demo",
        email: "demo-learner@hrx.test",
        password: "DemoLearner!Pass1",
      },
    };

    const learnerPayload = {
      access: "learner-access-1",
      refresh: "learner-refresh-1",
      user: {
        id: "learner-uuid",
        email: "demo-learner@hrx.test",
        full_name: "HRX Demo Learner",
        is_super_admin: false,
        role: "learner",
        last_login: null,
        created_at: "2026-12-16T00:00:00Z",
      },
    };

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.endsWith("/api/v1/learner/auth/login/")) {
          return jsonResponse(learnerPayload, 200);
        }
        if (url.endsWith("/api/v1/learner/auth/me/")) {
          return jsonResponse(learnerPayload.user, 200);
        }
        if (url.endsWith("/api/v1/learner/auth/logout/")) {
          return jsonResponse({ detail: "Successfully logged out." }, 200);
        }
        return jsonResponse({ detail: "Not found" }, 404);
      });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={<LoginPage demoCredentialsOverride={overrideConfig} />}
            />
            <Route path="/*" element={<AppRoutes />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    // Clicking Demo Learner authenticates cleanly via /api/v1/learner/auth/login/
    await user.click(screen.getByRole("button", { name: "Demo Learner" }));

    expect(
      await screen.findByRole("heading", { name: "Learner Dashboard" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("demo-learner@hrx.test").length).toBeGreaterThanOrEqual(
      1
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/learner/auth/login/"),
      expect.objectContaining({ method: "POST" })
    );

    // Sign out clears tokens cleanly via /api/v1/learner/auth/logout/
    await user.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(await screen.findByText("Sign in to HRX LMS")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/learner/auth/logout/"),
      expect.objectContaining({ method: "POST" })
    );
    expect(
      window.sessionStorage.getItem("lms_super_admin_access_token")
    ).toBeNull();
    expect(window.sessionStorage.getItem("lms_portal_role")).toBeNull();
  });

  it("blocks cross-portal access cleanly between Learner and Super Admin routes and shows demo login failures", async () => {
    const user = userEvent.setup();
    const overrideConfig: DemoCredentialsConfig = {
      superAdmin: {
        role: "super_admin",
        label: "Super Admin Demo",
        email: "demo-admin@hrx.test",
        password: "DemoAdmin!Pass1",
      },
      learner: {
        role: "learner",
        label: "Learner Demo",
        email: "demo-learner@hrx.test",
        password: "DemoLearner!Pass1",
      },
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/learner/auth/login/")) {
        return jsonResponse({ detail: "Invalid email or password." }, 401);
      }
      if (url.endsWith("/api/v1/learner/auth/me/")) {
        return jsonResponse(
          {
            id: "learner-uuid",
            email: "demo-learner@hrx.test",
            full_name: "HRX Demo Learner",
            is_super_admin: false,
            role: "learner",
            last_login: null,
            created_at: "2026-12-16T00:00:00Z",
          },
          200
        );
      }
      return jsonResponse({ detail: "Not found" }, 404);
    });

    // 1. Shows clear error when demo login endpoint rejects credentials
    const { unmount } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={<LoginPage demoCredentialsOverride={overrideConfig} />}
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: "Demo Learner" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password."
    );
    unmount();

    // 2. Authenticated Learner trying to open Super Admin /courses is redirected to /learn
    window.sessionStorage.setItem("lms_super_admin_access_token", "lr-token");
    window.sessionStorage.setItem("lms_portal_role", "learner");
    renderApp("/courses");
    expect(
      await screen.findByRole("heading", { name: "Learner Dashboard" })
    ).toBeInTheDocument();
  });
});
