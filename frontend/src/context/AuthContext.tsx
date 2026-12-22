
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { AuthContext, type AuthContextValue } from "@/context/useAuth";
import {
  ApiError,
  fetchCurrentPortalUser,
  loginLearner as loginLearnerApi,
  loginSuperAdmin,
  logoutSuperAdmin,
  resolvePortalRole,
  setSessionExpiredHandler,
  switchPortalSession,
  type SuperAdminUser,
} from "@/lib/api";
import { fetchLearnerProfile } from "@/lib/learner-account-api";
import { setInstructorAccessDeniedHandler } from "@/lib/instructors-api";
import {
  clearTokens,
  getAccessToken,
  getPortalRole,
  getRefreshToken,
  setPortalRole,
} from "@/lib/auth-storage";

async function addLearnerProfilePicture(
  user: SuperAdminUser,
  role: ReturnType<typeof resolvePortalRole>,
): Promise<SuperAdminUser> {
  if (role !== "learner") {
    return user;
  }

  try {
    const profile = await fetchLearnerProfile();

    return {
      ...user,
      profile_picture: profile.profile_picture,
    };
  } catch {
    return user;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SuperAdminUser | null>(null);

  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(getAccessToken() || getRefreshToken())
  );

  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const accessRecoveryRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    setSessionExpiredHandler((message) => {
      setUser(null);
      setSessionNotice(message);
    });

    setInstructorAccessDeniedHandler((message) => {
      if (accessRecoveryRef.current) {
        return;
      }

      accessRecoveryRef.current = (async () => {
        try {
          const result = await switchPortalSession("learner");
          const verifiedRole = resolvePortalRole(result.user);

          setPortalRole(verifiedRole);

          const updatedUser = await addLearnerProfilePicture(
            result.user,
            verifiedRole,
          );

          setUser(updatedUser);
          setSessionNotice(message);
        } catch {
          clearTokens();
          setUser(null);
          setSessionNotice(message);
        } finally {
          accessRecoveryRef.current = null;
        }
      })();
    });

    return () => {
      setSessionExpiredHandler(null);
      setInstructorAccessDeniedHandler(null);
    };
  }, []);

  useEffect(() => {
    const hasTokens = Boolean(getAccessToken() || getRefreshToken());

    if (!hasTokens) {
      return;
    }

    let cancelled = false;
    const storedRole = getPortalRole() ?? "super_admin";

    fetchCurrentPortalUser(storedRole)
      .then(async (profile) => {
        const verifiedRole = resolvePortalRole(profile);

        const updatedUser = await addLearnerProfilePicture(
          profile,
          verifiedRole,
        );

        if (!cancelled) {
          setPortalRole(verifiedRole);
          setUser(updatedUser);
          setSessionNotice(null);
        }
      })
      .catch(async (err: unknown) => {
        if (cancelled) {
          return;
        }

        if (
          storedRole === "instructor" &&
          err instanceof ApiError &&
          err.status === 403
        ) {
          try {
            const recovered = await switchPortalSession("learner");

            const verifiedRole = resolvePortalRole(recovered.user);

            const updatedUser = await addLearnerProfilePicture(
              recovered.user,
              verifiedRole,
            );

            if (!cancelled) {
              setPortalRole(verifiedRole);
              setUser(updatedUser);
              setSessionNotice(err.message);
            }

            return;
          } catch {
            // Fall through to clearing tokens.
          }
        }

        clearTokens();
        setUser(null);

        setSessionNotice(
          err instanceof Error
            ? err.message
            : "Your session has expired. Please sign in again.",
        );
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

    const role = resolvePortalRole(result.user);

    setPortalRole(role);

    const updatedUser = await addLearnerProfilePicture(
      result.user,
      role,
    );

    setUser(updatedUser);
    setSessionNotice(null);
  }, []);

  const switchPortal = useCallback(
    async (
      targetPortal: "learner" | "instructor",
    ): Promise<SuperAdminUser> => {
      const result = await switchPortalSession(targetPortal);

      setPortalRole(targetPortal);

      const updatedUser = await addLearnerProfilePicture(
        result.user,
        targetPortal,
      );

      setUser(updatedUser);
      setSessionNotice(null);

      return updatedUser;
    },
    [],
  );

  const refreshUserProfile = useCallback(
    async (): Promise<SuperAdminUser | null> => {
      const role = getPortalRole();

      if (!role) {
        return null;
      }

      const profile = await fetchCurrentPortalUser(role);
      const verifiedRole = resolvePortalRole(profile);

      setPortalRole(verifiedRole);

      const updatedUser = await addLearnerProfilePicture(
        profile,
        verifiedRole,
      );

      setUser(updatedUser);

      return updatedUser;
    },
    [],
  );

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
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
