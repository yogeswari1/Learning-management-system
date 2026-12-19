import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { AuthContext, type AuthContextValue } from "@/context/useAuth";
import {
  fetchCurrentPortalUser,
  loginLearner as loginLearnerApi,
  loginSuperAdmin,
  logoutSuperAdmin,
  resolvePortalRole,
  setSessionExpiredHandler,
  switchPortalSession,
  type SuperAdminUser,
} from "@/lib/api";
import {
  clearTokens,
  getAccessToken,
  getPortalRole,
  getRefreshToken,
  setPortalRole,
} from "@/lib/auth-storage";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SuperAdminUser | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(getAccessToken() || getRefreshToken())
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    setSessionExpiredHandler((message) => {
      setUser(null);
      setSessionNotice(message);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  useEffect(() => {
    const hasTokens = Boolean(getAccessToken() || getRefreshToken());
    if (!hasTokens) {
      return;
    }

    let cancelled = false;
    const storedRole = getPortalRole() ?? "super_admin";

    fetchCurrentPortalUser(storedRole)
      .then((profile) => {
        if (!cancelled) {
          const verifiedRole = resolvePortalRole(profile);
          setPortalRole(verifiedRole);
          setUser(profile);
          setSessionNotice(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          clearTokens();
          setUser(null);
          setSessionNotice(
            err instanceof Error
              ? err.message
              : "Your session has expired. Please sign in again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsInitializing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginSuperAdmin(email, password);
    setPortalRole(resolvePortalRole(result.user));
    setUser(result.user);
    setSessionNotice(null);
  }, []);

  const loginLearner = useCallback(async (email: string, password: string) => {
    const result = await loginLearnerApi(email, password);
    setPortalRole(resolvePortalRole(result.user));
    setUser(result.user);
    setSessionNotice(null);
  }, []);

  const switchPortal = useCallback(
    async (targetPortal: "learner" | "instructor"): Promise<SuperAdminUser> => {
      const result = await switchPortalSession(targetPortal);
      setPortalRole(targetPortal);
      setUser(result.user);
      setSessionNotice(null);
      return result.user;
    },
    []
  );

  const refreshUserProfile = useCallback(async (): Promise<SuperAdminUser | null> => {
    const role = getPortalRole();
    if (!role) return null;
    const profile = await fetchCurrentPortalUser(role);
    setPortalRole(resolvePortalRole(profile));
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    await logoutSuperAdmin();
    setUser(null);
    setSessionNotice(null);
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const portalRole = user ? resolvePortalRole(user) : null;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      portalRole,
      isAuthenticated: Boolean(user),
      isInitializing,
      sessionNotice,
      login,
      loginLearner,
      switchPortal,
      refreshUserProfile,
      logout,
      clearSessionNotice,
    }),
    [
      user,
      portalRole,
      isInitializing,
      sessionNotice,
      login,
      loginLearner,
      switchPortal,
      refreshUserProfile,
      logout,
      clearSessionNotice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
