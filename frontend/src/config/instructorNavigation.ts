import {
  BarChart3,
  BookOpen,
  MessageCircle,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import type { BreadcrumbSegment } from "@/config/navigation";

export interface InstructorNavItem {
  id: "profile" | "courses" | "communication" | "performance" | "tools" | "resources";
  label: string;
  path: string;
  icon: LucideIcon;
  action?: "switch-to-learning";
}

export const INSTRUCTOR_NAV_ITEMS: readonly InstructorNavItem[] = [
  {
    id: "profile",
    label: "Profile",
    path: "/learn",
    icon: UserRound,
    action: "switch-to-learning",
  },
  {
    id: "courses",
    label: "Courses",
    path: "/instructor/courses",
    icon: BookOpen,
  },
  {
    id: "communication",
    label: "Communication",
    path: "/instructor/questions",
    icon: MessageCircle,
  },
  {
    id: "performance",
    label: "Performance",
    path: "/instructor",
    icon: BarChart3,
  },
  {
    id: "tools",
    label: "Tools",
    path: "/instructor/tools",
    icon: Wrench,
  },
  {
    id: "resources",
    label: "Resources",
    path: "/instructor/resources",
    icon: BookOpen,
  },
] as const;

const ROUTE_LABELS: Array<{ path: string; label: string }> = [
  { path: "/instructor/course-bundles", label: "Course Bundles" },
  { path: "/instructor/courses", label: "Courses" },
  { path: "/instructor/questions", label: "Q&A" },
  { path: "/instructor/messages", label: "Messages" },
  { path: "/instructor/assignments", label: "Assignments" },
  { path: "/instructor/announcements", label: "Announcements" },
  { path: "/instructor/revenue", label: "Revenue" },
  { path: "/instructor/students", label: "Students" },
  { path: "/instructor/reviews", label: "Reviews" },
  { path: "/instructor/engagement", label: "Engagement" },
  { path: "/instructor/content-quality", label: "Content Quality" },
  { path: "/instructor/traffic-conversion", label: "Traffic and Conversion" },
  { path: "/instructor/performance", label: "Overview" },
  { path: "/instructor/tools", label: "Tools" },
  { path: "/instructor/resources", label: "Resources" },
  { path: "/instructor/profile", label: "Instructor Profile" },
  { path: "/instructor/curriculum", label: "Course Curriculum" },
];

export function resolveInstructorBreadcrumbs(
  pathname: string
): BreadcrumbSegment[] {
  const root: BreadcrumbSegment = {
    label: "HRX Instructor",
    to: "/instructor",
  };
  const route = ROUTE_LABELS.find(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`)
  );
  if (pathname === "/instructor" || pathname === "/instructor/") {
    return [root, { label: "Overview" }];
  }
  return route ? [root, { label: route.label }] : [root];
}
