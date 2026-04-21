import { useQuery } from "@tanstack/react-query";
import { getEventHistory } from "../../features/event-history/api";
import { formatDate } from "../../lib/utils";
import type { EventHistoryEntry } from "../../types";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  description: "Description",
  start_date: "Start date",
  end_date: "End date",
  all_day: "All day",
  financial_year: "Financial year",
  process_type: "Process type",
  process_owner: "Process owner",
  reminder_days: "Reminder days",
  status: "Status",
};

function formatValue(fieldName: string, value: string) {
  if (!value) {
    return "n/a";
  }
  if (fieldName === "start_date" || fieldName === "end_date") {
    return formatDate(value);
  }
  if (fieldName === "all_day") {
    return value === "true" ? "Yes" : "No";
  }
  return value;
}

function entryTone(entry: EventHistoryEntry) {
  if (entry.field_name === "start_date" || entry.field_name === "end_date") {
    return "border-amber-200 bg-amber-50/70";
  }
  if (entry.field_name === "status") {
    return "border-blue-200 bg-blue-50/70";
  }
  if (entry.field_name === "process_owner" || entry.field_name === "process_type") {
    return "border-emerald-200 bg-emerald-50/70";
  }
  return "border-slate-200 bg-white";
}

export default function EventHistoryTimeline({ eventId }: { eventId: number }) {
  const historyQuery = useQuery({
    queryKey: ["event-history", eventId],
    queryFn: () => getEventHistory(eventId),
    enabled: !!eventId,
  });

  if (historyQuery.isLoading) {
    return <LoadingState message="Loading event history..." />;
  }

  if (historyQuery.isError) {
    return <ErrorState message="Event history could not be loaded." onRetry={() => historyQuery.refetch()} />;
  }

  const rows = (historyQuery.data ?? []).filter((entry) => !["source", "location"].includes(entry.field_name));
  if (!rows.length) {
    return <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">No history entries were found for this event yet.</p>;
  }

  return (
    <div className="space-y-3">
      {rows.map((entry) => (
        <div key={entry.id} className={`rounded-2xl border px-4 py-4 ${entryTone(entry)}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">
              {entry.action.toUpperCase()} - {FIELD_LABELS[entry.field_name] ?? entry.field_name}
            </p>
            <p className="text-xs text-slate-500">{formatDate(entry.created_at)}</p>
          </div>
          <p className="mt-2 text-sm text-slate-700">
            <span className="font-medium">From:</span> {formatValue(entry.field_name, entry.old_value)}
          </p>
          <p className="mt-1 text-sm text-slate-700">
            <span className="font-medium">To:</span> {formatValue(entry.field_name, entry.new_value)}
          </p>
          {entry.changed_by_email ? <p className="mt-2 text-xs text-slate-500">Changed by {entry.changed_by_email}</p> : null}
        </div>
      ))}
    </div>
  );
}
