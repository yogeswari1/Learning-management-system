import { useState } from "react";
import {
  ArrowLeftRight,
  ChevronRight,
  FlaskConical,
  Loader2,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  INSTRUCTOR_NAV_ITEMS,
  resolveInstructorBreadcrumbs,
} from "@/config/instructorNavigation";
import { useAuth } from "@/context/useAuth";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { isInstructorDemoMode } from "@/lib/instructors-api";
import { cn } from "@/lib/utils";

const GROUPS = [
  "Courses & Content",
  "Engagement & Insights",
  "Account & Tools",
] as const;

/** Dedicated Instructor Portal layout with Switch to Learning and no repeated login. */
export function InstructorLayout() {
  const { user, logout, switchPortal } = useAuth();
  const { instructorDemo } = useDemoPlatformStore();
  const demoMode = isInstructorDemoMode();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const breadcrumbs = resolveInstructorBreadcrumbs(location.pathname);

  const handleSwitchToLearner = async () => {
    setSwitching(true);
    try {
      await switchPortal("learner");
      navigate("/learn", { replace: true });
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      const task = logout();
      navigate("/login", { replace: true, state: { signingOut: true } });
      await task;
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      {/* Instructor workspace header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={
                mobileMenuOpen
                  ? "Close instructor navigation"
                  : "Open instructor navigation"
              }
              aria-expanded={mobileMenuOpen}
              className="flex size-9 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#171717] lg:hidden"
            >
              {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>

            <Link to="/instructor" className="shrink-0">
              <BrandLogo tone="light" subtitle="Instructor Studio" />
            </Link>
            <Badge variant="brand" className="hidden sm:inline-flex">
              Approved Instructor
            </Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-xs text-[#64748B] md:inline">
              {demoMode ? instructorDemo.profile.full_name : user?.full_name?.trim() || user?.email}
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={switching}
              onClick={() => void handleSwitchToLearner()}
              className="border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]"
            >
              {switching ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ArrowLeftRight className="size-3.5" />
              )}
              <span>
                {switching ? "Switching..." : "Switch to Learning"}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={signingOut}
              onClick={() => void handleLogout()}
              className="hidden sm:inline-flex"
            >
              <LogOut className="size-3.5 text-[#6D28D9]" />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </Button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-3 lg:hidden">
            <nav
              aria-label="Mobile Instructor Navigation"
              className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
            >
              {INSTRUCTOR_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end={item.path === "/instructor"}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-xs transition-colors",
                        isActive
                          ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                          : "font-medium text-[#171717] hover:bg-[#F8FAFC]"
                      )
                    }
                  >
                    <Icon className="size-3.5 shrink-0 text-[#64748B]" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 py-5 sm:px-6 lg:px-8">
        {/* Clean White Desktop Instructor Workspace Navigation */}
        <aside
          aria-label="Instructor Studio Navigation"
          className="hidden w-60 shrink-0 lg:block"
        >
          <div className="sticky top-20 rounded-xl border border-[#E2E8F0] bg-white p-3">
            {GROUPS.map((group) => (
              <div key={group} className="mb-4 last:mb-0">
                <p className="px-2.5 pb-1.5 text-[10px] font-bold tracking-wider text-[#64748B] uppercase">
                  {group}
                </p>
                <nav className="space-y-0.5">
                  {INSTRUCTOR_NAV_ITEMS.filter((i) => i.group === group).map(
                    (item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.id}
                          to={item.path}
                          end={
                            item.path === "/instructor" ||
                            item.path === "/instructor/courses"
                          }
                          className={({ isActive }) =>
                            cn(
                              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                              isActive
                                ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                                : "text-[#171717] hover:bg-[#F8FAFC] hover:text-[#6D28D9]"
                            )
                          }
                        >
                          <Icon className="size-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    }
                  )}
                </nav>
              </div>
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1 space-y-4">
          {demoMode && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-xs text-[#4C1D95]"
            >
              <FlaskConical className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
              <div>
                <p className="font-semibold">Instructor Demo Mode · Alex Morgan</p>
                <p className="mt-0.5">
                  Demo records and edits are stored in this browser only. They are
                  separate from live instructor and learner data.
                </p>
              </div>
            </div>
          )}
          {breadcrumbs.length > 1 && (
            <nav
              aria-label="Instructor Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#64748B]"
            >
              {breadcrumbs.map((seg, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <span
                    key={`${seg.label}-${idx}`}
                    className="flex items-center gap-1.5"
                  >
                    {idx > 0 && <ChevronRight className="size-3.5" />}
                    {seg.to && !isLast ? (
                      <Link
                        to={seg.to}
                        className="font-medium hover:text-[#6D28D9]"
                      >
                        {seg.label}
                      </Link>
                    ) : (
                      <span
                        className={
                          isLast ? "font-semibold text-[#171717]" : "font-medium"
                        }
                      >
                        {seg.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          )}

          <main>
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
