import { useReportSummary, type ReportFilters } from "../../features/reports/hooks";
import PageCard from "../ui/PageCard";

interface ReportSummaryPanelProps {
  filters?: ReportFilters;
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

export default function ReportSummaryPanel({ filters }: ReportSummaryPanelProps) {
  const summaryQuery = useReportSummary(filters);
  const summary = summaryQuery.data;

  return (
    <PageCard>
      <div className="space-y-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-treasury-700">Reporting summary</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">Operational status snapshot</h3>
        </div>
        {summaryQuery.isLoading ? <p className="text-sm text-slate-500">Loading summary...</p> : null}
        {summaryQuery.isError ? <p className="text-sm text-rose-600">Summary could not be loaded.</p> : null}
        {summary ? (
          <div className="grid gap-3 md:grid-cols-4">
            <Metric label="Total" value={summary.total_events} />
            <Metric label="Draft" value={summary.draft_count} />
            <Metric label="Active" value={summary.active_count} />
            <Metric label="Completed" value={summary.completed_count} />
            <Metric label="Cancelled" value={summary.cancelled_count} />
            <Metric label="Overdue" value={summary.overdue_count} />
            <Metric label="Upcoming" value={summary.upcoming_count} />
          </div>
        ) : null}
      </div>
    </PageCard>
  );
}
