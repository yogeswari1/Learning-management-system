import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  CreditCard,
  Database,
  GraduationCap,
  History,
  Info,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Shield,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "@/context/useAuth";
import { SaToastContainer, saCn } from "@/super-admin/components/SaPrimitives";
import { saSelectors, useSaStore } from "@/super-admin/store/superAdminStore";
import "@/super-admin/styles/super-admin.css";

interface SaNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

const PRIMARY_NAV: readonly SaNavItem[] = [
  { label: "Dashboard", to: "/super-admin", icon: LayoutDashboard, end: true },
  { label: "Organizations", to: "/super-admin/organizations", icon: Building2 },
  { label: "Users", to: "/super-admin/users", icon: Users },
  { label: "Roles & Permissions", to: "/super-admin/roles", icon: ShieldCheck },
  { label: "Courses", to: "/super-admin/courses", icon: BookOpen },
  { label: "Academic", to: "/super-admin/academic", icon: GraduationCap },
  { label: "Subscriptions", to: "/super-admin/subscriptions", icon: CreditCard },
  { label: "Team Pricing", to: "/super-admin/team-pricing", icon: CreditCard},
  { label: "Team Payments", to: "/super-admin/team-payments", icon: CreditCard },

  { label: "Payment Settings", to: "/super-admin/payment-settings", icon: CreditCard },
  { label: "Analytics", to: "/super-admin/analytics", icon: BarChart3 },
];

const OPERATIONS_NAV: readonly SaNavItem[] = [
  { label: "Support", to: "/super-admin/support", icon: LifeBuoy },
  { label: "Announcements", to: "/super-admin/announcements", icon: Megaphone },
  { label: "Certificates", to: "/super-admin/certificates", icon: Award },
];

const GOVERNANCE_NAV: readonly SaNavItem[] = [
  { label: "Audit Logs", to: "/super-admin/audit-logs", icon: History },
  { label: "Security", to: "/super-admin/security", icon: Shield },
  { label: "Data Management", to: "/super-admin/data-management", icon: Database },
  { label: "Settings", to: "/super-admin/settings", icon: Settings },
];

const ALL_NAV: readonly SaNavItem[] = [
  ...PRIMARY_NAV,
  ...OPERATIONS_NAV,
  ...GOVERNANCE_NAV,
  { label: "Admin Profile", to: "/super-admin/profile", icon: UserCircle2 },
  { label: "About Platform", to: "/super-admin/about", icon: Info },
];

export function SuperAdminLayout() {
  const { user, logout } = useAuth();
  const store = useSaStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [moreOpen, setMoreOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const moreRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const metrics = saSelectors.getDashboardMetrics(store);
  const pendingOrgs = metrics.pendingOrganizations;
  const pendingCourseReviews = Math.max(0, metrics.pendingApprovals - metrics.pendingOrganizations);
  const expiringSubs = metrics.expiringSubscriptions + metrics.expiredSubscriptions;
  const openTickets = metrics.openTickets;
  const pendingSecurity = metrics.pendingSecurityReviews;
  const unreadNotifications = metrics.unreadNotifications;
  const alertsCount =
    pendingOrgs +
    pendingCourseReviews +
    expiringSubs +
    openTickets +
    pendingSecurity +
    unreadNotifications;

  const displayName = user?.full_name?.trim() || store.adminPreferences.displayName || "Super Admin";
  const initial = (displayName[0] || "S").toUpperCase();

  const isSecondaryActive = [...PRIMARY_NAV.slice(5), ...OPERATIONS_NAV, ...GOVERNANCE_NAV].some((item) =>
    location.pathname.startsWith(item.to)
  );

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (moreRef.current && !moreRef.current.contains(t)) setMoreOpen(false);
      if (alertsRef.current && !alertsRef.current.contains(t)) setAlertsOpen(false);
      if (profileRef.current && !profileRef.current.contains(t)) setProfileOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        setAlertsOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="sa-portal flex flex-col">
      {/* Independent Horizontal Header Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur sa-no-print">
        <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/super-admin" className="flex items-center gap-2.5 shrink-0">
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-700 text-xs font-extrabold text-white shadow-sm">
                HRX
              </span>
              <span className="leading-tight hidden sm:block">
                <span className="block text-xs font-extrabold tracking-tight text-slate-900">
                  HRX SOFTWARE
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                  Super Admin
                </span>
              </span>
            </Link>

            <span className="hidden h-6 w-px bg-slate-200 lg:block" />

            <nav
              aria-label="Super Admin Console Navigation"
              className="hidden items-center gap-0.5 lg:flex"
            >
              {PRIMARY_NAV.slice(0, 5).map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    saCn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                      "inline-flex",
                      isActive
                        ? "bg-indigo-50 font-semibold text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {/* More Dropdown */}
              <div className="relative" ref={moreRef}>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen((p) => !p);
                    setAlertsOpen(false);
                    setProfileOpen(false);
                  }}
                  aria-expanded={moreOpen}
                  className={saCn(
                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer",
                    moreOpen || isSecondaryActive
                      ? "bg-indigo-50 font-semibold text-indigo-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  More
                  <ChevronDown className="size-3.5" />
                </button>
                {moreOpen && (
                  <div className="absolute top-full left-0 mt-2 w-[360px] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
                    <div className="mb-2 border-b border-slate-100 pb-2">
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Core Modules
                      </p>
                      <div className="grid grid-cols-2 gap-1">
                        {PRIMARY_NAV.slice(5).map((item) => {
                          const Icon = item.icon;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setMoreOpen(false)}
                              className={({ isActive }) =>
                                saCn(
                                  "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs",
                                  isActive
                                    ? "bg-indigo-50 font-semibold text-indigo-700"
                                    : "text-slate-700 hover:bg-slate-50"
                                )
                              }
                            >
                              <Icon className="size-3.5 text-slate-400" />
                              {item.label}
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Operations
                        </p>
                        {OPERATIONS_NAV.map((item) => {
                          const Icon = item.icon;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setMoreOpen(false)}
                              className={({ isActive }) =>
                                saCn(
                                  "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs",
                                  isActive
                                    ? "bg-indigo-50 font-semibold text-indigo-700"
                                    : "text-slate-700 hover:bg-slate-50"
                                )
                              }
                            >
                              <Icon className="size-3.5 text-indigo-500" />
                              {item.label}
                            </NavLink>
                          );
                        })}
                      </div>
                      <div>
                        <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Governance
                        </p>
                        {GOVERNANCE_NAV.map((item) => {
                          const Icon = item.icon;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setMoreOpen(false)}
                              className={({ isActive }) =>
                                saCn(
                                  "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs",
                                  isActive
                                    ? "bg-indigo-50 font-semibold text-indigo-700"
                                    : "text-slate-700 hover:bg-slate-50"
                                )
                              }
                            >
                              <Icon className="size-3.5 text-violet-500" />
                              {item.label}
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/classic"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 md:inline-flex"
            >
              <ArrowLeft className="size-3" />
              Classic Admin
            </Link>

            {/* Alerts */}
            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                aria-label="Platform alerts"
                onClick={() => {
                  setAlertsOpen((p) => !p);
                  setMoreOpen(false);
                  setProfileOpen(false);
                }}
                className="relative flex size-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Bell className="size-4" />
                {alertsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white">
                    {alertsCount}
                  </span>
                )}
              </button>
              {alertsOpen && (
                <div className="absolute top-full right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-900">Administrative Alerts</p>
                    <span className="text-[10px] font-semibold text-slate-500">{alertsCount} total</span>
                  </div>
                  <div className="mt-2 space-y-1.5 text-xs">
                    <Link
                      to="/super-admin/courses"
                      onClick={() => setAlertsOpen(false)}
                      className="flex items-center justify-between rounded-lg bg-violet-50 px-3 py-2 text-violet-900 hover:bg-violet-100"
                    >
                      <span>Pending course reviews</span>
                      <span className="font-bold">{pendingCourseReviews}</span>
                    </Link>
                    <Link
                      to="/super-admin/organizations"
                      onClick={() => setAlertsOpen(false)}
                      className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-amber-900 hover:bg-amber-100"
                    >
                      <span>Pending organization approvals</span>
                      <span className="font-bold">{pendingOrgs}</span>
                    </Link>
                    <Link
                      to="/super-admin/subscriptions"
                      onClick={() => setAlertsOpen(false)}
                      className="flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-2 text-indigo-900 hover:bg-indigo-100"
                    >
                      <span>Expiring / expired plans</span>
                      <span className="font-bold">{expiringSubs}</span>
                    </Link>
                    <Link
                      to="/super-admin/support"
                      onClick={() => setAlertsOpen(false)}
                      className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-red-900 hover:bg-red-100"
                    >
                      <span>Open / unresolved tickets</span>
                      <span className="font-bold">{openTickets}</span>
                    </Link>
                    <Link
                      to="/super-admin/security"
                      onClick={() => setAlertsOpen(false)}
                      className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2 text-rose-900 hover:bg-rose-100"
                    >
                      <span>Security events pending review</span>
                      <span className="font-bold">{pendingSecurity}</span>
                    </Link>
                    <Link
                      to="/super-admin/announcements"
                      onClick={() => setAlertsOpen(false)}
                      className="flex items-center justify-between rounded-lg bg-sky-50 px-3 py-2 text-sky-900 hover:bg-sky-100"
                    >
                      <span>Unread notifications (sim)</span>
                      <span className="font-bold">{unreadNotifications}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                aria-label="Admin profile menu"
                onClick={() => {
                  setProfileOpen((p) => !p);
                  setMoreOpen(false);
                  setAlertsOpen(false);
                }}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-2.5 pl-1 hover:bg-slate-50 cursor-pointer"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden text-left leading-tight 2xl:block">
                  <span className="block max-w-[120px] truncate text-xs font-semibold text-slate-900">
                    {displayName}
                  </span>
                  <span className="block text-[10px] text-slate-500">Super Admin</span>
                </span>
                <ChevronDown className="size-3.5 text-slate-400" />
              </button>
              {profileOpen && (
                <div className="absolute top-full right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white py-1.5 shadow-2xl">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="truncate text-xs font-bold text-slate-900">{displayName}</p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email ?? "admin@hrxsoftware.example"}</p>
                  </div>
                  <Link
                    to="/super-admin/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <UserCircle2 className="size-3.5 text-indigo-600" />
                    Admin Profile
                  </Link>
                  <Link
                    to="/super-admin/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="size-3.5 text-indigo-600" />
                    System Settings
                  </Link>
                  <Link
                    to="/super-admin/about"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Info className="size-3.5 text-indigo-600" />
                    About Platform
                  </Link>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="size-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen((p) => !p)}
              className="flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        {/* Mobile responsive navigation drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg lg:hidden">
            <nav aria-label="Mobile Super Admin Console Navigation" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ALL_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      saCn(
                        "flex items-center gap-2 rounded-lg px-3 py-2 text-xs",
                        isActive
                          ? "bg-indigo-50 font-semibold text-indigo-700"
                          : "font-medium text-slate-700 hover:bg-slate-50"
                      )
                    }
                  >
                    <Icon className="size-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="mt-3 border-t border-slate-100 pt-3 flex items-center justify-between">
              <Link
                to="/classic"
                onClick={() => setMobileOpen(false)}
                className="text-xs font-semibold text-indigo-600"
              >
                ← Back to Classic Admin
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-xs font-semibold text-red-600 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1520px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11px] text-slate-500 sa-no-print">
        HRX SOFTWARE SOLUTION · Enterprise Super Admin Console · Isolated Portal (Student & Instructor Portals Unchanged)
      </footer>

      <SaToastContainer />
    </div>
  );
}
