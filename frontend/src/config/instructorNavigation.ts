import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  DollarSign,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  PlusCircle,
  Star,
  User,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import type { BreadcrumbSegment } from "@/config/navigation";

export interface InstructorNavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  group: "Courses & Content" | "Engagement & Insights" | "Account & Tools";
}

export const INSTRUCTOR_NAV_ITEMS: readonly InstructorNavItem[] = [
  {
    id: "inst-dashboard",
    label: "Dashboard",
    path: "/instructor",
    icon: LayoutDashboard,
    group: "Courses & Content",
  },
  {
    id: "inst-courses",
    label: "Courses",
    path: "/instructor/courses",
    icon: BookOpen,
    group: "Courses & Content",
  },
  {
    id: "inst-create-course",
    label: "Create New Course",
    path: "/instructor/courses/new",
    icon: PlusCircle,
    group: "Courses & Content",
  },
  {
    id: "inst-curriculum",
    label: "Course Curriculum",
    path: "/instructor/curriculum",
    icon: FolderKanban,
    group: "Courses & Content",
  },
  {
    id: "inst-assignments",
    label: "Assignments",
    path: "/instructor/assignments",
    icon: ClipboardList,
    group: "Courses & Content",
  },
  {
    id: "inst-assessments",
    label: "Assessments",
    path: "/instructor/assessments",
    icon: ClipboardCheck,
    group: "Courses & Content",
  },
  {
    id: "inst-performance",
    label: "Performance",
    path: "/instructor/performance",
    icon: BarChart3,
    group: "Engagement & Insights",
  },
  {
    id: "inst-students",
    label: "Students",
    path: "/instructor/students",
    icon: Users,
    group: "Engagement & Insights",
  },
  {
    id: "inst-reviews",
    label: "Reviews",
    path: "/instructor/reviews",
    icon: Star,
    group: "Engagement & Insights",
  },
  {
    id: "inst-questions",
    label: "Q&A / Questions",
    path: "/instructor/questions",
    icon: MessageSquare,
    group: "Engagement & Insights",
  },
  {
    id: "inst-announcements",
    label: "Announcements",
    path: "/instructor/announcements",
    icon: Megaphone,
    group: "Engagement & Insights",
  },
  {
    id: "inst-revenue",
    label: "Revenue",
    path: "/instructor/revenue",
    icon: DollarSign,
    group: "Account & Tools",
  },
  {
    id: "inst-payouts",
    label: "Payout Settings",
    path: "/instructor/payouts",
    icon: Wallet,
    group: "Account & Tools",
  },
  {
    id: "inst-profile",
    label: "Instructor Profile",
    path: "/instructor/profile",
    icon: User,
    group: "Account & Tools",
  },
  {
    id: "inst-tools",
    label: "Teaching Tools",
    path: "/instructor/tools",
    icon: Wrench,
    group: "Account & Tools",
  },
] as const;

export const INSTRUCTOR_HELP_ICON = HelpCircle;

export function resolveInstructorBreadcrumbs(
  pathname: string
): BreadcrumbSegment[] {
  const root: BreadcrumbSegment = {
    label: "HRX Instructor",
    to: "/instructor",
  };
  const exact = INSTRUCTOR_NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) {
    return exact.path === "/instructor"
      ? [root, { label: "Dashboard" }]
      : [root, { label: exact.label }];
  }
  const matched = INSTRUCTOR_NAV_ITEMS.find(
    (item) => item.path !== "/instructor" && pathname.startsWith(item.path)
  );
  return matched ? [root, { label: matched.label }] : [root];
}
