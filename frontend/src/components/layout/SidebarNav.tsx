import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { NavLink } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { SIDEBAR_NAV_GROUPS } from "@/config/navigation";
import { useAuth } from "@/context/useAuth";
import { cn } from "@/lib/utils";

interface SidebarNavProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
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
  return (email?.slice(0, 2) || "SA").toUpperCase();
}

/** Clean white collapsible sidebar navigation rail inspired by Vertex Learn. */
export function SidebarNav({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  onCloseMobile,
}: SidebarNavProps) {
  const { user } = useAuth();
  const displayName = user?.full_name?.trim() || "Super Administrator";
  const initials = getInitials(user?.full_name, user?.email);
  const isCompact = collapsed && !onCloseMobile;

  return (
    <div className="flex h-full flex-col border-r border-[#E2E8F0] bg-white text-[#171717]">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-[#E2E8F0]",
          isCompact ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <BrandLogo tone="light" compact={isCompact} />

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex size-8 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#171717] lg:hidden"
          >
            <X className="size-4" />
          </button>
        ) : (
          onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
              title={isCompact ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden size-7 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#171717] lg:inline-flex"
            >
              {isCompact ? (
                <ChevronRight className="size-4" />
              ) : (
                <ChevronLeft className="size-4" />
              )}
            </button>
          )
        )}
      </div>

      {/* Grouped Navigation Links */}
      <nav
        aria-label="Super Admin Navigation"
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      >
        {SIDEBAR_NAV_GROUPS.map((group) => (
          <div key={group.id}>
            {!isCompact && (
              <p className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.12em] text-[#64748B] uppercase">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end={item.path === "/"}
                    onClick={onNavigate}
                    title={isCompact ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        "group flex items-center rounded-md py-2 text-xs transition-colors",
                        isCompact
                          ? "justify-center px-2"
                          : "gap-2.5 px-3",
                        isActive
                          ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                          : "font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#171717]"
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            "size-4 shrink-0 transition-colors",
                            isActive
                              ? "text-[#6D28D9]"
                              : "text-[#64748B] group-hover:text-[#171717]"
                          )}
                        />
                        {!isCompact && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Compact Super Admin Profile Footer */}
      <div className="border-t border-[#E2E8F0] p-2.5">
        {isCompact ? (
          <div
            title={`${displayName} (${user?.email ?? "Super Admin"})`}
            className="mx-auto flex size-9 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white"
          >
            {initials}
          </div>
        ) : (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#171717]">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {user?.email ?? "—"}
                </p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#E2E8F0] pt-1.5">
              <span className="text-[10px] font-semibold text-[#64748B] uppercase">
                Portal Scope
              </span>
              <Badge variant="brand" className="h-4 px-1.5 text-[10px]">
                Super Admin
              </Badge>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}