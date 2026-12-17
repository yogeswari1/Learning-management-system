import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBreadcrumbSegments } from "@/config/navigation";
import { useAuth } from "@/context/useAuth";

interface TopNavBarProps {
  onOpenMobileMenu: () => void;
}

/** Sticky top bar featuring route-aware breadcrumbs, global course search, notifications, and Super Admin controls. */
export function TopNavBar({ onOpenMobileMenu }: TopNavBarProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const breadcrumbs = getBreadcrumbSegments(location.pathname);
  const displayName = user?.full_name?.trim() || "Super Administrator";
  const initial = (displayName[0] || user?.email?.[0] || "S").toUpperCase();

  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);

  const handleGlobalSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = globalSearch.trim();
    if (!trimmed) {
      navigate("/courses");
      return;
    }
    navigate(`/courses?search=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      const logoutTask = logout();
      navigate("/login", { replace: true, state: { signingOut: true } });
      await logoutTask;
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Drawer Trigger + Multi-Level Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex size-9 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#171717] transition-colors hover:bg-[#F8FAFC] lg:hidden"
          >
            <Menu className="size-4" />
          </button>

          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm"
          >
            {breadcrumbs.map((segment, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span
                  key={`${segment.label}-${index}`}
                  className={cnBreadcrumbWrap(index, isLast)}
                >
                  {index > 0 && (
                    <ChevronRight className="size-3.5 shrink-0 text-[#64748B]" />
                  )}
                  {segment.to && !isLast ? (
                    <Link
                      to={segment.to}
                      className="truncate font-medium text-[#64748B] transition-colors hover:text-[#6D28D9]"
                    >
                      {segment.label}
                    </Link>
                  ) : (
                    <span
                      className={
                        isLast
                          ? "truncate font-bold text-[#171717]"
                          : "truncate font-medium text-[#64748B]"
                      }
                    >
                      {segment.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
        </div>

        {/* Center: Global Course Search */}
        <form
          onSubmit={handleGlobalSearch}
          className="relative hidden w-64 md:block lg:w-72"
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            aria-label="Global course search"
            placeholder="Search courses..."
            className="h-9 w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] pr-3 pl-8 text-xs text-[#171717] placeholder:text-[#64748B] focus:border-[#6D28D9] focus:bg-white focus:outline-none"
          />
        </form>

        {/* Right: Notifications Popover + Identity + Sign Out */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="flex size-9 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#171717]"
            >
              <Bell className="size-4" />
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Notification panel"
                className="absolute top-full right-0 z-40 mt-2 w-72 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xl sm:w-80"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5">
                  <span className="text-xs font-bold text-[#171717]">
                    Notifications
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    Real-time Pending
                  </Badge>
                </div>
                <div className="p-4 text-xs text-[#64748B]">
                  <p className="font-semibold text-[#171717]">
                    No active platform alerts
                  </p>
                  <p className="mt-1 leading-relaxed">
                    System notifications and learner submission alerts will
                    appear here once backend notification endpoints are wired.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="hidden items-center gap-2 border-l border-[#E2E8F0] pl-3 md:flex">
            <div className="flex size-8 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white">
              {initial}
            </div>
            <div className="leading-tight">
              <p className="flex items-center gap-1 text-xs font-bold text-[#171717]">
                <span>{displayName}</span>
                <ShieldCheck className="size-3.5 text-[#6D28D9]" />
              </p>
              <p className="text-[11px] text-[#64748B]">
                {user?.email ?? "—"}
              </p>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleLogout()}
            disabled={isSigningOut}
          >
            <LogOut className="text-[#6D28D9]" />
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}

function cnBreadcrumbWrap(index: number, isLast: boolean): string {
  if (isLast) {
    return "flex min-w-0 items-center gap-1.5";
  }
  if (index === 0) {
    return "hidden items-center gap-1.5 sm:flex";
  }
  return "hidden items-center gap-1.5 md:flex";
}