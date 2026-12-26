import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  ClipboardList,
  CreditCard,
  FileCheck2,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useBusinessAuth } from "@/context/useBusinessAuth";
import type { WorkspaceContextResponse } from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessWorkspaceLayout() {
  const {
    user,
    role,
    canManage,
    isOrgAdmin,
    organization,
    membership,
    isAuthenticated,
    isInitializing,
    signOut,
  } = useBusinessAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-5 py-3 text-sm text-[#64748B]">
          <Loader2 className="size-4 animate-spin text-[#6D28D9]" />
          <span>Verifying HRX Business session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !organization) {
    return <Navigate to="/business/sign-in" replace />;
  }

  const outletContext: WorkspaceContextResponse = {
    has_workspace: true,
    is_super_admin: false,
    role,
    can_manage: canManage,
    is_org_admin: isOrgAdmin,
    organization,
    membership,
  };

  const navItems = [
    { to: "/business/dashboard", label: "Overview Dashboard", icon: LayoutDashboard, end: true },
    { to: "/business/dashboard/my-learning", label: "Employee Learning", icon: GraduationCap, end: false },
    { to: "/business/dashboard/assignments", label: "Assignments", icon: ClipboardList, end: false },
    { to: "/business/dashboard/quizzes", label: "Quizzes", icon: FileCheck2, end: false },
    { to: "/business/dashboard/courses", label: "Course Management", icon: BookOpen, end: false },
    { to: "/business/dashboard/learning-paths", label: "Learning Paths", icon: Layers, end: false },
    ...(canManage
      ? [
          { to: "/business/dashboard/people?tab=users", label: "Manage Users", icon: Users, end: false },
          // { to: "/business/dashboard/people?tab=groups", label: "Groups", icon: Users, end: false },
          { to: "/business/dashboard/analytics", label: "Analytics & Reports", icon: BarChart3, end: false },
          { to: "/business/dashboard/settings", label: "Organization Settings", icon: Settings, end: false },
          { to: "/business/dashboard/subscription", label: "Subscription & Seats", icon: CreditCard, end: false },
        ]
      : []),
  ];

  const handleLogout = async () => {
    await signOut();
    navigate("/business/sign-in", { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      {/* Row 1: Main Top Header */}
      <header className="sticky top-0 z-40 bg-white shadow-2xs">
        <div className="border-b border-slate-800 bg-[#171717] text-white">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/business/dashboard" className="shrink-0">
                <BrandLogo tone="dark" subtitle={organization.name} />
              </Link>
              <Badge
                variant="brand"
                className="hidden border-none bg-[#6D28D9] text-white sm:inline-flex"
              >
                {role?.replace("_", " ").toUpperCase() ?? "MEMBER"}
              </Badge>
              <span className="hidden text-xs text-slate-400 md:inline">
                {organization.member_count} / {organization.seat_limit} seats
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <span className="hidden text-xs text-slate-300 md:inline">
                {user?.full_name || user?.email}
              </span>
              <Link
                to="/business"
                className={cn(
                  buttonVariants({ variant: "outline", size: "xs" }),
                  "border-slate-700 bg-transparent text-slate-200 hover:bg-white/10"
                )}
              >
                <ArrowLeft className="size-3.5" />
                <span className="hidden sm:inline">Business Website</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => void handleLogout()}
                aria-label="Sign out of HRX Business"
                className="text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Row 2: Horizontal Business Navigation Bar (Udemy Business / Super Admin / Learner Pattern) */}
        <nav
          aria-label="Business dashboard navigation"
          className="border-b border-[#E2E8F0] bg-white"
        >
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
            {navItems.map((item) => {
              const isManageUsers = item.to === "/business/dashboard/people?tab=users";
              const isPeopleTab = item.to.includes("?tab=");
              const customActive = isManageUsers
                ? location.pathname === "/business/dashboard/people" &&
                  (!location.search || location.search === "?tab=users")
                : isPeopleTab
                  ? location.pathname === "/business/dashboard/people" &&
                    location.search === `?${item.to.split("?")[1]}`
                  : undefined;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => {
                    const active = customActive !== undefined ? customActive : isActive;
                    return cn(
                      "inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-semibold whitespace-nowrap transition-colors",
                      active
                        ? "border-[#6D28D9] bg-[#F5F3FF]/60 text-[#6D28D9]"
                        : "border-transparent text-[#475569] hover:border-slate-300 hover:bg-[#F8FAFC] hover:text-[#171717]"
                    );
                  }}
                >
                  <item.icon className="size-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content Area (Full Width, No Left Sidebar) */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <Outlet context={outletContext} />
        </div>
      </main>
    </div>
  );
}
