import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  BusinessAuthContext,
  type BusinessAuthContextValue,
  type BusinessAuthUser,
} from "@/context/useBusinessAuth";
import {
  fetchBusinessSession,
  loginBusiness,
  logoutBusiness,
  setBusinessSessionExpiredHandler,
  type OrganizationMemberRecord,
  type OrganizationProfile,
  type OrgRole,
} from "@/lib/business-api";
import {
  clearBusinessTokens,
  getBusinessAccessToken,
  getBusinessRefreshToken,
} from "@/lib/business-auth-storage";

export function BusinessAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<BusinessAuthUser | null>(null);
  const [role, setRole] = useState<OrgRole | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [isOrgAdmin, setIsOrgAdmin] = useState(false);
  const [organization, setOrganization] = useState<OrganizationProfile | null>(
    null
  );
  const [membership, setMembership] =
    useState<OrganizationMemberRecord | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(getBusinessAccessToken() || getBusinessRefreshToken())
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearState = useCallback(() => {
    clearBusinessTokens();
    setUser(null);
    setRole(null);
    setCanManage(false);
    setIsOrgAdmin(false);
    setOrganization(null);
    setMembership(null);
  }, []);

  useEffect(() => {
    setBusinessSessionExpiredHandler((message) => {
      clearState();
      setSessionNotice(message);
    });
    return () => setBusinessSessionExpiredHandler(null);
  }, [clearState]);

  const refreshSession = useCallback(async () => {
    const data = await fetchBusinessSession();
    setUser(data.user);
    setRole(data.role);
    setCanManage(data.can_manage);
    setIsOrgAdmin(data.is_org_admin);
    setOrganization(data.organization);
    setMembership(data.membership);
  }, []);

  useEffect(() => {
    const hasTokens = Boolean(
      getBusinessAccessToken() || getBusinessRefreshToken()
    );
    if (!hasTokens) {
      setIsInitializing(false);
      return;
    }

    let active = true;
    fetchBusinessSession()
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setRole(data.role);
        setCanManage(data.can_manage);
        setIsOrgAdmin(data.is_org_admin);
        setOrganization(data.organization);
        setMembership(data.membership);
        setSessionNotice(null);
      })
      .catch(() => {
        if (!active) return;
        clearState();
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });

    return () => {
      active = false;
    };
  }, [clearState]);

  const signIn = useCallback(async (email: string, password: string) => {
    const data = await loginBusiness(email, password);
    setUser(data.user);
    setRole(data.role);
    setCanManage(data.can_manage);
    setIsOrgAdmin(data.is_org_admin);
    setOrganization(data.organization);
    setMembership(data.membership);
    setSessionNotice(null);
    return {
      role: data.role,
      canManage: data.can_manage,
    };
  }, []);

  const signOut = useCallback(async () => {
    await logoutBusiness();
    clearState();
    setSessionNotice(null);
  }, [clearState]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const value = useMemo<BusinessAuthContextValue>(
    () => ({
      user,
      role,
      canManage,
      isOrgAdmin,
      organization,
      membership,
      isAuthenticated: Boolean(user && organization),
      isInitializing,
      sessionNotice,
      signIn,
      signOut,
      refreshSession,
      clearSessionNotice,
    }),
    [
      canManage,
      clearSessionNotice,
      isInitializing,
      isOrgAdmin,
      membership,
      organization,
      refreshSession,
      role,
      sessionNotice,
      signIn,
      signOut,
      user,
    ]
  );

  return (
    <BusinessAuthContext.Provider value={value}>
      {children}
    </BusinessAuthContext.Provider>
  );
}
