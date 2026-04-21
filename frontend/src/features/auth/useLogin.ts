import { useMutation } from "@tanstack/react-query";
import axios, { AxiosError } from "axios";
import { saveAuthSession } from "../../lib/auth";
import type { AuthUser } from "../../types";

interface LoginPayload {
  email: string;
  password: string;
}

interface LoginResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

interface WindowsLoginResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

export function useLogin() {
  return useMutation({
    mutationFn: async (payload: LoginPayload) => {
      const response = await axios.post<LoginResponse>(
        `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/v1/auth/login`,
        payload,
      );
      saveAuthSession(response.data);
      return response.data;
    },
    meta: {
      successMessage: "Signed in successfully.",
      errorMessage: "Unable to sign in with those credentials.",
    },
    retry: false,
  });
}

export function useWindowsLogin() {
  return useMutation({
    mutationFn: async () => {
      const response = await axios.post<WindowsLoginResponse>(
        `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/v1/auth/windows-login`,
        {},
      );
      saveAuthSession(response.data);
      return response.data;
    },
    meta: {
      successMessage: "Signed in with Windows successfully.",
      errorMessage: "Windows sign-in failed. Ensure you are connected to the organization network.",
    },
    retry: false,
  });
}

export function getLoginErrorMessage(error: unknown) {
  if (error instanceof AxiosError) {
    return error.response?.data?.detail ?? "Unable to sign in with those credentials.";
  }

  return "Unable to sign in with those credentials.";
}
