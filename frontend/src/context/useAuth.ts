import { createContext, useContext } from "react";

import type { SuperAdminUser } from "@/lib/api";
import type { PortalRole } from "@/lib/auth-storage";

export interface AuthContextValue {
  user: SuperAdminUser | null;
  portalRole: PortalRole | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionNotice: string | null;
  login: (email: string, password: string) => Promise<void>;
  loginLearner: (email: string, password: string) => Promise<void>;
  switchPortal: (targetPortal: "learner" | "instructor") => Promise<SuperAdminUser>;
  refreshUserProfile: () => Promise<SuperAdminUser | null>;
  logout: () => Promise<void>;
  clearSessionNotice: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
