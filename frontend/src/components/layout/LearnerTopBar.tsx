
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRightLeft,
  Bell,
  CalendarCheck2,
  ChevronDown,
  CreditCard,
  GraduationCap,
  Heart,
  LogOut,
  Menu,
  Search,
  Settings,
  ShoppingCart,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { DomainCategoryBar } from "@/components/navigation/DomainCategoryBar";
import { ExploreMegaMenu } from "@/components/shared/ExploreMegaMenu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  LEARNER_MORE_NAV_ITEMS,
  LEARNER_PRIMARY_NAV_ITEMS,
} from "@/config/learnerNavigation";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { DOMAIN_CATEGORIES } from "@/data/domainCategories";
import { cn } from "@/lib/utils";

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

export function LearnerTopBar() {
  const { user, logout, switchPortal } = useAuth();

  const {
    wishlistIds,
    cartIds,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useLearnerDemo();

  const location = useLocation();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSwitchingPortal, setIsSwitchingPortal] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarImageFailed, setAvatarImageFailed] = useState(false);

  const moreRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const displayName = user?.full_name?.trim() || "HRX Learner";
  const initials = getInitials(user?.full_name, user?.email);

  useEffect(() => {
    setAvatarImageFailed(false);
  }, [user?.profile_picture]);

  const isMoreActive = LEARNER_MORE_NAV_ITEMS.some((item) =>
    item.path === "/learn"
      ? location.pathname === "/learn"
      : location.pathname.startsWith(item.path)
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
      navigate("/learn/explore");
      return;
    }

    navigate(`/learn/explore?search=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    setIsSigningOut(true);
    setProfileOpen(false);
    setMobileMenuOpen(false);

    try {
      const logoutTask = logout();

      navigate("/login", {
        replace: true,
        state: { signingOut: true },
      });

      await logoutTask;
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleTeachNavigation = async () => {
    setMoreOpen(false);
    setProfileOpen(false);
    setMobileMenuOpen(false);

    if (!user?.is_instructor) {
      navigate("/learn/teach");
      return;
    }

    setIsSwitchingPortal(true);

    try {
      await switchPortal("instructor");
      navigate("/instructor");
    } catch {
      navigate("/learn/teach");
    } finally {
      setIsSwitchingPortal(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
      {/* Primary Navigation */}
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-4 lg:px-8">
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
          <Link
            to="/learn"
            onClick={() => setMobileMenuOpen(false)}
            className="shrink-0"
          >
            <BrandLogo tone="light" subtitle="Learner Portal" />
          </Link>

          <div className="hidden sm:block">
            <ExploreMegaMenu
              exploreBasePath="/learn/explore"
              courseDetailsBasePath="/learn/courses"
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>

        {/* Desktop Search */}
        <form
          onSubmit={handleGlobalSearch}
          className="relative hidden max-w-xl flex-1 md:block"
        >
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#64748B]" />

          <Input
            type="search"
            aria-label="Global learner course search"
            placeholder="Search for courses, topics, or skills..."
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="h-10 w-full rounded-full border-[#CBD5E1] bg-[#F8FAFC] pr-4 pl-10 text-sm focus-visible:bg-white"
          />
        </form>

        {/* Right Navigation */}
        <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
          <nav
            aria-label="Learner Navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {/* Existing Learner Links */}
            {LEARNER_PRIMARY_NAV_ITEMS.filter(
              (item) => item.id !== "learner-wishlist"
            ).map((item) => (
              <NavLink
                key={item.id}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                    isActive
                      ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                      : "text-[#171717] hover:bg-[#F5F3FF]/70 hover:text-[#6D28D9]"
                  )
                }
              >
                <span>{item.label}</span>
              </NavLink>
            ))}

            {/* Pricing Link */}
            <NavLink
              to="/pricing"
              className={({ isActive }) =>
                cn(
                  "inline-flex items-center rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                    : "text-[#171717] hover:bg-[#F5F3FF]/70 hover:text-[#6D28D9]"
                )
              }
            >
              Pricing
            </NavLink>

            {/* Teach on HRX */}
            <button
              type="button"
              onClick={() => void handleTeachNavigation()}
              disabled={isSwitchingPortal}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                location.pathname.startsWith("/learn/teach")
                  ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                  : "text-[#171717] hover:bg-[#F5F3FF]/70 hover:text-[#6D28D9]"
              )}
            >
              <span>
                {isSwitchingPortal ? "Switching..." : "Teach on HRX"}
              </span>
            </button>

            {/* More Menu */}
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
                aria-label="More learner options"
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  isMoreActive || moreOpen
                    ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                    : "text-[#171717] hover:bg-[#F5F3FF]/70 hover:text-[#6D28D9]"
                )}
              >
                <span>More</span>
                <ChevronDown className="size-3.5" />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  aria-label="More learner navigation"
                  className="absolute top-full right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white py-1.5 shadow-xl"
                >
                  {LEARNER_MORE_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;

                    return (
                      <NavLink
                        key={item.id}
                        to={item.path}
                        end={item.path === "/learn"}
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

            {/* Wishlist */}
            <Link
              to="/learn/wishlist"
              title="Wishlist"
              aria-label={
                wishlistIds.length > 0
                  ? `Wishlist (${wishlistIds.length})`
                  : "Wishlist"
              }
              className={cn(
                "relative flex size-9 items-center justify-center rounded-full transition-colors",
                location.pathname.startsWith("/learn/wishlist")
                  ? "bg-[#F5F3FF] text-[#6D28D9]"
                  : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#6D28D9]"
              )}
            >
              <Heart className="size-4" aria-hidden="true" />

              {wishlistIds.length > 0 && (
                <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {/* Shopping Cart */}
            <Link
              to="/learn/cart"
              title="Shopping Cart"
              aria-label={
                cartIds.length > 0
                  ? `Shopping Cart (${cartIds.length})`
                  : "Shopping Cart"
              }
              className={cn(
                "relative flex size-9 items-center justify-center rounded-full transition-colors",
                location.pathname.startsWith("/learn/cart")
                  ? "bg-[#F5F3FF] text-[#6D28D9]"
                  : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#6D28D9]"
              )}
            >
              <ShoppingCart className="size-4" aria-hidden="true" />

              {cartIds.length > 0 && (
                <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
                  {cartIds.length}
                </span>
              )}
            </Link>
          </nav>

          {/* Mobile Wishlist and Cart */}
          <div className="flex items-center gap-1 lg:hidden">
            <Link
              to="/learn/wishlist"
              title="Wishlist"
              aria-label={
                wishlistIds.length > 0
                  ? `Wishlist (${wishlistIds.length})`
                  : "Wishlist"
              }
              className="relative flex size-9 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#6D28D9]"
            >
              <Heart className="size-4" aria-hidden="true" />

              {wishlistIds.length > 0 && (
                <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to="/learn/cart"
              title="Shopping Cart"
              aria-label={
                cartIds.length > 0
                  ? `Shopping Cart (${cartIds.length})`
                  : "Shopping Cart"
              }
              className="relative flex size-9 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#6D28D9]"
            >
              <ShoppingCart className="size-4" aria-hidden="true" />

              {cartIds.length > 0 && (
                <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
                  {cartIds.length}
                </span>
              )}
            </Link>
          </div>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setMoreOpen(false);
                setProfileOpen(false);
              }}
              aria-label="Learner notifications"
              aria-expanded={notifOpen}
              className="relative flex size-9 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#171717]"
            >
              <Bell className="size-4" />

              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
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

          {/* Learner Profile */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setMoreOpen(false);
                setNotifOpen(false);
              }}
              aria-label="Learner profile menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1 pr-2.5 pl-1 transition-colors hover:bg-[#F8FAFC]"
            >
              {user?.profile_picture && !avatarImageFailed ? (
                <img
                  src={user.profile_picture}
                  alt="Profile"
                  onError={() => setAvatarImageFailed(true)}
                  className="size-7 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-[11px] font-bold text-white">
                  {initials}
                </span>
              )}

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
                  to="/learn/progress"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <TrendingUp className="size-3.5 text-[#6D28D9]" />
                  <span>Progress</span>
                </Link>

                <Link
                  to="/learn/activity"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <CalendarCheck2 className="size-3.5 text-[#6D28D9]" />
                  <span>Attendance</span>
                </Link>

                <Link
                  to="/learn/orders"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <CreditCard className="size-3.5 text-[#6D28D9]" />
                  <span>Purchase History</span>
                </Link>

                <div className="my-1 border-t border-[#E2E8F0]" />

                <Link
                  to="/learn/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <User className="size-3.5 text-[#6D28D9]" />
                  <span>Profile</span>
                </Link>

                <Link
                  to="/learn/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F8FAFC]"
                >
                  <Settings className="size-3.5 text-[#6D28D9]" />
                  <span>Settings</span>
                </Link>

                <div className="my-1 border-t border-[#E2E8F0]" />

                {user?.is_instructor ? (
                  <button
                    type="button"
                    onClick={() => void handleTeachNavigation()}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-[#6D28D9] transition-colors hover:bg-[#F5F3FF]"
                  >
                    <ArrowRightLeft className="size-3.5 shrink-0" />
                    <span>Switch to Instructor</span>
                  </button>
                ) : (
                  <Link
                    to="/learn/teach"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#6D28D9] transition-colors hover:bg-[#F5F3FF]"
                  >
                    <GraduationCap className="size-3.5 shrink-0" />
                    <span>Teach on HRX</span>
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Sign Out */}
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

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={
              mobileMenuOpen
                ? "Close learner navigation menu"
                : "Open learner navigation menu"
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

      {/* Category Navigation */}
      <DomainCategoryBar
        exploreBasePath="/learn/explore"
        onNavigate={() => setMobileMenuOpen(false)}
      />

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Learner Top Navigation Menu"
          className="border-t border-[#E2E8F0] bg-white px-4 py-4 shadow-lg lg:hidden"
        >
          <form
            onSubmit={handleGlobalSearch}
            className="relative mb-3 md:hidden"
          >
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#64748B]" />

            <Input
              type="search"
              aria-label="Mobile learner course search"
              placeholder="Search for courses, topics, or skills..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              className="h-9 rounded-full bg-[#F8FAFC] pl-9 text-xs"
            />
          </form>

          <nav
            aria-label="Mobile Learner Navigation"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
          >
            {/* Pricing */}
            <NavLink
              to="/pricing"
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
              <CreditCard className="size-3.5 shrink-0 text-[#64748B]" />
              <span>Pricing</span>
            </NavLink>

            {/* Existing Navigation */}
            {[...LEARNER_PRIMARY_NAV_ITEMS, ...LEARNER_MORE_NAV_ITEMS].map(
              (item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end={item.path === "/learn"}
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

            {/* Teach on HRX */}
            <button
              type="button"
              onClick={() => void handleTeachNavigation()}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#6D28D9] transition-colors hover:bg-[#F5F3FF]"
            >
              <GraduationCap className="size-3.5 shrink-0" />
              <span className="truncate">
                {user?.is_instructor ? "Switch to Instructor" : "Teach on HRX"}
              </span>
            </button>

            {/* Cart */}
            <NavLink
              to="/learn/cart"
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
              <ShoppingCart className="size-3.5 shrink-0 text-[#64748B]" />
              <span className="truncate">Cart ({cartIds.length})</span>
            </NavLink>
          </nav>

          {/* Mobile Domain Pills */}
          <div className="mt-3 border-t border-[#E2E8F0] pt-3">
            <p className="mb-2 text-[11px] font-semibold text-[#64748B]">
              Browse Domains
            </p>

            <div className="flex flex-wrap gap-1.5">
              {DOMAIN_CATEGORIES.map((domain) => (
                <Link
                  key={domain.slug}
                  to={`/learn/explore?domain=${encodeURIComponent(domain.slug)}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#171717] hover:border-[#6D28D9] hover:text-[#6D28D9]"
                >
                  {domain.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Mobile Sign Out */}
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
