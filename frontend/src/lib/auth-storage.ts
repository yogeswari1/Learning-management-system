const ACCESS_TOKEN_KEY = "lms_super_admin_access_token";
const REFRESH_TOKEN_KEY = "lms_super_admin_refresh_token";
const PORTAL_ROLE_KEY = "lms_portal_role";

export type PortalRole = "super_admin" | "learner" | "instructor";

export interface AuthTokens {
  access: string;
  refresh: string;
  role?: PortalRole;
}

export function getAccessToken(): string | null {
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getPortalRole(): PortalRole | null {
  const value = window.sessionStorage.getItem(PORTAL_ROLE_KEY);
  return value === "super_admin" ||
    value === "learner" ||
    value === "instructor"
    ? value
    : null;
}

export function setPortalRole(role: PortalRole): void {
  window.sessionStorage.setItem(PORTAL_ROLE_KEY, role);
}

export function setTokens(tokens: AuthTokens): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  window.sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
  if (tokens.role) {
    setPortalRole(tokens.role);
  }
}

export function setAccessToken(access: string): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, access);
}

export function clearTokens(): void {
  window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  window.sessionStorage.removeItem(PORTAL_ROLE_KEY);
}
