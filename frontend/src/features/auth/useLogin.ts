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

interface RegisterPayload {
  email: string;
  first_name: string;
  last_name?: string;
  password: string;
  receive_notifications?: boolean;
}

interface RegisterResponse {
  ok: boolean;
  data: {
    email: string;
    sent: boolean;
    receive_notifications: boolean;
  };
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

export function useRegister() {
  return useMutation({
    mutationFn: async (payload: RegisterPayload) => {
      const response = await axios.post<RegisterResponse>(
        `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/v1/auth/register`,
        payload,
      );
      return response.data.data;
    },
    meta: {
      successMessage: "Verification code sent.",
      errorMessage: "Unable to create your account.",
    },
    retry: false,
  });
}

export function useVerifyEmailCode() {
  return useMutation({
    mutationFn: async (payload: { email: string; code: string }) => {
      const response = await axios.post<{ ok: boolean; data: LoginResponse }>(
        `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/v1/auth/verify-email-code`,
        payload,
      );
      saveAuthSession(response.data.data);
      return response.data.data;
    },
    meta: {
      successMessage: "Email verified successfully.",
      errorMessage: "Unable to verify email code.",
    },
    retry: false,
  });
}

export function useResendVerificationCode() {
  return useMutation({
    mutationFn: async (payload: { email: string }) => {
      const response = await axios.post<{ ok: boolean; data: { sent: boolean } }>(
        `${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"}/api/v1/auth/resend-verification-code`,
        payload,
      );
      return response.data.data;
    },
    meta: {
      successMessage: "Verification code resent.",
      errorMessage: "Unable to resend verification code.",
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
    const payload = error.response?.data as { code?: string | string[]; detail?: string | string[] } | undefined;
    const code = Array.isArray(payload?.code) ? payload?.code[0] : payload?.code;
    const detail = Array.isArray(payload?.detail) ? payload?.detail[0] : payload?.detail;
    if (code === "email_not_verified" || detail === "Your email address has not been verified yet.") {
      return "Your email address has not been verified yet. Complete verification to sign in.";
    }
    if (error.response?.status === 401) {
      return "The email or password you entered is incorrect.";
    }
    return "Unable to sign in. Please try again.";
  }

  return "Unable to sign in. Please try again.";
}
