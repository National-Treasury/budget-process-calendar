import type { MouseEventHandler } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useMe } from "../../features/auth/useMe";
import { clearAuth, getStoredUser } from "../../lib/auth";
import { ROLE_LABELS } from "../../lib/utils";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

function getUserDisplayName(firstName?: string, lastName?: string) {
  const normalizedFirst = (firstName ?? "").trim();
  const normalizedLast = (lastName ?? "").trim();
  const fullName = `${normalizedFirst} ${normalizedLast}`.trim();
  if (fullName) {
    return fullName;
  }
  return "Name not set";
}

export default function Header({ onOpenSidebar }: { onOpenSidebar?: MouseEventHandler<HTMLButtonElement> }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meQuery = useMe();
  const user = meQuery.data ?? getStoredUser();

  return (
    <header className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-start justify-between gap-4">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg border border-treasury-200 bg-white px-4 py-2 text-sm font-semibold text-treasury-900 lg:hidden"
        >
          Menu
        </button>
      </div>

      {user ? (
        <div className="panel flex items-center justify-between gap-4 px-5 py-4">
          <>
            <div className="flex items-center gap-3">
              <div>
                <p className="font-medium text-treasury-950">
                  {getUserDisplayName(user.first_name, user.last_name)}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <Badge tone="neutral">{ROLE_LABELS[user.role]}</Badge>
                </div>
              </div>
            </div>

            <Button
              variant="ghost"
              onClick={() => {
                clearAuth();
                queryClient.clear();
                window.location.replace("/");
              }}
            >
              Logout
            </Button>
          </>
        </div>
      ) : (
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => navigate("/register")}>
            Register
          </Button>
          <Button onClick={() => navigate("/login")}>Log In</Button>
        </div>
      )}
    </header>
  );
}
