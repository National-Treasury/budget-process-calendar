import type { MouseEventHandler } from "react";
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
  const meQuery = useMe();
  const user = meQuery.data ?? getStoredUser();

  return (
    <header className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-start justify-between gap-4">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 lg:hidden"
        >
          Menu
        </button>
      </div>

      <div className="panel flex items-center justify-between gap-4 px-5 py-4">
        {user ? (
          <>
            <div>
              <p className="font-medium text-slate-900">
                {getUserDisplayName(user.first_name, user.last_name)}
              </p>
              <div className="mt-2 flex items-center gap-3">
                <Badge tone="neutral">{ROLE_LABELS[user.role]}</Badge>
              </div>
            </div>

            <Button
              variant="ghost"
              onClick={() => {
                clearAuth();
                navigate("/login", { replace: true });
              }}
            >
              Logout
            </Button>
          </>
        ) : (
          <>
            <div>
              <p className="font-medium text-slate-900">Guest Access</p>
              <p className="mt-1 text-xs text-slate-500 font-medium">Public View</p>
            </div>
            <Button
              onClick={() => navigate("/login")}
              className="bg-orange-500 text-white hover:bg-orange-600"
            >
              Log In
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
