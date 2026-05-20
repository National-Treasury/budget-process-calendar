import type { InAppNotificationItem } from "../../types";
import { CheckCheck } from "lucide-react";
import Button from "../ui/Button";
import NotificationItem from "./NotificationItem";

export default function NotificationPanel({
  items,
  isMarkingRead,
  isMarkingAll,
  isDeleting,
  unreadCount,
  onMarkRead,
  onMarkAll,
  onDelete,
}: {
  items: InAppNotificationItem[];
  isMarkingRead?: boolean;
  isMarkingAll?: boolean;
  isDeleting?: boolean;
  unreadCount?: number;
  onMarkRead: (id: number) => Promise<void>;
  onMarkAll: () => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-treasury-700">Notification panel</p>
          <h3 className="mt-2 flex flex-wrap items-center gap-3 text-xl font-semibold text-slate-950">
            Alerts
            <span className="rounded-full bg-[#8C1603] px-2.5 py-1 text-xs font-bold text-white">
              {unreadCount ?? 0} unread
            </span>
          </h3>
        </div>
        <Button
          variant="ghost"
          disabled={isMarkingAll || !items.length}
          onClick={() => void onMarkAll()}
          className="h-9 w-9 !px-0 !py-0"
          aria-label="Mark all notifications as read"
          title="Mark all read"
        >
          <CheckCheck aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
      <div className="mt-4 space-y-3">
        {!items.length ? (
          <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">No notifications yet. Significant event updates will appear here.</p>
        ) : null}
        {[...items].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).map((item) => (
          <NotificationItem
            key={item.id}
            item={item}
            isMarkingRead={isMarkingRead}
            isDeleting={isDeleting}
            onMarkRead={onMarkRead}
            onDelete={onDelete}
          />
        ))}
      </div>
    </div>
  );
}
