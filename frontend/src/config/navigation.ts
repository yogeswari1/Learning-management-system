import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FolderTree,
  Layers,
  LayoutDashboard,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  description: string;
}

export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    description:
      "Super Admin control plane overview, authenticated session status, and system readiness.",
  },
  {
    id: "courses",
    label: "Course Management",
    path: "/courses",
    icon: BookOpen,
    description:
      "Course catalog governance, publishing controls, and lifecycle structure.",
  },
  {
    id: "categories",
    label: "Categories",
    path: "/categories",
    icon: FolderTree,
    description:
      "Hierarchical course taxonomy and classification structure.",
  },
  {
    id: "modules-media",
    label: "Modules & Media",
    path: "/modules-media",
    icon: Layers,
    description:
      "Curriculum unit structures, learning assets, and media storage governance.",
  },
  {
    id: "learners",
    label: "Learners",
    path: "/learners",
    icon: Users,
    description:
      "Enterprise learner directory, access provisioning, and account lifecycle.",
  },
  {
    id: "enrollments",
    label: "Enrollments",
    path: "/enrollments",
    icon: ClipboardCheck,
    description:
      "Course assignments, cohort allocations, and enrollment policies.",
  },
  {
    id: "orders-payments",
    label: "Orders & Payments",
    path: "/orders-payments",
    icon: CreditCard,
    description:
      "Commercial billing records, transactions, and invoicing controls.",
  },
  {
    id: "assessments",
    label: "Assessments",
    path: "/assessments",
    icon: FileCheck2,
    description:
      "Quizzes, evaluations, grading thresholds, and completion rules.",
  },
  {
    id: "certificates",
    label: "Certificates",
    path: "/certificates",
    icon: Award,
    description:
      "Credential templates, issuance rules, and verification records.",
  },
  {
    id: "reports",
    label: "Reports",
    path: "/reports",
    icon: BarChart3,
    description:
      "Platform-wide compliance exports, audit summaries, and operational reporting.",
  },
  {
    id: "settings",
    label: "Settings",
    path: "/settings",
    icon: Settings,
    description:
      "Global portal configuration, security policies, and system preferences.",
  },
] as const;

export function getNavItemByPath(pathname: string): NavItem {
  if (pathname === "/") {
    return SIDEBAR_NAV_ITEMS[0];
  }
  return (
    SIDEBAR_NAV_ITEMS.find(
      (item) => item.path !== "/" && pathname.startsWith(item.path)
    ) ?? SIDEBAR_NAV_ITEMS[0]
  );
}
