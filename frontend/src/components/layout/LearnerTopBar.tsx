import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resolveLearnerBreadcrumbs } from "@/config/learnerNavigation";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";

interface LearnerTopBarProps {
  onOpenMobileMenu: () => void;
}

function getInitials(
  fullName: string | undefined,
  email: string | undefined
): string {
  const name = fullName?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  return (email?.slice(0, 2) || "LR").toUpperCase();
}

/** Learner Portal header with breadcrumbs, global course search, notification bell, avatar menu, and Sign Out. */
export function LearnerTopBar({ onOpenMobileMenu }: LearnerTopBarProps) {
  const { user, logout } = useAuth();
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useLearnerDemo();

  const location = useLocation();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const breadcrumbs = resolveLearnerBreadcrumbs(location.pathname);
  const displayName = user?.full_name?.trim() || "HRX Learner";
  const initials = getInitials(user?.full_name, user?.email);

  useEffect(() => {
    if (!notifOpen && !profileOpen) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen, profileOpen]);

  const handleGlobalSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = globalSearch.trim();
    if (!trimmed) {
      navigate("/learn/explore");
      return;
    }
    navigate(`/learn/explore?search=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    setIsSigningOut(true);
    setProfileOpen(false);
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
        {/* Left: Mobile Drawer Trigger + Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open learner navigation menu"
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
                  className={
                    isLast
                      ? "flex min-w-0 items-center gap-1.5"
                      : index === 0
                        ? "hidden items-center gap-1.5 sm:flex"
                        : "hidden items-center gap-1.5 md:flex"
                  }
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
          className="relative hidden max-w-sm flex-1 md:block"
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            type="search"
            aria-label="Global learner course search"
            placeholder="Search courses, skills, or tracks..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="h-9 bg-[#F8FAFC] pl-9 text-xs"
          />
        </form>

        {/* Right: Notification Bell + Profile Dropdown + Sign Out */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label="Learner notifications"
              aria-expanded={notifOpen}
              className="relative flex size-9 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#171717]"
            >
              <Bell className="size-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Learner notification panel"
                className="absolute top-full right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5">
                  <span className="text-xs font-bold text-[#171717]">
                    Notifications ({unreadNotificationsCount} unread)
                  </span>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-[#6D28D9] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <ul className="max-h-64 divide-y divide-[#E2E8F0] overflow-y-auto">
                  {notifications.slice(0, 4).map((notif) => (
                    <li key={notif.id}>
                      <Link
                        to={notif.actionPath}
                        onClick={() => {
                          markNotificationRead(notif.id);
                          setNotifOpen(false);
                        }}
                        className="block px-4 py-3 text-xs transition-colors hover:bg-[#F8FAFC]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#171717]">
                            {notif.title}
                          </span>
                          {!notif.read && (
                            <span className="size-2 shrink-0 rounded-full bg-[#6D28D9]" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[#64748B]">
                          {notif.message}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-center">
                  <Link
                    to="/learn/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-semibold text-[#6D28D9] hover:underline"
                  >
                    Open all notifications
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Learner Profile/Avatar Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Learner profile menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-[#F8FAFC]"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-[11px] font-bold text-white">
                {initials}
              </span>
              <span className="hidden leading-tight md:block">
                <span className="block max-w-[130px] truncate text-xs font-bold text-[#171717]">
                  {displayName}
                </span>
                <span className="block max-w-[130px] truncate text-[10px] text-[#64748B]">
                  {user?.email ?? "—"}
                </span>
              </span>
              <ChevronDown className="size-3.5 text-[#64748B]" />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Learner account actions"
                className="absolute top-full right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white py-1.5 shadow-xl"
              >
                <div className="border-b border-[#E2E8F0] px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-[#171717]">
                      {displayName}
                    </span>
                    <Badge variant="brand" className="text-[10px]">
                      Learner
                    </Badge>
                  </div>
                  <p className="truncate text-[11px] text-[#64748B]">
                    {user?.email ?? "—"}
                  </p>
                </div>

                <Link
                  to="/learn/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <User className="size-3.5 text-[#6D28D9]" />
                  <span>My Profile</span>
                </Link>
                <Link
                  to="/learn/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <Settings className="size-3.5 text-[#6D28D9]" />
                  <span>Account Settings</span>
                </Link>
              </div>
            )}
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleLogout()}
            disabled={isSigningOut}
          >
            <LogOut className="text-[#6D28D9]" />
            <span className="hidden sm:inline">
              {isSigningOut ? "Signing out..." : "Sign Out"}
            </span>
          </Button>
        </div>
      </div>
    </header>
  );
}
