import type { DuplicationPreviewItem } from "../../features/financial-years/api";
import { formatDate } from "../../lib/utils";
import DataTable from "../ui/DataTable";
import EmptyState from "../ui/EmptyState";
import PageCard from "../ui/PageCard";
import ConflictBadge from "./ConflictBadge";

interface DuplicationPreviewTableProps {
  items: DuplicationPreviewItem[];
  showConflictsOnly?: boolean;
}

function previewDateLabel(row: DuplicationPreviewItem, value: string | null) {
  if (row.is_unallocated) {
    return row.unallocated_window || "Unknown date";
  }
  return formatDate(value);
}

export function DuplicationPreviewTable({ items, showConflictsOnly }: DuplicationPreviewTableProps) {
  const visibleItems = showConflictsOnly ? items.filter((item) => item.action === "conflict") : items;

  return (
    <PageCard>
      <DataTable
        data={visibleItems}
        rowKey={(row) => row.source_event_id}
        columns={[
          {
            header: "Event",
            render: (row) => (
              <div>
                <p className="font-medium text-slate-900">{row.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {row.process_owner_name} · {row.process_type_name}
                </p>
              </div>
            ),
          },
          { header: "Old date", render: (row) => previewDateLabel(row, row.source_start_date) },
          { header: "New date", render: (row) => previewDateLabel(row, row.mapped_start_date) },
          {
            header: "Action",
            render: (row) => <ConflictBadge hasConflict={row.action === "conflict"} />,
          },
          {
            header: "Notes",
            render: (row) => row.conflict_reason || "Ready for creation.",
          },
        ]}
        emptyState={
          <EmptyState
            title="No preview rows"
            description={
              showConflictsOnly
                ? "No conflicts were detected for this duplication run."
                : "No source events were found for the selected financial year."
            }
          />
        }
      />
    </PageCard>
  );
}
