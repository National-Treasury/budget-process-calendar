import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getAccessToken, getStoredUser } from "../lib/auth";

export default function PasswordChangeGate({ children }: { children: ReactNode }) {
  const location = useLocation();
  const token = getAccessToken();
  const user = getStoredUser();

  if (token && user?.must_change_password && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  return children;
}
