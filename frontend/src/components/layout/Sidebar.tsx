import { NavLink } from "react-router-dom";
import { getStoredUser } from "../../lib/auth";
import { cn, hasRole } from "../../lib/utils";
import type { Role } from "../../types";

const items = [
  { href: "/", label: "Dashboard", end: true },
  { href: "/calendar", label: "Calendar" },
  { href: "/notifications", label: "Notification Center", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/settings/notifications", label: "Notification Settings", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  // { href: "/settings/webhooks", label: "Webhooks", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/settings/integrations", label: "Integrations" },
  { href: "/financial-years", label: "Financial Years", requiredRoles: ["SUPER_ADMIN"] as Role[], end: true },
  { href: "/financial-years/duplicate", label: "Year Duplication", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/process-types", label: "Process Types", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/process-owners", label: "Process Owners", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/holidays", label: "Holidays", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/events", label: "Processes", end: true },
  { href: "/events/unallocated", label: "Unallocated Processes" },
  { href: "/events/bulk-upload", label: "Bulk Upload", requiredRoles: ["SUPER_ADMIN", "CALENDAR_ADMIN"] as Role[] },
  { href: "/users", label: "Users", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/help", label: "Help" },
];

function SidebarNav({ onNavigate, role }: { onNavigate?: () => void; role?: Role }) {
  const visibleItems = items.filter((item) => {
    // If no role (Anonymous), only show select items
    if (!role) {
      return ["Dashboard", "Calendar", "Integrations"].includes(item.label);
    }
    // Otherwise filter by roles
    return !item.requiredRoles || hasRole(role, item.requiredRoles);
  });

  return (
    <nav className="space-y-2">
      {visibleItems.map(({ href, label, end }) => (
        <NavLink
          key={href}
          to={href}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "block rounded-2xl px-4 py-3 text-sm font-medium transition",
              isActive
                ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                : "text-slate-200 hover:bg-white/10 hover:text-white",
            )
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Sidebar({ mobileOpen, onClose }: { mobileOpen?: boolean; onClose?: () => void }) {
  const user = getStoredUser();

  return (
    <>
      <aside className="hidden w-80 shrink-0 border-r border-white/30 bg-slate-950/90 px-6 py-8 text-white lg:flex lg:flex-col">
        <div className="mb-10">
          <p className="text-sm uppercase tracking-[0.28em] text-orange-200/70">National Treasury</p>
          <h1 className="mt-3 text-2xl font-semibold leading-tight text-white">Budget Process Calendar</h1>
        </div>

        <SidebarNav role={user?.role} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm lg:hidden" onClick={onClose}>
          <aside
            className="h-full w-[84%] max-w-sm bg-slate-950 px-6 py-8 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-orange-200/70">National Treasury</p>
                <h1 className="mt-3 text-2xl font-semibold leading-tight text-white">Budget Process Calendar</h1>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-white/15 px-3 py-1 text-sm text-slate-200"
              >
                Close
              </button>
            </div>
            <SidebarNav onNavigate={onClose} role={user?.role} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
