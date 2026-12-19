import { NavLink } from "react-router-dom";

import { cn } from "@/lib/utils";

const SECTION_TABS = {
  courses: [
    { label: "Courses", path: "/instructor/courses" },
    { label: "Course Bundles", path: "/instructor/course-bundles" },
  ],
  communication: [
    { label: "Q&A", path: "/instructor/questions" },
    { label: "Messages", path: "/instructor/messages" },
    { label: "Assignments", path: "/instructor/assignments" },
    { label: "Announcements", path: "/instructor/announcements" },
  ],
  performance: [
    { label: "Overview", path: "/instructor" },
    { label: "Revenue", path: "/instructor/revenue" },
    { label: "Students", path: "/instructor/students" },
    { label: "Reviews", path: "/instructor/reviews" },
    { label: "Engagement", path: "/instructor/engagement" },
    { label: "Content Quality", path: "/instructor/content-quality" },
    { label: "Traffic and Conversion", path: "/instructor/traffic-conversion" },
  ],
} as const;

export type InstructorNavigationSection = keyof typeof SECTION_TABS;

export function InstructorSecondaryNavigation({
  section,
}: {
  section: InstructorNavigationSection;
}) {
  const tabs = SECTION_TABS[section];

  return (
    <nav
      aria-label={`${section[0].toUpperCase()}${section.slice(1)} navigation`}
      className="mb-5 overflow-x-auto border-b border-[#E2E8F0]"
    >
      <div className="flex min-w-max gap-1">
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/instructor"}
            className={({ isActive }) =>
              cn(
                "border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "border-[#6D28D9] text-[#5B21B6]"
                  : "border-transparent text-[#64748B] hover:border-[#DDD6FE] hover:text-[#171717]"
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
