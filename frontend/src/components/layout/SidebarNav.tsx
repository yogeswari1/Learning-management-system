import { X } from "lucide-react";
import { NavLink } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { SIDEBAR_NAV_ITEMS } from "@/config/navigation";
import { useAuth } from "@/context/useAuth";
import { cn } from "@/lib/utils";

interface SidebarNavProps {
  onNavigate?: () => void;
  onCloseMobile?: () => void;
}

function getInitials(fullName: string | undefined, email: string | undefined): string {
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

export function SidebarNav({ onNavigate, onCloseMobile }: SidebarNavProps) {
  const { user } = useAuth();
  const displayName = user?.full_name?.trim() || "Super Administrator";
  const initials = getInitials(user?.full_name, user?.email);

  return (
    <div className="flex h-full flex-col bg-navy text-navy-foreground">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <BrandLogo tone="dark" />
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex size-8 items-center justify-center rounded-md text-teal-soft transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2.5 px-2.5 text-[10px] font-semibold tracking-[0.14em] text-teal-soft/80 uppercase">
          Administration
        </p>
        <nav aria-label="Super Admin Navigation" className="space-y-1">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === "/"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                    isActive
                      ? "bg-teal/18 text-white ring-1 ring-teal/45"
                      : "text-navy-foreground/78 hover:bg-white/7 hover:text-white"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-r-full transition-opacity",
                        isActive ? "bg-teal opacity-100" : "opacity-0"
                      )}
                    />
                    <Icon
                      className={cn(
                        "size-4 shrink-0 transition-colors",
                        isActive
                          ? "text-teal"
                          : "text-teal-soft/80 group-hover:text-teal-soft"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Super Admin Profile Section */}
      <div className="border-t border-white/10 p-3">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-teal text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {displayName}
              </p>
              <p className="truncate font-mono text-[11px] text-teal-soft">
                {user?.email ?? "—"}
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2">
            <span className="text-[11px] text-navy-foreground/65">Role</span>
            <Badge className="h-4 border border-teal/40 bg-teal/20 px-1.5 text-[10px] text-white hover:bg-teal/20">
              Super Admin
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
