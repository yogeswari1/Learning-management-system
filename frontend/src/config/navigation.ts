import {
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Code2,
  CreditCard,
  Database,
  FileCheck2,
  FolderTree,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldCheck,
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

export interface NavGroup {
  id: string;
  title: string;
  items: readonly NavItem[];
}

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

/** Primary links displayed directly in the horizontal Super Admin top navbar. */
export const ADMIN_PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    description: "Platform summary, analytics, and recent enrollments.",
  },
  {
    id: "courses",
    label: "Courses",
    path: "/courses",
    icon: BookOpen,
    description: "Course catalog management, publishing, and lifecycle controls.",
  },
  {
    id: "learners",
    label: "Learners",
    path: "/learners",
    icon: Users,
    description: "Learner directory, account status, and enrollment tracking.",
  },
  {
    id: "enrollments",
    label: "Enrollments",
    path: "/enrollments",
    icon: ClipboardCheck,
    description: "Manual learner enrollments, progress, and cancellations.",
  },
  {
    id: "assignments",
    label: "Assignments",
    path: "/assignments",
    icon: ClipboardList,
    description: "Course assignments, submission review, grading, and feedback.",
  },
  {
    id: "assessments",
    label: "Assessments",
    path: "/assessments",
    icon: FileCheck2,
    description: "Quizzes, evaluations, grading thresholds, and completion rules.",
  },
  {
    id: "reports",
    label: "Reports",
    path: "/reports",
    icon: BarChart3,
    description: "Revenue, enrollment trends, and operational reporting.",
  },
] as const;

/** Secondary administrative links placed inside the top navbar "More" dropdown. */
export const ADMIN_MORE_NAV_ITEMS: readonly NavItem[] = [
  {
    id: "categories",
    label: "Categories",
    path: "/categories",
    icon: FolderTree,
    description: "Course categories and classification structure.",
  },
  {
    id: "modules-media",
    label: "Modules & Media",
    path: "/modules-media",
    icon: Layers,
    description: "Course modules, lesson order, and learning media assets.",
  },
  {
    id: "coding-exercises",
    label: "Coding Exercises",
    path: "/coding-exercises",
    icon: Code2,
    description: "Interactive coding challenges, test cases, and course assignments.",
  },
  {
    id: "orders-payments",
    label: "Orders & Payments",
    path: "/orders-payments",
    icon: CreditCard,
    description: "Orders, payment statuses, and transaction history.",
  },
  {
    id: "certificates",
    label: "Certificates",
    path: "/certificates",
    icon: Award,
    description: "Issued credentials, templates, and revocation controls.",
  },
  {
    id: "question-banks",
    label: "Question Banks",
    path: "/question-banks",
    icon: Database,
    description: "Reusable assessment question libraries by course.",
  },
  {
    id: "instructors",
    label: "Instructor Management",
    path: "/instructors",
    icon: GraduationCap,
    description:
      "Review instructor onboarding applications, account status, and submitted courses.",
  },
  {
    id: "audit-logs",
    label: "Audit Logs",
    path: "/audit-logs",
    icon: History,
    description: "Platform event trail across Super Admin and Learner actions.",
  },
  {
    id: "enterprise-console",
    label: "Enterprise Console",
    path: "/super-admin",
    icon: ShieldCheck,
    description:
      "Full 16-module Super Admin Console for organizations, roles, support, security, and backups.",
  },
  {
    id: "settings",
    label: "Settings",
    path: "/settings",
    icon: Settings,
    description: "Platform configuration and system preferences.",
  },
] as const;

/** Full flattened list of Super Admin navigation items for routing, breadcrumbs, and menus. */
export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
  ...ADMIN_PRIMARY_NAV_ITEMS,
  ...ADMIN_MORE_NAV_ITEMS,
] as const;

export const ADMIN_NAV_ITEMS = SIDEBAR_NAV_ITEMS;

export const SIDEBAR_NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "primary",
    title: "Core",
    items: ADMIN_PRIMARY_NAV_ITEMS,
  },
  {
    id: "more",
    title: "More Tools",
    items: ADMIN_MORE_NAV_ITEMS,
  },
];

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

/** Build multi-level breadcrumb segments including create, edit, and detail routes. */
export function getBreadcrumbSegments(pathname: string): BreadcrumbSegment[] {
  const navItem = getNavItemByPath(pathname);
  const segments: BreadcrumbSegment[] = [{ label: "HRX LMS", to: "/" }];

  if (navItem.path === "/") {
    segments.push({ label: navItem.label });
    return segments;
  }

  const remainder = pathname.slice(navItem.path.length).replace(/^\/+/, "");
  if (!remainder) {
    segments.push({ label: navItem.label });
    return segments;
  }

  segments.push({ label: navItem.label, to: navItem.path });
  if (remainder === "new") {
    segments.push({ label: "Create New" });
  } else if (remainder.endsWith("/edit")) {
    segments.push({ label: "Edit" });
  } else {
    segments.push({ label: "Details" });
  }
  return segments;
}
