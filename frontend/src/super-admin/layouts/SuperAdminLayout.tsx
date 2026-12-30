import { useEffect, useRef, useState } from "react";
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Database,
  GraduationCap,
  History,
  IndianRupee,
  Info,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Shield,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/context/useAuth";
import { SaToastContainer, saCn } from "@/super-admin/components/SaPrimitives";
import { saSelectors, useSaStore } from "@/super-admin/store/superAdminStore";
import "@/super-admin/styles/super-admin.css";

interface SaNavLinkItem {
  label: string;
  description?: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
  matchQueryRole?: string;
}

interface SaNavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  directTo?: string;
  items: readonly SaNavLinkItem[];
}

/**
 * Organized 7-section Global Super Admin navigation aligned with
 * the HRX portal visual language (#171717 top utility bar, #6D28D9 Deep Violet
 * active indicators, #FFFFFF secondary section bar, subtle breadcrumb row).
 */
const SA_NAV_GROUPS: readonly SaNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    directTo: "/super-admin",
    items: [
      {
        label: "Executive Dashboard",
        description: "KPIs, action center, and operational controls",
        to: "/super-admin",
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    id: "platform",
    label: "Platform Management",
    icon: Building2,
    items: [
      {
        label: "Users",
        description: "Directory of learners, admins, and accounts",
        to: "/super-admin/users",
        icon: Users,
      },
      {
        label: "Instructors",
        description: "Instructor roster and account oversight",
        to: "/super-admin/users?role=instructor",
        icon: UserCheck,
        matchQueryRole: "instructor",
      },
      {
        label: "Organizations",
        description: "Tenants, approvals, teams, and memberships",
        to: "/super-admin/organizations",
        icon: Building2,
      },
      {
        label: "Courses",
        description: "Catalog governance and review approvals",
        to: "/super-admin/courses",
        icon: BookOpen,
      },
      {
        label: "Academic Management",
        description: "Departments, categories, batches, and years",
        to: "/super-admin/academic",
        icon: GraduationCap,
      },
    ],
  },
  {
    id: "financial",
    label: "Financial Management",
    icon: IndianRupee,
    items: [
      {
        label: "Subscriptions",
        description: "Plans, renewals, and billing history (INR)",
        to: "/super-admin/subscriptions",
        icon: CreditCard,
      },
      {
        label: "Team Pricing",
        description: "Annual per-seat rates and org quotations",
        to: "/super-admin/team-pricing",
        icon: IndianRupee,
      },
      {
        label: "Team Payments",
        description: "Verify manual organization payments",
        to: "/super-admin/team-payments",
        icon: Wallet,
      },
      {
        label: "Payment Settings",
        description: "UPI and bank transfer instructions",
        to: "/super-admin/payment-settings",
        icon: Settings,
      },
    ],
  },
  {
    id: "analytics",
    label: "Analytics & Reports",
    icon: BarChart3,
    directTo: "/super-admin/analytics",
    items: [
      {
        label: "Analytics",
        description: "Dual-market reports, trends, and CSV exports",
        to: "/super-admin/analytics",
        icon: BarChart3,
      },
    ],
  },
  {
    id: "governance",
    label: "Governance & Security",
    icon: ShieldCheck,
    items: [
      {
        label: "Roles & Permissions",
        description: "15-category RBAC permission matrix",
        to: "/super-admin/roles",
        icon: ShieldCheck,
      },
      {
        label: "Audit Logs",
        description: "Chronological platform activity trail",
        to: "/super-admin/audit-logs",
        icon: History,
      },
      {
        label: "Security",
        description: "Access monitoring and event review",
        to: "/super-admin/security",
        icon: Shield,
      },
      {
        label: "Data Management",
        description: "Backups, JSON exports, and restore safety",
        to: "/super-admin/data-management",
        icon: Database,
      },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    icon: LifeBuoy,
    items: [
      {
        label: "Support",
        description: "Tickets, escalations, and resolution notes",
        to: "/super-admin/support",
        icon: LifeBuoy,
      },
      {
        label: "Announcements",
        description: "Targeted broadcasts and delivery records",
        to: "/super-admin/announcements",
        icon: Megaphone,
      },
      {
        label: "Certificates",
        description: "Certificate registry and revocations",
        to: "/super-admin/certificates",
        icon: Award,
      },
    ],
  },
  {
    id: "system",
    label: "System Configuration",
    icon: Settings,
    items: [
      {
        label: "Settings",
        description: "Platform configuration and preferences",
        to: "/super-admin/settings",
        icon: Settings,
      },
      {
        label: "Admin Profile",
        description: "Administrator preferences and activity",
        to: "/super-admin/profile",
        icon: UserCircle2,
      },
      {
        label: "About Platform",
        description: "Architecture overview and prototype scope",
        to: "/super-admin/about",
        icon: Info,
      },
    ],
  },
];

function isItemActive(item: SaNavLinkItem, pathname: string, search: string): boolean {
  const basePath = item.to.split("?")[0];
  const roleParam = new URLSearchParams(search).get("role");

  if (item.end) return pathname === basePath;
  if (item.matchQueryRole) {
    return pathname === basePath && roleParam === item.matchQueryRole;
  }
  if (basePath === "/super-admin/users" && roleParam === "instructor") {
    return false;
  }
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

function resolveBreadcrumbs(
  pathname: string,
  search: string
): Array<{ label: string; to?: string }> {
  const crumbs: Array<{ label: string; to?: string }> = [
    { label: "HRX Global Super Admin", to: "/super-admin" },
  ];

  for (const group of SA_NAV_GROUPS) {
    const matched = group.items.find((item) => isItemActive(item, pathname, search));
    if (matched) {
      if (group.directTo && matched.to === "/super-admin") {
        crumbs.push({ label: "Executive Dashboard" });
      } else {
        crumbs.push({ label: group.label });
        crumbs.push({ label: matched.label });
      }
      return crumbs;
    }
  }
  crumbs.push({ label: "Platform Administration" });
  return crumbs;
}

export function SuperAdminLayout() {
  const { user, logout } = useAuth();
  const store = useSaStore();
  const location = useLocation();
  const navigate = useNavigate();

  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedMobileGroup, setExpandedMobileGroup] = useState<string | null>("platform");

  const navBarRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const adminAlerts = saSelectors.getAdminAlerts(store);
  const alertsCount = adminAlerts.reduce((sum, item) => sum + item.count, 0);
  const activeRole = saSelectors.getActiveRole(store);

  const displayName =
    user?.full_name?.trim() || store.adminPreferences.displayName || "Super Admin";
  const initial = (displayName[0] || "S").toUpperCase();
  const breadcrumbs = resolveBreadcrumbs(location.pathname, location.search);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (navBarRef.current && !navBarRef.current.contains(target)) setOpenGroupId(null);
      if (alertsRef.current && !alertsRef.current.contains(target)) setAlertsOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenGroupId(null);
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
    setMobileOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="sa-portal flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      <header className="sa-no-print sticky top-0 z-40 shadow-2xs">
        {/* Row 1: Dark Utility Header matching HRX Business & Instructor portal language */}
        <div className="border-b border-slate-800 bg-[#171717] text-white">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/super-admin"
                onClick={() => {
                  setOpenGroupId(null);
                  setMobileOpen(false);
                }}
                className="shrink-0"
              >
                <BrandLogo tone="dark" />
              </Link>
              <span className="hidden rounded-full bg-[#6D28D9] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase sm:inline-flex">
                Global Super Admin
              </span>
              <span className="hidden text-xs text-slate-400 md:inline">
                Platform Administration
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeRole && (
                <Link
                  to="/super-admin/roles"
                  className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-violet-200 transition-colors hover:border-[#6D28D9] hover:text-white xl:inline-flex"
                >
                  <ShieldCheck className="size-3.5 text-violet-300" />
                  <span>Role: {activeRole.name}</span>
                </Link>
              )}

              {/* Notification / Alerts Bell */}
              <div className="relative" ref={alertsRef}>
                <button
                  type="button"
                  aria-label="Platform alerts"
                  aria-expanded={alertsOpen}
                  onClick={() => {
                    setAlertsOpen((p) => !p);
                    setOpenGroupId(null);
                    setProfileOpen(false);
                  }}
                  className="relative flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800/60 text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Bell className="size-4" />
                  {alertsCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white ring-2 ring-[#171717]">
                      {alertsCount}
                    </span>
                  )}
                </button>
                {alertsOpen && (
                  <div className="absolute top-full right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#E2E8F0] bg-white p-3 text-[#171717] shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <p className="text-xs font-bold text-slate-900">Administrative Alerts</p>
                      <span className="text-[10px] font-semibold text-[#64748B]">
                        {alertsCount} total
                      </span>
                    </div>
                    <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto text-xs">
                      {adminAlerts.length === 0 ? (
                        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">
                          All clear — no open administrative alerts.
                        </p>
                      ) : (
                        adminAlerts.map((alert) => {
                          const toneClasses =
                            alert.tone === "danger"
                              ? "bg-red-50 text-red-900 hover:bg-red-100"
                              : alert.tone === "violet"
                                ? "bg-[#F5F3FF] text-[#4C1D95] hover:bg-[#EDE9FE]"
                                : alert.tone === "info"
                                  ? "bg-sky-50 text-sky-900 hover:bg-sky-100"
                                  : "bg-amber-50 text-amber-900 hover:bg-amber-100";
                          return (
                            <Link
                              key={alert.id}
                              to={alert.to}
                              onClick={() => setAlertsOpen(false)}
                              className={saCn(
                                "flex items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors",
                                toneClasses
                              )}
                            >
                              <span className="truncate font-medium">{alert.label}</span>
                              <span className="shrink-0 font-bold">{alert.count}</span>
                            </Link>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Menu */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  aria-label="Admin profile menu"
                  aria-expanded={profileOpen}
                  onClick={() => {
                    setProfileOpen((p) => !p);
                    setOpenGroupId(null);
                    setAlertsOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-700 bg-slate-800/70 py-1 pr-2.5 pl-1 transition-colors hover:bg-white/10"
                >
                  <span className="flex size-7 items-center justify-center rounded-full bg-[#6D28D9] text-xs font-bold text-white">
                    {initial}
                  </span>
                  <span className="hidden text-left leading-tight lg:block">
                    <span className="block max-w-[130px] truncate text-xs font-semibold text-white">
                      {displayName}
                    </span>
                    <span className="block text-[10px] text-slate-400">Super Admin</span>
                  </span>
                  <ChevronDown className="size-3.5 text-slate-400" />
                </button>
                {profileOpen && (
                  <div className="absolute top-full right-0 z-50 mt-2 w-60 rounded-2xl border border-[#E2E8F0] bg-white py-1.5 text-[#171717] shadow-2xl">
                    <div className="border-b border-slate-100 px-4 py-2.5">
                      <p className="truncate text-xs font-bold text-slate-900">{displayName}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {user?.email ?? store.adminPreferences.email}
                      </p>
                    </div>
                    <Link
                      to="/super-admin/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                    >
                      <UserCircle2 className="size-3.5 text-[#6D28D9]" />
                      Admin Profile
                    </Link>
                    <Link
                      to="/super-admin/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                    >
                      <Settings className="size-3.5 text-[#6D28D9]" />
                      Settings
                    </Link>
                    <Link
                      to="/super-admin/about"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                    >
                      <Info className="size-3.5 text-[#6D28D9]" />
                      About Platform
                    </Link>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="size-3.5" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>

              {/* Mobile Navigation Toggle */}
              <button
                type="button"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                onClick={() => {
                  setMobileOpen((p) => !p);
                  setAlertsOpen(false);
                  setProfileOpen(false);
                }}
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800/60 text-white hover:bg-white/10 lg:hidden"
              >
                {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Organized Administrative Section Bar (Desktop) */}
        <nav
          ref={navBarRef}
          aria-label="Super Admin Console Navigation"
          className="hidden border-b border-[#E2E8F0] bg-white lg:block"
        >
          <div className="mx-auto flex max-w-[1440px] items-center gap-0.5 px-4 sm:px-6 lg:px-8">
            {SA_NAV_GROUPS.map((group) => {
              const Icon = group.icon;
              const groupActive = group.items.some((item) =>
                isItemActive(item, location.pathname, location.search)
              );
              const isOpen = openGroupId === group.id;

              if (group.directTo) {
                return (
                  <NavLink
                    key={group.id}
                    to={group.directTo}
                    end={group.directTo === "/super-admin"}
                    onClick={() => setOpenGroupId(null)}
                    className={saCn(
                      "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-semibold whitespace-nowrap transition-colors",
                      groupActive
                        ? "border-[#6D28D9] bg-[#F5F3FF]/70 text-[#6D28D9]"
                        : "border-transparent text-[#475569] hover:border-slate-300 hover:bg-[#F8FAFC] hover:text-[#171717]"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span>{group.label}</span>
                  </NavLink>
                );
              }

              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onClick={() => {
                      setOpenGroupId((prev) => (prev === group.id ? null : group.id));
                      setAlertsOpen(false);
                      setProfileOpen(false);
                    }}
                    className={saCn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3 py-3 text-xs font-semibold whitespace-nowrap transition-colors",
                      groupActive || isOpen
                        ? "border-[#6D28D9] bg-[#F5F3FF]/70 text-[#6D28D9]"
                        : "border-transparent text-[#475569] hover:border-slate-300 hover:bg-[#F8FAFC] hover:text-[#171717]"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span>{group.label}</span>
                    <ChevronDown
                      className={saCn(
                        "size-3 transition-transform duration-150",
                        isOpen && "rotate-180"
                      )}
                    />
                  </button>

                  {isOpen && (
                    <div
                      role="menu"
                      aria-label={group.label}
                      className="absolute top-full left-0 z-50 mt-0.5 w-72 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-xl"
                    >
                      <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold tracking-wider text-[#64748B] uppercase">
                        {group.label}
                      </p>
                      <div className="space-y-0.5">
                        {group.items.map((item) => {
                          const ItemIcon = item.icon;
                          const active = isItemActive(item, location.pathname, location.search);
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              role="menuitem"
                              onClick={() => setOpenGroupId(null)}
                              className={saCn(
                                "flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors",
                                active
                                  ? "bg-[#F5F3FF] text-[#6D28D9]"
                                  : "text-[#171717] hover:bg-[#F8FAFC]"
                              )}
                            >
                              <ItemIcon
                                className={saCn(
                                  "mt-0.5 size-4 shrink-0",
                                  active ? "text-[#6D28D9]" : "text-[#64748B]"
                                )}
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold">{item.label}</span>
                                {item.description && (
                                  <span className="block text-[11px] leading-tight text-[#64748B]">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* Row 3: Compact Breadcrumb Bar matching HRX Portal Convention */}
        <div className="border-b border-[#E2E8F0]/80 bg-white/90">
          <nav
            aria-label="Breadcrumb"
            className="mx-auto flex h-9 max-w-[1440px] items-center gap-1.5 px-4 text-xs sm:px-6 lg:px-8"
          >
            {breadcrumbs.map((segment, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span
                  key={`${segment.label}-${index}`}
                  className="flex min-w-0 items-center gap-1.5"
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
                          ? "truncate font-semibold text-[#171717]"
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

        {/* Mobile Expandable Section Navigation Drawer */}
        {mobileOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-[#E2E8F0] bg-white px-4 py-3 shadow-xl lg:hidden">
            <nav aria-label="Mobile Super Admin Console Navigation" className="space-y-1.5">
              {SA_NAV_GROUPS.map((group) => {
                const Icon = group.icon;
                const expanded = expandedMobileGroup === group.id;
                const groupActive = group.items.some((item) =>
                  isItemActive(item, location.pathname, location.search)
                );

                if (group.directTo) {
                  return (
                    <Link
                      key={group.id}
                      to={group.directTo}
                      onClick={() => setMobileOpen(false)}
                      className={saCn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold",
                        groupActive
                          ? "bg-[#F5F3FF] text-[#6D28D9]"
                          : "text-[#171717] hover:bg-[#F8FAFC]"
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{group.label}</span>
                    </Link>
                  );
                }

                return (
                  <div
                    key={group.id}
                    className="overflow-hidden rounded-lg border border-[#E2E8F0]"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedMobileGroup((prev) => (prev === group.id ? null : group.id))
                      }
                      className={saCn(
                        "flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-left text-xs font-semibold",
                        groupActive
                          ? "bg-[#F5F3FF] text-[#6D28D9]"
                          : "bg-[#F8FAFC] text-[#171717]"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="size-4 shrink-0" />
                        <span>{group.label}</span>
                      </span>
                      <ChevronDown
                        className={saCn(
                          "size-3.5 transition-transform",
                          expanded && "rotate-180"
                        )}
                      />
                    </button>
                    {expanded && (
                      <div className="space-y-0.5 bg-white p-1.5">
                        {group.items.map((item) => {
                          const ItemIcon = item.icon;
                          const active = isItemActive(item, location.pathname, location.search);
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              onClick={() => setMobileOpen(false)}
                              className={saCn(
                                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs",
                                active
                                  ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                                  : "font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#171717]"
                              )}
                            >
                              <ItemIcon className="size-3.5 shrink-0" />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <span className="font-medium text-[#64748B]">
                {activeRole ? `Role: ${activeRole.name}` : "Platform Administration"}
              </span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="cursor-pointer font-semibold text-red-600 hover:underline"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area (Full Width matching HRX Business / Learner / Admin shells) */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="sa-no-print border-t border-[#E2E8F0] bg-white py-3 text-center text-[11px] text-[#64748B]">
        HRX Global Super Admin · Platform Administration Prototype (Simulated Data · INR)
      </footer>

      <SaToastContainer />
    </div>
  );
}
