import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  CheckCheck,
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
import {
  fetchInstructorNotifications,
  markInstructorNotificationsRead,
  type InstructorNotificationRecord,
} from "@/lib/instructors-api";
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
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<InstructorNotificationRecord[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (demoMode) return;
    let active = true;
    fetchInstructorNotifications()
      .then((res) => {
        if (!active) return;
        setNotifications(res.results);
        setUnreadNotifCount(res.unread_count);
      })
      .catch(() => {
        // ignore if unauthenticated
      });
    return () => {
      active = false;
    };
  }, [demoMode]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);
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
        const showLabels = mobile || sidebarExpanded;
        const className = cn(
          "flex w-full items-center rounded-lg py-2.5 text-left text-sm font-medium transition-colors",
          showLabels ? "gap-3 px-3" : "justify-center px-2",
          active
            ? "bg-white/10 text-white ring-1 ring-inset ring-white/10"
            : "text-white/75 hover:bg-white/5 hover:text-white"
        );
        const content = (
          <>
            <Icon className="size-4 shrink-0" />
            {showLabels && <span className="truncate">{item.label}</span>}
          </>
        );

        return item.action === "switch-to-learning" ? (
          <button
            key={item.id}
            type="button"
            title={!showLabels ? item.label : undefined}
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
            title={!showLabels ? item.label : undefined}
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
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Instructor notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex size-9 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#334155] transition-colors hover:bg-[#F8FAFC] hover:text-[#6D28D9]"
              >
                <Bell className="size-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-[#6D28D9] px-1 text-[10px] font-bold text-white">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#F1F5F9] px-4 py-2.5">
                    <span className="text-xs font-bold text-[#171717]">
                      Notifications ({unreadNotifCount} unread)
                    </span>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          void markInstructorNotificationsRead({ mark_all: true }).then((res) => {
                            setUnreadNotifCount(res.unread_count);
                            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                          });
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] hover:underline"
                      >
                        <CheckCheck className="size-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-[#64748B]">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.is_read) {
                              void markInstructorNotificationsRead({ notification_id: n.id }).then(
                                (res) => {
                                  setUnreadNotifCount(res.unread_count);
                                  setNotifications((prev) =>
                                    prev.map((item) =>
                                      item.id === n.id ? { ...item, is_read: true } : item
                                    )
                                  );
                                }
                              );
                            }
                            setNotifOpen(false);
                            if (n.target_url) navigate(n.target_url);
                          }}
                          className={cn(
                            "block w-full px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC]",
                            !n.is_read && "bg-[#F5F3FF]/60"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#171717]">{n.title}</p>
                            {!n.is_read && (
                              <span className="mt-1 size-2 shrink-0 rounded-full bg-[#6D28D9]" />
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[#475569]">{n.message}</p>
                          <p className="mt-1 text-[10px] text-[#94A3B8]">
                            {new Date(n.created_at).toLocaleString()}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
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
          onMouseEnter={() => setSidebarExpanded(true)}
          onMouseLeave={() => setSidebarExpanded(false)}
          className={cn(
            "sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 flex-col bg-[#242327] py-4 transition-all duration-200 lg:flex",
            sidebarExpanded ? "w-60 px-3" : "w-16 px-2"
          )}
        >
          <button
            type="button"
            onClick={() => setSidebarExpanded((prev) => !prev)}
            aria-expanded={sidebarExpanded}
            aria-label={sidebarExpanded ? "Collapse instructor sidebar" : "Expand instructor sidebar"}
            title={sidebarExpanded ? "Collapse sidebar" : "HRX LMS"}
            className={cn(
              "mb-5 flex w-full items-center rounded-lg py-2 text-left transition-colors hover:bg-white/5 focus:outline-none",
              sidebarExpanded ? "px-2" : "justify-center px-0"
            )}
          >
            {sidebarExpanded ? (
              <BrandLogo tone="dark" subtitle="Instructor Studio" />
            ) : (
              <span className="flex size-9 items-center justify-center rounded-lg bg-[#6D28D9] text-xs font-extrabold tracking-tight text-white shadow-sm">
                HX
              </span>
            )}
          </button>
          {renderNavigation()}
          {sidebarExpanded && (
            <div className="mt-auto px-3 pt-6 text-[11px] leading-relaxed text-white/45">
              Create, teach, and grow with HRX.
            </div>
          )}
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
