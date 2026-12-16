import { useState } from "react";
import { ChevronRight, LogOut, Menu, ShieldCheck } from "lucide-react";
import { useLocation } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getNavItemByPath } from "@/config/navigation";
import { useAuth } from "@/context/useAuth";

interface TopNavBarProps {
  onOpenMobileMenu: () => void;
}

export function TopNavBar({ onOpenMobileMenu }: TopNavBarProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const currentNavItem = getNavItemByPath(location.pathname);
  const displayName = user?.full_name?.trim() || "Super Administrator";

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      await logout();
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Drawer Trigger + Breadcrumb Navigation */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:border-teal-soft hover:bg-background lg:hidden"
          >
            <Menu className="size-4" />
          </button>

          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm"
          >
            <span className="hidden font-medium text-muted-foreground sm:inline">
              HRX LMS
            </span>
            <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:inline" />
            <span className="hidden font-medium text-muted-foreground md:inline">
              Super Admin
            </span>
            <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground md:inline" />
            <span className="truncate font-semibold text-foreground">
              {currentNavItem.label}
            </span>
          </nav>
        </div>

        {/* Right: Super Admin Identity Chip + Sign Out */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <div className="hidden items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-1.5 md:flex">
            <ShieldCheck className="size-3.5 text-teal" />
            <div className="leading-tight">
              <p className="text-xs font-semibold text-foreground">
                {displayName}
              </p>
              <p className="font-mono text-[10px] text-muted-foreground">
                {user?.email ?? "—"}
              </p>
            </div>
            <Badge variant="teal" className="ml-1">
              Super Admin
            </Badge>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleLogout()}
            disabled={isSigningOut}
          >
            <LogOut className="text-teal" />
            <span>{isSigningOut ? "Signing out..." : "Sign Out"}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
