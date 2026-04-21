import { Navigate } from "react-router-dom";
import { getStoredUser } from "../lib/auth";
import { hasRole } from "../lib/utils";
import type { ReactNode } from "react";

export default function SuperAdminRoute({ children }: { children: ReactNode }) {
  const user = getStoredUser();
  const isSuperAdmin = hasRole(user?.role, ["SUPER_ADMIN"]);

  if (!isSuperAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
