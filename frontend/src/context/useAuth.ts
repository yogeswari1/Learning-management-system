import { createContext, useContext } from "react";

import type { SuperAdminUser } from "@/lib/api";

export interface AuthContextValue {
  user: SuperAdminUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionNotice: string | null;
  login: (email: string, password: string) => Promise<void>;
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
