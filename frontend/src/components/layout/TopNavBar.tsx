import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bell,
  ChevronDown,
  History,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ADMIN_MORE_NAV_ITEMS,
  ADMIN_PRIMARY_NAV_ITEMS,
} from "@/config/navigation";
import { useAuth } from "@/context/useAuth";
import { cn } from "@/lib/utils";

/** Sticky horizontal top navbar for the HRX LMS Super Admin Portal (replaces left sidebar completely). */
export function TopNavBar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const moreRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const displayName = user?.full_name?.trim() || "Super Administrator";
  const initial = (displayName[0] || user?.email?.[0] || "S").toUpperCase();

  const isMoreActive = ADMIN_MORE_NAV_ITEMS.some((item) =>
    location.pathname.startsWith(item.path)
  );

  useEffect(() => {
    if (!moreOpen && !notifOpen && !profileOpen && !mobileMenuOpen) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen, notifOpen, profileOpen, mobileMenuOpen]);

  const handleGlobalSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = globalSearch.trim();
    setMobileMenuOpen(false);
    if (!trimmed) {
      navigate("/courses");
      return;
    }
    navigate(`/courses?search=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    setIsSigningOut(true);
    setProfileOpen(false);
    setMobileMenuOpen(false);
    try {
      const logoutTask = logout();
      navigate("/login", { replace: true, state: { signingOut: true } });
      await logoutTask;
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Horizontal Primary Links + More Dropdown */}
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="shrink-0"
          >
            <BrandLogo tone="light" subtitle="Super Admin" />
          </Link>

          <nav
            aria-label="Super Admin Navigation"
            className="hidden items-center gap-0.5 lg:flex"
          >
            {ADMIN_PRIMARY_NAV_ITEMS.map((item, idx) => {
              const hideOnTablet = idx >= 4;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === "/"}
                  className={({ isActive }) =>
                    cn(
                      "rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                      hideOnTablet ? "hidden xl:inline-flex" : "inline-flex",
                      isActive
                        ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                        : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#171717]"
                    )
                  }
                >
                  {item.label}
                </NavLink>
              );
            })}

            {/* More Dropdown */}
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen((prev) => !prev);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                aria-label="More admin tools"
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                  isMoreActive || moreOpen
                    ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                    : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#171717]"
                )}
              >
                <span>More</span>
                <ChevronDown className="size-3.5" />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  aria-label="Additional admin links"
                  className="absolute top-full left-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white py-1.5 shadow-xl"
                >
                  {/* Show overflow primary items on tablet md/lg screens */}
                  <div className="xl:hidden">
                    {ADMIN_PRIMARY_NAV_ITEMS.slice(4).map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.id}
                          to={item.path}
                          onClick={() => setMoreOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              "flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors",
                              isActive
                                ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                                : "font-medium text-[#171717] hover:bg-[#F8FAFC]"
                            )
                          }
                        >
                          <Icon className="size-3.5 text-[#64748B]" />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                    <div className="my-1 border-t border-[#E2E8F0]" />
                  </div>

                  {ADMIN_MORE_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.id}
                        to={item.path}
                        onClick={() => setMoreOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors",
                            isActive
                              ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                              : "font-medium text-[#171717] hover:bg-[#F8FAFC]"
                          )
                        }
                      >
                        <Icon className="size-3.5 text-[#64748B]" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Right: Search, Notifications, Profile Menu, Sign Out, Mobile Toggle */}
        <div className="flex shrink-0 items-center gap-2">
          <form
            onSubmit={handleGlobalSearch}
            className="relative hidden w-40 md:block 2xl:w-56"
          >
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              aria-label="Global course search"
              placeholder="Search courses..."
              className="h-9 w-full rounded-full border border-[#E2E8F0] bg-[#F8FAFC] pr-3 pl-8 text-xs text-[#171717] placeholder:text-[#64748B] focus:border-[#6D28D9] focus:bg-white focus:outline-none"
            />
          </form>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setMoreOpen(false);
                setProfileOpen(false);
              }}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="flex size-9 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#171717]"
            >
              <Bell className="size-4" />
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Notification panel"
                className="absolute top-full right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl sm:w-80"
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
                    Submission and enrollment notifications appear here when
                    live webhook endpoints are enabled.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setMoreOpen(false);
                setNotifOpen(false);
              }}
              aria-label="Super Admin profile menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1 pr-2.5 pl-1 transition-colors hover:bg-[#F8FAFC]"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white">
                {initial}
              </span>
              <span className="hidden leading-tight text-left 2xl:block">
                <span className="block max-w-[110px] truncate text-xs font-semibold text-[#171717]">
                  {displayName}
                </span>
                {user?.email && (
                  <span className="block max-w-[125px] truncate text-[10px] text-[#64748B]">
                    {user.email}
                  </span>
                )}
              </span>
              <ChevronDown className="size-3.5 text-[#64748B]" />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Super Admin account actions"
                className="absolute top-full right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white py-1.5 shadow-xl"
              >
                <div className="border-b border-[#E2E8F0] px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-[#171717]">
                      {displayName}
                    </span>
                    <ShieldCheck className="size-3.5 shrink-0 text-[#6D28D9]" />
                  </div>
                  <p className="truncate text-[11px] text-[#64748B]">
                    {user?.email ?? "—"}
                  </p>
                </div>
                <Link
                  to="/audit-logs"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <History className="size-3.5 text-[#6D28D9]" />
                  <span>Audit Logs</span>
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <Settings className="size-3.5 text-[#6D28D9]" />
                  <span>Settings</span>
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
            className="hidden sm:inline-flex"
          >
            <LogOut className="size-3.5 text-[#6D28D9]" />
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>

          {/* Mobile & Tablet Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            className="flex size-9 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#171717] transition-colors hover:bg-[#F8FAFC] lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="size-4" />
            ) : (
              <Menu className="size-4" />
            )}
          </button>
        </div>
      </div>

      {/* Clean Top-Anchored Mobile & Tablet Dropdown Menu (No Vertical Sidebar) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Super Admin Top Navigation Menu"
          className="border-t border-[#E2E8F0] bg-white px-4 py-4 shadow-lg lg:hidden"
        >
          <form onSubmit={handleGlobalSearch} className="relative mb-3 md:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              aria-label="Mobile course search"
              placeholder="Search courses..."
              className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-3 pl-9 text-xs text-[#171717] placeholder:text-[#64748B] focus:border-[#6D28D9] focus:bg-white focus:outline-none"
            />
          </form>

          <nav
            aria-label="Mobile Super Admin Navigation"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
          >
            {[...ADMIN_PRIMARY_NAV_ITEMS, ...ADMIN_MORE_NAV_ITEMS].map(
              (item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end={item.path === "/"}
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
              }
            )}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-3 sm:hidden">
            <span className="truncate text-xs text-[#64748B]">
              {user?.email ?? displayName}
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleLogout()}
              disabled={isSigningOut}
            >
              <LogOut className="size-3.5 text-[#6D28D9]" />
              <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
