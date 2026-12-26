import { useEffect, useRef, useState } from "react";
import {
  Award,
  Bell,
  Calendar,
  ChevronDown,
  FileText,
  LogOut,
  MessageSquare,
  Star,
  Target,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { DomainCategoryBar } from "@/components/navigation/DomainCategoryBar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/useAuth";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { authenticatedFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

const TOP_LINKS = [
  { label: "Home", path: "/learn" },
  { label: "Explore Courses", path: "/learn/explore" },
  { label: "My Learning", path: "/learn/my-learning" },
  { label: "Assigned Courses", path: "/learn/assigned-courses" },
  { label: "Mandatory Training", path: "/learn/mandatory-training" },
  { label: "Learning Paths", path: "/learn/learning-paths" },
] as const;

const DEVELOPMENT_ITEMS = [
  { label: "Skills Assessment", path: "/learn/skills-assessment", icon: TrendingUp },
  { label: "Learning Goals", path: "/learn/learning-goals", icon: Target },
  { label: "Learning Calendar", path: "/learn/learning-calendar", icon: Calendar },
  { label: "Learning Community", path: "/learn/learning-community", icon: Users },
] as const;

const MY_ACTIVITY_ITEMS = [
  { label: "My Progress", path: "/learn/progress", icon: TrendingUp },
  { label: "Assessments", path: "/learn/assessments", icon: FileText },
  { label: "Certificates", path: "/learn/certificates", icon: Award },
  { label: "Learning Transcript", path: "/learn/learning-transcript", icon: FileText },
  { label: "Course Feedback", path: "/learn/course-feedback", icon: Star },
] as const;

function getInitials(fullName?: string, email?: string): string {
  const name = fullName?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }
  return (email?.slice(0, 2) || "EM").toUpperCase();
}

/** Top horizontal navigation bar exclusively for Enterprise Employees (no left sidebar, no Cart/Wishlist). */
interface EmployeeReminderNotification {
  id: string;
  course_id: string;
  title: string;
  due_date: string;
  is_mandatory: boolean;
  overdue: boolean;
  days_left: number;
}

const READ_NOTIF_KEY = "hrx_employee_read_reminders";

export function EmployeeNavbar() {
  const { user, logout } = useAuth();
  const { organization } = useEmployeeDashboard();
  const [reminders, setReminders] = useState<EmployeeReminderNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifError, setNotifError] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(READ_NOTIF_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setNotifLoading(true);
    setNotifError(false);
    authenticatedFetch("/api/v1/organizations/employee/hub/")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed"))))
      .then((data) => {
        if (active) setReminders(data?.reminders ?? []);
      })
      .catch(() => {
        if (active) setNotifError(true);
      })
      .finally(() => {
        if (active) setNotifLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const unreadNotificationsCount = reminders.filter((r) => !readIds.includes(r.id)).length;

  const markNotificationRead = (id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem(READ_NOTIF_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const markAllNotificationsRead = () => {
    const all = reminders.map((r) => r.id);
    setReadIds(all);
    try {
      localStorage.setItem(READ_NOTIF_KEY, JSON.stringify(all));
    } catch {}
  };

  const [devOpen, setDevOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const devRef = useRef<HTMLDivElement>(null);
  const activityRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const displayName = user?.full_name?.trim() || "HRX Employee";
  const initials = getInitials(user?.full_name, user?.email);

  useEffect(() => {
    setDevOpen(false);
    setActivityOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (devRef.current && !devRef.current.contains(target)) setDevOpen(false);
      if (activityRef.current && !activityRef.current.contains(target)) setActivityOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDevOpen(false);
        setActivityOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      navigate("/login");
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex shrink-0 items-center gap-2.5">
          <Link to="/learn" className="shrink-0">
            <BrandLogo />
          </Link>
          {organization?.name && (
            <Badge variant="brand" className="hidden xl:inline-flex">
              {organization.name}
            </Badge>
          )}
        </div>

        {/* Horizontal scrollable top navigation (never a left sidebar) */}
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <nav
            aria-label="Employee top navigation"
            className="flex min-w-0 items-center gap-1 overflow-x-auto py-1 [scrollbar-width:none]"
          >
            {TOP_LINKS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/learn"}
                className={({ isActive }) =>
                  cn(
                    "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm",
                    isActive
                      ? "bg-[#F5F3FF] text-[#6D28D9] dark:bg-violet-950/60 dark:text-violet-300"
                      : "text-[#334155] hover:bg-[#F8FAFC] hover:text-[#6D28D9] dark:text-slate-300 dark:hover:bg-slate-900"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Development Dropdown (outside overflow-x-auto so menu is never clipped) */}
          <div ref={devRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={devOpen}
              aria-haspopup="menu"
              onClick={() => {
                setDevOpen((v) => !v);
                setActivityOpen(false);
              }}
              className={cn(
                "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm",
                devOpen || DEVELOPMENT_ITEMS.some((i) => location.pathname === i.path)
                  ? "bg-[#F5F3FF] text-[#6D28D9] dark:bg-violet-950/60 dark:text-violet-300"
                  : "text-[#334155] hover:bg-[#F8FAFC] hover:text-[#6D28D9] dark:text-slate-300 dark:hover:bg-slate-900"
              )}
            >
              Development
              <ChevronDown className="size-3.5" />
            </button>
            {devOpen && (
              <div
                role="menu"
                className="absolute left-0 z-50 mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                {DEVELOPMENT_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      role="menuitem"
                      to={item.path}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                        active
                          ? "bg-[#F5F3FF] text-[#6D28D9] dark:bg-violet-950/60 dark:text-violet-300"
                          : "text-[#171717] hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-slate-200 dark:hover:bg-slate-800"
                      )}
                    >
                      <Icon className="size-4 text-[#6D28D9]" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Activity Dropdown */}
          <div ref={activityRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={activityOpen}
              aria-haspopup="menu"
              onClick={() => {
                setActivityOpen((v) => !v);
                setDevOpen(false);
              }}
              className={cn(
                "flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm",
                activityOpen || MY_ACTIVITY_ITEMS.some((i) => location.pathname === i.path)
                  ? "bg-[#F5F3FF] text-[#6D28D9] dark:bg-violet-950/60 dark:text-violet-300"
                  : "text-[#334155] hover:bg-[#F8FAFC] hover:text-[#6D28D9] dark:text-slate-300 dark:hover:bg-slate-900"
              )}
            >
              My Activity
              <ChevronDown className="size-3.5" />
            </button>
            {activityOpen && (
              <div
                role="menu"
                className="absolute left-0 z-50 mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                {MY_ACTIVITY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      role="menuitem"
                      to={item.path}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                        active
                          ? "bg-[#F5F3FF] text-[#6D28D9] dark:bg-violet-950/60 dark:text-violet-300"
                          : "text-[#171717] hover:bg-[#F5F3FF] hover:text-[#6D28D9] dark:text-slate-200 dark:hover:bg-slate-800"
                      )}
                    >
                      <Icon className="size-4 text-[#6D28D9]" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div ref={notifRef} className="relative">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative flex size-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#334155] hover:border-[#DDD6FE] hover:text-[#6D28D9] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <Bell className="size-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-[#6D28D9] text-[10px] font-bold text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#171717] dark:text-white">
                    Training Notifications
                  </p>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] font-semibold text-[#6D28D9] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-60 space-y-1.5 overflow-y-auto">
                  {notifLoading ? (
                    <p className="py-3 text-center text-xs text-[#64748B]">Loading reminders...</p>
                  ) : notifError ? (
                    <p className="py-3 text-center text-xs text-red-600">Unable to load reminders.</p>
                  ) : reminders.length === 0 ? (
                    <p className="py-3 text-center text-xs text-[#64748B]">No pending training reminders.</p>
                  ) : (
                    reminders.slice(0, 6).map((r) => {
                      const isRead = readIds.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(r.id);
                            navigate(`/learn/courses/${encodeURIComponent(r.course_id)}/play`);
                          }}
                          className={cn(
                            "w-full rounded-xl p-2 text-left text-xs transition-colors",
                            isRead
                              ? "bg-white hover:bg-[#F8FAFC] dark:bg-slate-900 dark:hover:bg-slate-800"
                              : "bg-[#F5F3FF] dark:bg-violet-950/40"
                          )}
                        >
                          <p className="font-semibold text-[#171717] dark:text-white">
                            {r.is_mandatory ? "Mandatory Training: " : "Assigned: "}
                            {r.title}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {r.overdue
                              ? `Overdue by ${Math.abs(r.days_left)}d`
                              : r.days_left === 0
                                ? "Due today"
                                : `Due in ${r.days_left}d (${r.due_date})`}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
                <Link
                  to="/learn/notifications"
                  className="mt-2 block text-center text-xs font-semibold text-[#6D28D9] hover:underline"
                >
                  View all notifications
                </Link>
              </div>
            )}
          </div>

          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#171717] hover:border-[#DDD6FE] dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[#6D28D9] text-[11px] font-bold text-white">
                {initials}
              </span>
              <span className="hidden max-w-28 truncate sm:inline">{displayName}</span>
            </button>
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-[#F1F5F9] px-3 py-2 dark:border-slate-800">
                  <p className="truncate text-xs font-bold text-[#171717] dark:text-white">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] text-[#64748B] dark:text-slate-400">
                    {user?.email}
                  </p>
                </div>
                <Link
                  to="/learn/profile"
                  className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <User className="size-3.5" />
                  My Profile
                </Link>
                <Link
                  to="/learn/learning-community"
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <MessageSquare className="size-3.5" />
                  Learning Community
                </Link>
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <LogOut className="size-3.5" />
                  {isSigningOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category Navigation */}
      <DomainCategoryBar exploreBasePath="/learn/explore" />
    </header>
  );
}
