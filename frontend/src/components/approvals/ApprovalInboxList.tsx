import type { ApprovalRequest } from "../../features/approvals/types";
import ApprovalListItem from "./ApprovalListItem";

interface ApprovalInboxListProps {
  items: ApprovalRequest[];
  selectedId: number | null;
  onSelect: (item: ApprovalRequest) => void;
}

export default function ApprovalInboxList({ items, selectedId, onSelect }: ApprovalInboxListProps) {
  if (!items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-sm text-slate-500">
        No approval requests match the current filters.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <ApprovalListItem key={item.id} item={item} selected={selectedId === item.id} onSelect={onSelect} />
      ))}
    </div>
  );
}
