import { useQuery } from "@tanstack/react-query";
import { Link, NavLink } from "react-router-dom";
import { listContactUsers, listTechnicalContactUsers, type ContactUser } from "../../features/users/api";
import { getStoredUser } from "../../lib/auth";
import { cn, hasRole } from "../../lib/utils";
import type { Role } from "../../types";

const items = [
  { href: "/calendar", label: "Calendar" },
  { href: "/exports", label: "Exports" },
  { href: "/notifications", label: "Notification Center" },
  // { href: "/settings/webhooks", label: "Webhooks", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/settings/integrations", label: "Integrations" },
  { href: "/financial-years", label: "Financial Years", requiredRoles: ["SUPER_ADMIN"] as Role[], end: true },
  { href: "/process-types", label: "Process Types", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/process-owners", label: "Process Owners", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/holidays", label: "Public Holidays", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/events", label: "Processes", end: true },
  { href: "/events/unallocated", label: "Unknown dates processes" },
  { href: "/events/bulk-upload", label: "Bulk Upload", requiredRoles: ["SUPER_ADMIN", "CALENDAR_ADMIN"] as Role[] },
  { href: "/users", label: "Users", requiredRoles: ["SUPER_ADMIN"] as Role[] },
  { href: "/help", label: "Help" },
];

function SidebarNav({ onNavigate, role }: { onNavigate?: () => void; role?: Role }) {
  const visibleItems = items.filter((item) => {
    // If no role (Anonymous), only show select items
    if (!role) {
      return ["Calendar", "Integrations"].includes(item.label);
    }
    if (role === "VIEWER") {
      return ["Calendar", "Exports", "Notification Center", "Integrations"].includes(item.label);
    }
    // Otherwise filter by roles
    return !item.requiredRoles || hasRole(role, item.requiredRoles);
  });

  return (
    <nav className="space-y-1.5">
      {visibleItems.map(({ href, label, end }) => (
        <NavLink
          key={href}
          to={href}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "block rounded-lg px-4 py-2.5 text-sm font-semibold transition",
              isActive
                ? "bg-[#8C1603] text-white shadow-lg shadow-black/10"
                : "text-treasury-50/85 hover:bg-white/10 hover:text-white",
            )
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function getContactName(contact: ContactUser) {
  return `${contact.first_name} ${contact.last_name}`.trim() || "Contact user";
}

function ContactList({
  title,
  contacts,
}: {
  title: string;
  contacts: ContactUser[];
}) {
  if (contacts.length === 0) {
    return null;
  }

  return (
    <div>
      <p className="font-semibold text-white">{title}</p>
      <ul className="mt-3 space-y-3">
        {contacts.map((contact) => (
          <li key={contact.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
            <p className="font-semibold text-white">{getContactName(contact)}</p>
            <a className="break-words text-treasury-50/85 underline-offset-4 hover:text-white hover:underline" href={`mailto:${contact.email}`}>
              {contact.email}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContactDetails({
  contacts,
  technicalContacts,
  isLoading,
}: {
  contacts?: ContactUser[];
  technicalContacts?: ContactUser[];
  isLoading?: boolean;
}) {
  const visibleContacts = contacts ?? [];
  const visibleTechnicalContacts = technicalContacts ?? [];
  const hasAnyContacts = visibleContacts.length > 0 || visibleTechnicalContacts.length > 0;

  return (
    <div className="mt-6 rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-xs leading-relaxed text-treasury-50/80">
      <p className="font-semibold text-white">Contact details</p>
      {isLoading ? <p className="mt-2">Loading contact users...</p> : null}
      {!isLoading && !hasAnyContacts ? (
        <p className="mt-2">No contact users are configured.</p>
      ) : null}
      {!isLoading && hasAnyContacts ? (
        <div className="mt-3 space-y-4">
          <ContactList title="Public queries" contacts={visibleContacts} />
          <ContactList title="Technical queries" contacts={visibleTechnicalContacts} />
        </div>
      ) : null}
    </div>
  );
}

export default function Sidebar({ mobileOpen, onClose }: { mobileOpen?: boolean; onClose?: () => void }) {
  const user = getStoredUser();
  const contactUsersQuery = useQuery({
    queryKey: ["contact-users"],
    queryFn: listContactUsers,
    staleTime: 5 * 60 * 1000,
  });
  const technicalContactUsersQuery = useQuery({
    queryKey: ["technical-contact-users"],
    queryFn: listTechnicalContactUsers,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <>
      <aside className="hidden w-72 shrink-0 border-r border-[#254a25] bg-[#07170c] px-5 py-6 text-white lg:flex lg:flex-col">
        <div className="mb-8 border-b border-white/10 pb-6">
          <Link to="/" className="block rounded-xl border bg-[#ffffff] p-3 shadow-inner">
            <img src="/treasury-logo-compact.jpg" alt="National Treasury" className="h-20 w-full object-contain" />
          </Link>

          <h1 className="mt-4 text-xl font-semibold leading-tight text-white">Budget Process Calendar</h1>
        </div>

        <SidebarNav role={user?.role} />
        <ContactDetails
          contacts={contactUsersQuery.data}
          technicalContacts={technicalContactUsersQuery.data}
          isLoading={contactUsersQuery.isLoading || technicalContactUsersQuery.isLoading}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 bg-[#07170c]/60 backdrop-blur-sm lg:hidden" onClick={onClose}>
          <aside
            className="h-full w-[84%] max-w-sm bg-[#07170c] px-5 py-6 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <Link to="/" onClick={onClose} className="block rounded-xl border  bg-[#ffffff] p-3 shadow-inner">
                  <img src="/treasury-logo-compact.jpg" alt="National Treasury" className="h-20 w-56 object-contain" />
                </Link>
                {/* <p className="mt-4 text-sm font-semibold text-treasury-gold">National Treasury</p> */}
                <h1 className="mt-1 text-xl font-semibold leading-tight text-white">Budget Process Calendar</h1>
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
            <ContactDetails
              contacts={contactUsersQuery.data}
              technicalContacts={technicalContactUsersQuery.data}
              isLoading={contactUsersQuery.isLoading || technicalContactUsersQuery.isLoading}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
