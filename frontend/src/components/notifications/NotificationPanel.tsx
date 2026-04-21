import type { InAppNotificationItem } from "../../types";
import Button from "../ui/Button";
import NotificationItem from "./NotificationItem";

export default function NotificationPanel({
  items,
  isMarkingRead,
  isMarkingAll,
  onMarkRead,
  onMarkAll,
}: {
  items: InAppNotificationItem[];
  isMarkingRead?: boolean;
  isMarkingAll?: boolean;
  onMarkRead: (id: number) => Promise<void>;
  onMarkAll: () => Promise<void>;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-orange-600">Notification panel</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">Smart alerts</h3>
        </div>
        <Button variant="ghost" disabled={isMarkingAll || !items.length} onClick={() => void onMarkAll()}>
          {isMarkingAll ? "Marking..." : "Mark all read"}
        </Button>
      </div>
      <div className="mt-4 space-y-3">
        {!items.length ? (
          <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">No notifications yet. Significant event updates will appear here.</p>
        ) : null}
        {items.map((item) => (
          <NotificationItem key={item.id} item={item} isMarkingRead={isMarkingRead} onMarkRead={onMarkRead} />
        ))}
      </div>
    </div>
  );
}

