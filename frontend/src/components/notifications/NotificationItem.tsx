import { Check, Trash2 } from "lucide-react";
import { formatDate } from "../../lib/utils";
import type { InAppNotificationItem } from "../../types";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

export default function NotificationItem({
  item,
  isMarkingRead,
  isDeleting,
  onMarkRead,
  onDelete,
}: {
  item: InAppNotificationItem;
  isMarkingRead?: boolean;
  isDeleting?: boolean;
  onMarkRead: (id: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  return (
    <div className={`rounded-2xl border px-4 py-4 ${item.is_read ? "border-slate-200 bg-white" : "border-treasury-200 bg-treasury-50/60"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{item.title}</p>
          <p className="mt-1 text-xs text-slate-500">{formatDate(item.created_at)}</p>
        </div>
        <div className="flex items-center gap-2">
          {item.batch_count > 1 ? <Badge tone="warning">{item.batch_count} grouped</Badge> : null}
          <Badge tone={item.is_read ? "neutral" : "success"}>{item.is_read ? "Read" : "Unread"}</Badge>
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-700">{item.message}</p>
      {!item.is_read ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={isMarkingRead}
            onClick={() => void onMarkRead(item.id)}
            className="h-9 w-9 !px-0 !py-0"
            aria-label="Mark notification as read"
            title="Mark as read"
          >
            <Check aria-hidden="true" className="h-4 w-4" />
          </Button>
          <Button
            variant="danger"
            disabled={isDeleting}
            onClick={() => void onDelete(item.id)}
            className="h-9 w-9 !px-0 !py-0"
            aria-label="Delete notification"
            title="Delete"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="mt-4">
          <Button
            variant="danger"
            disabled={isDeleting}
            onClick={() => void onDelete(item.id)}
            className="h-9 w-9 !px-0 !py-0"
            aria-label="Delete notification"
            title="Delete"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
