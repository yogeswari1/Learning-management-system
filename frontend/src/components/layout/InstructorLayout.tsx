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

function isPrimaryRouteActive(
  id: (typeof INSTRUCTOR_NAV_ITEMS)[number]["id"],
  pathname: string
): boolean {
  if (id === "courses") {
    return pathname.startsWith("/instructor/courses") ||
      pathname.startsWith("/instructor/course-bundles");
  }
  if (id === "communication") {
    return [
      "/instructor/questions",
      "/instructor/messages",
      "/instructor/assignments",
      "/instructor/announcements",
    ].some((path) => pathname.startsWith(path));
  }
  if (id === "performance") {
    return pathname === "/instructor" ||
      [
        "/instructor/performance",
        "/instructor/revenue",
        "/instructor/students",
        "/instructor/reviews",
        "/instructor/engagement",
        "/instructor/content-quality",
        "/instructor/traffic-conversion",
      ].some((path) => pathname.startsWith(path));
  }
  if (id === "tools") return pathname.startsWith("/instructor/tools");
  if (id === "resources") return pathname.startsWith("/instructor/resources");
  return false;
}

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

  const renderNavigation = (mobile = false) => (
    <nav
      aria-label={mobile ? "Mobile Instructor Navigation" : "Instructor Navigation"}
      className="space-y-1"
    >
      {INSTRUCTOR_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isPrimaryRouteActive(item.id, location.pathname);
        const className = cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active
            ? "bg-white/10 text-white ring-1 ring-inset ring-white/10"
            : "text-white/75 hover:bg-white/5 hover:text-white"
        );
        const content = (
          <>
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </>
        );

        return item.action === "switch-to-learning" ? (
          <button
            key={item.id}
            type="button"
            disabled={switching}
            onClick={() => {
              setMobileMenuOpen(false);
              void handleSwitchToLearner();
            }}
            className={className}
          >
            {switching ? <Loader2 className="size-4 animate-spin" /> : content}
          </button>
        ) : (
          <NavLink
            key={item.id}
            to={item.path}
            onClick={() => setMobileMenuOpen(false)}
            className={className}
          >
            {content}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-white text-[#171717]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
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
              {demoMode
                ? instructorDemo.profile.full_name
                : user?.full_name?.trim() || user?.email}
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
              <span>{switching ? "Switching..." : "Switch to Learning"}</span>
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
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-[#242327] px-4 py-4 lg:hidden">
            {renderNavigation(true)}
          </div>
        )}
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside
          aria-label="Instructor workspace navigation"
          className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col bg-[#242327] px-3 py-6 lg:flex"
        >
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
            Instructor workspace
          </p>
          {renderNavigation()}
          <div className="mt-auto px-3 pt-6 text-[11px] leading-relaxed text-white/45">
            Create, teach, and grow with HRX.
          </div>
        </aside>

        <div className="min-w-0 flex-1 bg-white">
          <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6 lg:px-8">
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
    </div>
  );
}
