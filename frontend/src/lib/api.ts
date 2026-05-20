import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { clearAuth, getAccessToken, getRefreshToken, setAccessToken, setRefreshToken } from "./auth";

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

const baseURL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";
const enableApiLogs = import.meta.env.DEV || String(import.meta.env.VITE_ENABLE_API_LOGS).toLowerCase() === "true";

function logApi(level: "info" | "warn" | "error", message: string, payload?: unknown) {
  if (!enableApiLogs) return;
  const logger = level === "error" ? console.error : level === "warn" ? console.warn : console.info;
  logger(`[api] ${message}`, payload ?? "");
}

const api = axios.create({ baseURL });
export const publicApi = axios.create({ baseURL });

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  logApi("info", `${(config.method ?? "GET").toUpperCase()} ${config.url ?? ""}`);
  return config;
});

api.interceptors.response.use(
  (response) => {
    logApi("info", `${(response.config.method ?? "GET").toUpperCase()} ${response.config.url ?? ""} -> ${response.status}`);
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const refresh = getRefreshToken();
    logApi(
      "warn",
      `${(originalRequest?.method ?? "GET").toUpperCase()} ${originalRequest?.url ?? ""} -> ${error.response?.status ?? "NETWORK_ERROR"}`,
    );

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/api/v1/auth/login") &&
      !originalRequest.url?.includes("/api/v1/auth/refresh")
    ) {
      originalRequest._retry = true;

      try {
        if (!refresh) {
          throw new Error("Missing refresh token");
        }

        const refreshResponse = await axios.post<{ access: string; refresh?: string }>(`${baseURL}/api/v1/auth/refresh`, {
          refresh,
        });
        logApi("info", "Token refresh succeeded");

        setAccessToken(refreshResponse.data.access);
        if (refreshResponse.data.refresh) {
          setRefreshToken(refreshResponse.data.refresh);
        }

        originalRequest.headers.Authorization = `Bearer ${refreshResponse.data.access}`;
        return api(originalRequest);
      } catch {
        clearAuth();
        // Anonymous visitors can hit 401 on protected API routes while browsing public pages.
        // Only force-login when there was an authenticated session to recover.
        if (refresh) {
          logApi("error", "Token refresh failed, redirecting to /login");
          window.location.href = "/login";
        }
      }
    }

    return Promise.reject(error);
  },
);

export default api;
