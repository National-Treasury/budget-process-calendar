import type { AuthUser } from "../types";

const ACCESS_TOKEN_KEY = "budget_calendar_access_token";
const REFRESH_TOKEN_KEY = "budget_calendar_refresh_token";
const USER_KEY = "budget_calendar_user";

export function saveAuthSession(params: { access: string; refresh: string; user: AuthUser }) {
  localStorage.setItem(ACCESS_TOKEN_KEY, params.access);
  localStorage.setItem(REFRESH_TOKEN_KEY, params.refresh);
  localStorage.setItem(USER_KEY, JSON.stringify(params.user));
}

export function setAccessToken(token: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, token);
}

export function setRefreshToken(token: string) {
  localStorage.setItem(REFRESH_TOKEN_KEY, token);
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  const stored = localStorage.getItem(USER_KEY);
  if (!stored) {
    return null;
  }

  try {
    return JSON.parse(stored) as AuthUser;
  } catch {
    return null;
  }
}

export function setStoredUser(user: AuthUser) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
