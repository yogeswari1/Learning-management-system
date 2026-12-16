import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { AuthContext, type AuthContextValue } from "@/context/useAuth";
import {
  fetchCurrentSuperAdmin,
  loginSuperAdmin,
  logoutSuperAdmin,
  setSessionExpiredHandler,
  type SuperAdminUser,
} from "@/lib/api";
import { clearTokens, getAccessToken, getRefreshToken } from "@/lib/auth-storage";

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

    fetchCurrentSuperAdmin()
      .then((profile) => {
        if (!cancelled) {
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
    setUser(result.user);
    setSessionNotice(null);
  }, []);

  const logout = useCallback(async () => {
    await logoutSuperAdmin();
    setUser(null);
    setSessionNotice(null);
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      sessionNotice,
      login,
      logout,
      clearSessionNotice,
    }),
    [user, isInitializing, sessionNotice, login, logout, clearSessionNotice]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
