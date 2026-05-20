import type { ApprovalRequest } from "../../features/approvals/types";
import { formatDate } from "../../lib/utils";
import ApprovalStatusBadge from "./ApprovalStatusBadge";

interface ApprovalListItemProps {
  item: ApprovalRequest;
  selected: boolean;
  onSelect: (item: ApprovalRequest) => void;
}

export default function ApprovalListItem({ item, selected, onSelect }: ApprovalListItemProps) {
  return (
    <button
      type="button"
      className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
        selected ? "border-treasury-300 bg-treasury-50/70" : "border-slate-200 bg-white hover:bg-slate-50"
      }`}
      onClick={() => onSelect(item)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-slate-900">{item.approval_type.replace(/_/g, " ")}</p>
        <ApprovalStatusBadge status={item.status} />
      </div>
      <p className="mt-2 text-sm text-slate-600">{item.change_summary}</p>
      <p className="mt-2 text-xs text-slate-500">
        Requested by {item.requested_by_email} on {formatDate(item.created_at)}
      </p>
    </button>
  );
}
