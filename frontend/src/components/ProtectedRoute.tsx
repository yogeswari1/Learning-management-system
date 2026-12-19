import { Loader2 } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "@/context/useAuth";
import type { PortalRole } from "@/lib/auth-storage";

export function SessionLoadingScreen({
  label = "Verifying portal session...",
}: {
  label?: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
      <div className="flex items-center gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-3.5 text-sm text-[#64748B] shadow-2xs">
        <Loader2 className="size-4 animate-spin text-[#6D28D9]" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function ProtectedRoute({
  allowedRole = "super_admin",
}: {
  allowedRole?: PortalRole;
}) {
  const { isAuthenticated, isInitializing, portalRole, user } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <SessionLoadingScreen
        label={
          allowedRole === "learner"
            ? "Verifying Learner session..."
            : allowedRole === "instructor"
              ? "Verifying Instructor session..."
              : "Verifying Super Admin session..."
        }
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRole === "instructor" && !user?.is_instructor) {
    return (
      <Navigate
        to={portalRole === "super_admin" ? "/" : "/learn/teach"}
        replace
      />
    );
  }

  if (portalRole !== allowedRole) {
    return (
      <Navigate
        to={
          portalRole === "learner"
            ? "/learn"
            : portalRole === "instructor"
              ? "/instructor"
              : "/"
        }
        replace
      />
    );
  }

  return <Outlet />;
}