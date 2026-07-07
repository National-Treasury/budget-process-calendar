import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import DataTable from "../../components/ui/DataTable";
import ErrorState from "../../components/ui/ErrorState";
import Input from "../../components/ui/Input";
import LoadingState from "../../components/ui/LoadingState";
import PageCard from "../../components/ui/PageCard";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import SearchBar from "../../components/events/SearchBar";
import { searchEvents, type EventSearchParams } from "../../features/events/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import {
  useExportEventsCsv,
  useExportEventsPdf,
  useExportEventsXlsx,
  useExportOverdueCsv,
  useExportSummaryItemsCsv,
  useExportSummaryItemsXlsx,
  useExportUpcomingCsv,
  useReportSummary,
  type ReportFilters,
} from "../../features/reports/hooks";
import { formatDate, getErrorMessage } from "../../lib/utils";
import type { CalendarEvent } from "../../types";

function parseSummaryItem(value: string): boolean | undefined {
  if (!value) {
    return undefined;
  }
  return value === "true";
}

export default function ExportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? "1");
  const filters = {
    q: searchParams.get("q") ?? "",
    financial_year: searchParams.get("financial_year") ?? "",
    process_type: searchParams.get("process_type") ?? "",
    process_owner: searchParams.get("process_owner") ?? "",
    process_category: searchParams.get("process_category") ?? "",
    start_date_after: searchParams.get("start_date_after") ?? "",
    start_date_before: searchParams.get("start_date_before") ?? "",
    summary_item: searchParams.get("summary_item") ?? "",
  };

  const reportFilters = useMemo<ReportFilters>(
    () => ({
      q: filters.q || undefined,
      financial_year: filters.financial_year || undefined,
      process_type: filters.process_type || undefined,
      process_owner: filters.process_owner || undefined,
      process_category: filters.process_category || undefined,
      start_date_after: filters.start_date_after || undefined,
      start_date_before: filters.start_date_before || undefined,
      summary_item: parseSummaryItem(filters.summary_item),
    }),
    [filters],
  );
  const previewFilters = useMemo<EventSearchParams>(
    () => ({
      q: filters.q || undefined,
      financial_year: filters.financial_year || undefined,
      process_type: filters.process_type || undefined,
      process_owner: filters.process_owner || undefined,
      process_category: filters.process_category || undefined,
      start_date_after: filters.start_date_after || undefined,
      start_date_before: filters.start_date_before || undefined,
      summary_item: parseSummaryItem(filters.summary_item),
      ordering: "start_date",
      page,
      page_size: 20,
    }),
    [filters, page],
  );

  const previewQuery = useQuery({
    queryKey: ["exports", "preview", previewFilters],
    queryFn: () => searchEvents(previewFilters),
  });
  const summaryQuery = useReportSummary(reportFilters);
  const yearsQuery = useQuery({ queryKey: ["exports", "financial-years"], queryFn: () => listFinancialYears({ page_size: 100 }) });
  const typesQuery = useQuery({ queryKey: ["exports", "process-types"], queryFn: () => listProcessTypes({ page_size: 100 }) });
  const ownersQuery = useQuery({ queryKey: ["exports", "process-owners"], queryFn: () => listProcessOwners({ page_size: 100 }) });

  const exportEventsCsvMutation = useExportEventsCsv();
  const exportEventsXlsxMutation = useExportEventsXlsx();
  const exportEventsPdfMutation = useExportEventsPdf();
  const exportUpcomingMutation = useExportUpcomingCsv();
  const exportOverdueMutation = useExportOverdueCsv();
  const exportSummaryItemsCsvMutation = useExportSummaryItemsCsv();
  const exportSummaryItemsXlsxMutation = useExportSummaryItemsXlsx();

  const exportActions = [
    { label: "Export CSV", run: () => exportEventsCsvMutation.mutateAsync(reportFilters) },
    { label: "Export Excel", run: () => exportEventsXlsxMutation.mutateAsync(reportFilters) },
    { label: "Export PDF", run: () => exportEventsPdfMutation.mutateAsync(reportFilters) },
    { label: "Upcoming CSV", run: () => exportUpcomingMutation.mutateAsync(reportFilters) },
    { label: "Overdue CSV", run: () => exportOverdueMutation.mutateAsync(reportFilters) },
    { label: "Key processes CSV", run: () => exportSummaryItemsCsvMutation.mutateAsync(reportFilters) },
    { label: "Key processes Excel", run: () => exportSummaryItemsXlsxMutation.mutateAsync(reportFilters) },
  ];

  const isExporting = exportActions.some((_, index) => {
    const mutations = [
      exportEventsCsvMutation,
      exportEventsXlsxMutation,
      exportEventsPdfMutation,
      exportUpcomingMutation,
      exportOverdueMutation,
      exportSummaryItemsCsvMutation,
      exportSummaryItemsXlsxMutation,
    ];
    return mutations[index].isPending;
  });
  const exportDisabled = previewQuery.isLoading || previewQuery.isError || !previewQuery.data;

  const yearOptions = useMemo(
    () => (yearsQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [yearsQuery.data],
  );
  const typeOptions = useMemo(
    () => (typesQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [typesQuery.data],
  );
  const ownerOptions = useMemo(
    () => (ownersQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [ownersQuery.data],
  );
  const rows = previewQuery.data?.items ?? [];

  const columns = useMemo(
    () => [
      {
        header: "Process",
        render: (row: CalendarEvent) => (
          <div>
            <p className="font-medium text-slate-900">{row.title}</p>
            {row.description ? <p className="mt-1 line-clamp-2 text-xs text-slate-500">{row.description}</p> : null}
          </div>
        ),
      },
      {
        header: "Dates",
        render: (row: CalendarEvent) =>
          row.is_unallocated
            ? row.unallocated_window || "Unknown date"
            : row.end_date && row.end_date !== row.start_date
              ? `${formatDate(row.start_date)} to ${formatDate(row.end_date)}`
              : formatDate(row.start_date),
        className: "whitespace-nowrap",
      },
      {
        header: "Financial Year",
        render: (row: CalendarEvent) => row.financial_year_name,
        className: "whitespace-nowrap",
      },
      {
        header: "Type",
        render: (row: CalendarEvent) => row.process_type_name,
      },
      {
        header: "Owner",
        render: (row: CalendarEvent) => row.process_owner_name,
      },
    ],
    [],
  );

  function updateParam(name: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(name, value);
    } else {
      next.delete(name);
    }
    next.set("page", "1");
    setSearchParams(next);
  }

  function updatePage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
  }

  function resetFilters() {
    setSearchParams(new URLSearchParams({ page: "1" }));
  }

  return (
    <AppShell>
      <PageContainer
        title="Exports"
        description="Review the filtered process data first, then generate the export you need."
      >
        <div className="space-y-6">
          <PageCard className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-treasury-700">Filters</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-950">Prepare your export set</h2>
              </div>
              <Button variant="ghost" onClick={resetFilters}>
                Reset all
              </Button>
            </div>
            <div className="space-y-4 px-5 pb-5 pt-4">
              <SearchBar
                label="Search processes"
                placeholder="Search title, description, owner, or type"
                value={filters.q}
                onChange={(value) => updateParam("q", value)}
                onClear={() => updateParam("q", "")}
              />
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                <Select
                  label="Financial year"
                  placeholder="All financial years"
                  options={yearOptions}
                  value={filters.financial_year}
                  onChange={(event) => updateParam("financial_year", event.target.value)}
                />
                <Select
                  label="Process type"
                  placeholder="All process types"
                  options={typeOptions}
                  value={filters.process_type}
                  onChange={(event) => updateParam("process_type", event.target.value)}
                />
                <Select
                  label="Process owner"
                  placeholder="All process owners"
                  options={ownerOptions}
                  value={filters.process_owner}
                  onChange={(event) => updateParam("process_owner", event.target.value)}
                />
                <Select
                  label="Process category"
                  placeholder="All categories"
                  options={[
                    { label: "Internal", value: "internal" },
                    { label: "External", value: "external" },
                  ]}
                  value={filters.process_category}
                  onChange={(event) => updateParam("process_category", event.target.value)}
                />
                <Select
                  label="Key process"
                  placeholder="All processes"
                  options={[
                    { label: "View key processes", value: "true" },
                    { label: "Exclude key-process filter", value: "" },
                  ]}
                  value={filters.summary_item}
                  onChange={(event) => updateParam("summary_item", event.target.value)}
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Input
                  type="date"
                  label="Start date from"
                  value={filters.start_date_after}
                  onChange={(event) => updateParam("start_date_after", event.target.value)}
                />
                <Input
                  type="date"
                  label="Start date to"
                  value={filters.start_date_before}
                  onChange={(event) => updateParam("start_date_before", event.target.value)}
                />
              </div>
            </div>
          </PageCard>

          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
            <SummaryCard label="Total processes" value={summaryQuery.data?.total_events} />
            <SummaryCard label="Draft" value={summaryQuery.data?.draft_count} />
            <SummaryCard label="Active" value={summaryQuery.data?.active_count} />
            <SummaryCard label="Completed" value={summaryQuery.data?.completed_count} />
            <SummaryCard label="Overdue" value={summaryQuery.data?.overdue_count} />
            <SummaryCard label="Upcoming" value={summaryQuery.data?.upcoming_count} />
          </div>

          <PageCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-treasury-700">Preview</p>
                <h2 className="mt-1 text-xl font-semibold text-slate-950">Matching process data</h2>
                {previewQuery.data ? (
                  <p className="mt-1 text-sm text-slate-500">
                    Showing {rows.length} of {previewQuery.data.total} matching processes.
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-4">
              {previewQuery.isLoading ? <LoadingState message="Loading export preview..." /> : null}
              {previewQuery.isError ? (
                <ErrorState message={getErrorMessage(previewQuery.error, "The export preview could not be loaded.")} onRetry={() => previewQuery.refetch()} />
              ) : null}
              {!previewQuery.isLoading && !previewQuery.isError ? (
                <>
                  <DataTable
                    data={rows}
                    rowKey={(row) => row.id}
                    columns={columns}
                    emptyState={
                      <div className="rounded-3xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500">
                        No processes matched the selected filters.
                      </div>
                    }
                  />
                  <div className="mt-4">
                    <Pagination
                      currentPage={previewQuery.data?.page ?? 1}
                      totalCount={previewQuery.data?.total ?? 0}
                      pageSize={previewQuery.data?.page_size ?? 20}
                      onPageChange={updatePage}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </PageCard>

          <PageCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-treasury-700">Export actions</p>
                <h2 className="mt-1 text-xl font-semibold text-slate-950">Generate files</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Export buttons stay disabled until the preview data is ready.
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {exportActions.map((action) => (
                <Button
                  key={action.label}
                  variant="ghost"
                  disabled={exportDisabled || isExporting}
                  onClick={() => void action.run()}
                >
                  {isExporting ? "Exporting..." : action.label}
                </Button>
              ))}
            </div>
          </PageCard>
        </div>
      </PageContainer>
    </AppShell>
  );
}

function SummaryCard({ label, value }: { label: string; value?: number }) {
  return (
    <PageCard className="p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-slate-950">{value ?? "-"}</p>
    </PageCard>
  );
}
