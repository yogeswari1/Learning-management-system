import {
  Award,
  Bell,
  BookOpen,
  BadgeCheck,
  CalendarCheck2,
  ClipboardList,
  Compass,
  CreditCard,
  FileCheck2,
  Heart,
  LayoutDashboard,
  Settings,
  TrendingUp,
  User,
} from "lucide-react";

import type { BreadcrumbSegment, NavGroup, NavItem } from "@/config/navigation";

/** Primary links placed directly in the horizontal Learner Portal top navbar. */
export const LEARNER_PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "learner-my-learning",
    label: "My Learning",
    path: "/learn/my-learning",
    icon: BookOpen,
    description: "Enrolled, in-progress, and completed courses with resume.",
  },
  {
    id: "learner-wishlist",
    label: "Wishlist",
    path: "/learn/wishlist",
    icon: Heart,
    description: "Saved courses ready for future enrollment.",
  },
] as const;

/** Secondary links placed inside the Learner top navbar "More" and Profile menus. */
export const LEARNER_MORE_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "learner-dashboard",
    label: "Home",
    path: "/learn",
    icon: LayoutDashboard,
    description:
      "Personal learning overview, active study tracks, and upcoming checkpoints.",
  },
  {
    id: "learner-explore",
    label: "Explore Courses",
    path: "/learn/explore",
    icon: Compass,
    description:
      "Discover courses by category, save to wishlist, or enroll in Demo Mode.",
  },
  {
    id: "learner-assignments",
    label: "Assignments",
    path: "/learn/assignments",
    icon: ClipboardList,
    description: "Pending, submitted, and graded coursework deliverables.",
  },
  {
    id: "learner-assessments",
    label: "Assessments",
    path: "/learn/assessments",
    icon: FileCheck2,
    description: "Interactive quizzes, attempts, and score summaries.",
  },
  {
    id: "learner-certificates",
    label: "Certificates",
    path: "/learn/certificates",
    icon: Award,
    description: "Earned completion credentials and downloadable verification.",
  },
  {
    id: "learner-progress",
    label: "Progress",
    path: "/learn/progress",
    icon: TrendingUp,
    description: "Course-by-course completion progress and module checklist.",
  },
  {
    id: "learner-activity",
    label: "Attendance",
    path: "/learn/activity",
    icon: CalendarCheck2,
    description: "Study streaks, attendance records, and learning sessions.",
  },
  {
    id: "learner-orders",
    label: "Purchase History",
    path: "/learn/orders",
    icon: CreditCard,
    description: "Enrollment invoices and payment records.",
  },
  {
    id: "learner-subscriptions",
    label: "Subscriptions",
    path: "/learn/subscriptions",
    icon: BadgeCheck,
    description:"Explore subscription plans and manage your learning subscription.",
  },
  {
    id: "learner-notifications",
    label: "Notifications",
    path: "/learn/notifications",
    icon: Bell,
    description: "Course milestones, grading alerts, and certificate notices.",
  },
  {
    id: "learner-profile",
    label: "Profile",
    path: "/learn/profile",
    icon: User,
    description: "Learner profile information and learning goals.",
  },
  {
    id: "learner-settings",
    label: "Settings",
    path: "/learn/settings",
    icon: Settings,
    description: "Playback preferences and notification controls.",
  },
] as const;

/** Complete list of all 13 Learner Portal navigation items. */
export const LEARNER_NAV_ITEMS: readonly NavItem[] = [
  ...LEARNER_PRIMARY_NAV_ITEMS,
  ...LEARNER_MORE_NAV_ITEMS,
] as const;

export const LEARNER_NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "learning-hub",
    title: "Learning",
    items: LEARNER_PRIMARY_NAV_ITEMS,
  },
  {
    id: "more",
    title: "Progress & Account",
    items: LEARNER_MORE_NAV_ITEMS,
  },
] as const;

export function resolveLearnerBreadcrumbs(
  pathname: string
): BreadcrumbSegment[] {
  const root: BreadcrumbSegment = { label: "HRX Learn", to: "/learn" };

  if (pathname === "/learn/cart") {
    return [root, { label: "Shopping Cart" }];
  }

  if (pathname === "/learn/teach") {
    return [root, { label: "Teach on HRX" }];
  }

  if (/^\/learn\/courses\/[^/]+\/play$/.test(pathname)) {
    return [
      root,
      { label: "My Learning", to: "/learn/my-learning" },
      { label: "Course Player" },
    ];
  }

  if (/^\/learn\/courses\/[^/]+$/.test(pathname)) {
    return [
      root,
      { label: "Explore Courses", to: "/learn/explore" },
      { label: "Course Details" },
    ];
  }

  const exact = LEARNER_NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) {
    return [root, { label: exact.label }];
  }

  const matched = LEARNER_NAV_ITEMS.find(
    (item) => item.path !== "/learn" && pathname.startsWith(item.path)
  );
  if (matched) {
    return [root, { label: matched.label, to: matched.path }, { label: "Details" }];
  }
  return [root, { label: "Home" }];
}
