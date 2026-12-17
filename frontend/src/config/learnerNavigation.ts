import {
  Award,
  Bell,
  BookOpen,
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

export const LEARNER_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "learner-dashboard",
    label: "Dashboard",
    path: "/learn",
    icon: LayoutDashboard,
    description:
      "Personal learning overview, active study tracks, hours logged, and upcoming checkpoints.",
  },
  {
    id: "learner-explore",
    label: "Explore Courses",
    path: "/learn/explore",
    icon: Compass,
    description:
      "Browse and filter the full demo course marketplace, save to wishlist, or enroll instantly.",
  },
  {
    id: "learner-my-learning",
    label: "My Learning",
    path: "/learn/my-learning",
    icon: BookOpen,
    description:
      "Active, completed, and not-started courses with module progress and quick resume.",
  },
  {
    id: "learner-wishlist",
    label: "Wishlist",
    path: "/learn/wishlist",
    icon: Heart,
    description: "Saved courses queued for upcoming study and direct demo enrollment.",
  },
  {
    id: "learner-assessments",
    label: "Assessments",
    path: "/learn/assessments",
    icon: FileCheck2,
    description:
      "Interactive demo quizzes, upcoming evaluations, past attempts, and instant scorecards.",
  },
  {
    id: "learner-progress",
    label: "Learning Progress",
    path: "/learn/progress",
    icon: TrendingUp,
    description:
      "Overall curriculum completion metrics, course-wise bars, and module checklists.",
  },
  {
    id: "learner-certificates",
    label: "Certificates",
    path: "/learn/certificates",
    icon: Award,
    description:
      "Verified demo completion credentials, credential IDs, and downloadable summaries.",
  },
  {
    id: "learner-orders",
    label: "Purchase History",
    path: "/learn/orders",
    icon: CreditCard,
    description: "Demo enrollment invoices, payment methods, and receipt records.",
  },
  {
    id: "learner-notifications",
    label: "Notifications",
    path: "/learn/notifications",
    icon: Bell,
    description: "Course milestones, assessment alerts, and certificate notifications.",
  },
  {
    id: "learner-profile",
    label: "Profile",
    path: "/learn/profile",
    icon: User,
    description: "Authenticated learner account summary, learning bio, and focus areas.",
  },
  {
    id: "learner-settings",
    label: "Settings",
    path: "/learn/settings",
    icon: Settings,
    description: "Study reminders, playback preferences, and notification controls.",
  },
] as const;

export const LEARNER_NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "learning-hub",
    title: "Learning Hub",
    items: LEARNER_NAV_ITEMS.slice(0, 4),
  },
  {
    id: "performance-records",
    title: "Performance & Records",
    items: LEARNER_NAV_ITEMS.slice(4, 8),
  },
  {
    id: "account",
    title: "Account",
    items: LEARNER_NAV_ITEMS.slice(8, 11),
  },
] as const;

export function resolveLearnerBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  const root: BreadcrumbSegment = { label: "Learner Portal", to: "/learn" };
  const exact = LEARNER_NAV_ITEMS.find((item) => item.path === pathname);
  if (!exact || exact.path === "/learn") {
    return [root, { label: "Dashboard" }];
  }
  return [root, { label: exact.label }];
}
