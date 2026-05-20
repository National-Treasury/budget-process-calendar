import { useMutation } from "@tanstack/react-query";
import axios, { AxiosError } from "axios";
import api from "../../lib/api";
import { saveAuthSession, setStoredUser } from "../../lib/auth";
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
      errorMessage: "The email or password you entered is incorrect.",
    },
    retry: false,
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (payload: { email: string }) => {
      const response = await axios.post<{ ok: boolean; data: { sent: boolean } }>(
        `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/v1/auth/forgot-password`,
        payload,
      );
      return response.data;
    },
    meta: {
      successMessage: "Password reset email sent.",
      errorMessage: "Unable to send password reset email.",
    },
    retry: false,
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: { current_password?: string; new_password: string }) => {
      const response = await api.post<{ ok: boolean; data: AuthUser }>("/api/v1/auth/change-password", payload);
      setStoredUser(response.data.data);
      return response.data.data;
    },
    meta: {
      successMessage: "Password changed successfully.",
      errorMessage: "Unable to change password.",
    },
    retry: false,
  });
}

export function getLoginErrorMessage(error: unknown) {
  if (error instanceof AxiosError) {
    if (error.response?.status === 401) {
      return "The email or password you entered is incorrect.";
    }
    return "Unable to sign in. Please try again.";
  }

  return "Unable to sign in. Please try again.";
}
