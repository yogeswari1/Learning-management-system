const ACCESS_TOKEN_KEY = "lms_super_admin_access_token";
const REFRESH_TOKEN_KEY = "lms_super_admin_refresh_token";

export interface AuthTokens {
  access: string;
  refresh: string;
}

export function getAccessToken(): string | null {
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(tokens: AuthTokens): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  window.sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
}

export function setAccessToken(access: string): void {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, access);
}

export function clearTokens(): void {
  window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}
