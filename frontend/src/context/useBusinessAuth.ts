import { createContext, useContext } from "react";

import type {
  OrganizationMemberRecord,
  OrganizationProfile,
  OrgRole,
} from "@/lib/business-api";

export interface BusinessAuthUser {
  id: string;
  email: string;
  full_name: string;
}

export interface BusinessAuthContextValue {
  user: BusinessAuthUser | null;
  role: OrgRole | null;
  canManage: boolean;
  isOrgAdmin: boolean;
  organization: OrganizationProfile | null;
  membership: OrganizationMemberRecord | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionNotice: string | null;
  signIn: (email: string, password: string) => Promise<{
    role: OrgRole;
    canManage: boolean;
  }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearSessionNotice: () => void;
}

export const BusinessAuthContext = createContext<
  BusinessAuthContextValue | undefined
>(undefined);

export function useBusinessAuth(): BusinessAuthContextValue {
  const ctx = useContext(BusinessAuthContext);
  if (!ctx) {
    throw new Error(
      "useBusinessAuth must be used within a BusinessAuthProvider."
    );
  }
  return ctx;
}
