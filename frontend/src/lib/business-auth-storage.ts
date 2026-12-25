const BUSINESS_ACCESS_TOKEN_KEY = "hrx_business_access_token";
const BUSINESS_REFRESH_TOKEN_KEY = "hrx_business_refresh_token";

export interface BusinessTokens {
  access: string;
  refresh: string;
}

export function getBusinessAccessToken(): string | null {
  return window.sessionStorage.getItem(BUSINESS_ACCESS_TOKEN_KEY);
}

export function getBusinessRefreshToken(): string | null {
  return window.sessionStorage.getItem(BUSINESS_REFRESH_TOKEN_KEY);
}

export function setBusinessTokens(tokens: BusinessTokens): void {
  window.sessionStorage.setItem(BUSINESS_ACCESS_TOKEN_KEY, tokens.access);
  window.sessionStorage.setItem(BUSINESS_REFRESH_TOKEN_KEY, tokens.refresh);
}

export function setBusinessAccessToken(access: string): void {
  window.sessionStorage.setItem(BUSINESS_ACCESS_TOKEN_KEY, access);
}

export function clearBusinessTokens(): void {
  window.sessionStorage.removeItem(BUSINESS_ACCESS_TOKEN_KEY);
  window.sessionStorage.removeItem(BUSINESS_REFRESH_TOKEN_KEY);
}
