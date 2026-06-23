import { clsx, type ClassValue } from "clsx";
import { AxiosError } from "axios";
import type { Role } from "../types";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDate(value?: string | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function formatDateForInput(value?: string | null) {
  return value ? value.slice(0, 10) : "";
}

export function formatNumber(value?: number) {
  if (typeof value !== "number") {
    return "-";
  }

  return new Intl.NumberFormat("en-ZA").format(value);
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  CALENDAR_ADMIN: "Calendar Admin",
  PROCESS_ADMIN: "Process Admin",
  EDITOR: "Editor",
  VIEWER: "Viewer",
};

export function hasRole(role: Role | undefined, allowedRoles: Role[]) {
  return !!role && allowedRoles.includes(role);
}

export function isTreasuryEmail(email?: string | null) {
  return typeof email === "string" && email.trim().toLowerCase().endsWith("@treasury.gov.za");
}

export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (error instanceof AxiosError) {
    const payload = error.response?.data as
      | {
          detail?: string;
          error?: { message?: string };
          [key: string]: unknown;
        }
      | undefined;
    const responseMessage = payload?.detail ?? payload?.error?.message;
    if (responseMessage === "No active account found with the given credentials") {
      return "The email or password you entered is incorrect.";
    }

    function firstMessage(value: unknown): string | null {
      if (typeof value === "string" && value.trim()) {
        return value;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          const message = firstMessage(item);
          if (message) {
            return message;
          }
        }
      }
      if (value && typeof value === "object") {
        for (const item of Object.values(value)) {
          const message = firstMessage(item);
          if (message) {
            return message;
          }
        }
      }
      return null;
    }

    if (!responseMessage && payload && typeof payload === "object") {
      const message = firstMessage(payload);
      if (message) {
        return message;
      }
    }

    return responseMessage || fallback;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export interface ApprovalRequirement {
  message: string;
  approvalType: string;
  details: Record<string, unknown>;
}

export function extractApprovalRequirement(error: unknown): ApprovalRequirement | null {
  if (!(error instanceof AxiosError)) {
    return null;
  }

  const payload = error.response?.data as
    | {
        approval_required?: boolean;
        approval_type?: string;
        detail?: string;
        error?: { code?: string; message?: string; details?: Record<string, unknown> };
      }
    | undefined;

  if (!payload) {
    return null;
  }

  if (payload.error?.code === "APPROVAL_REQUIRED") {
    const details = payload.error.details ?? {};
    const approvalType = typeof details.approval_type === "string" ? details.approval_type : "event_update";
    return {
      message: payload.error.message ?? "This action requires approval.",
      approvalType,
      details,
    };
  }

  if (payload.approval_required && typeof payload.approval_type === "string") {
    return {
      message: payload.detail ?? "This action requires approval.",
      approvalType: payload.approval_type,
      details: {},
    };
  }

  return null;
}
