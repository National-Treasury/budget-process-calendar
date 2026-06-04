import { Check, Trash2 } from "lucide-react";
import { formatDate } from "../../lib/utils";
import type { InAppNotificationItem } from "../../types";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

type ChangeItem = {
  field_name?: string;
  field_label?: string;
  old_value?: string;
  new_value?: string;
};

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
  const changeItems = Array.isArray((item.metadata as any)?.change_items)
    ? ((item.metadata as any).change_items as ChangeItem[])
    : [];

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
      {changeItems.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
          <div className="mb-3 text-sm font-semibold text-slate-900">Changed fields</div>
          <div className="space-y-3">
            {changeItems.map((change, index) => (
              <div key={index} className="space-y-1 rounded-xl bg-white p-3 shadow-sm">
                <p className="text-sm font-medium text-slate-900">
                  {change.field_label ?? change.field_name ?? "Field"}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-100 p-2 text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">Before</p>
                    <p>{change.old_value ?? "n/a"}</p>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-2 text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">After</p>
                    <p>{change.new_value ?? "n/a"}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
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
