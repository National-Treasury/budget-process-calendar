import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import BulkActionToolbar from "../../components/bulk/BulkActionToolbar";
import CrudPage from "../../components/crud/CrudPage";
import EventHistoryTimeline from "../../components/events/EventHistoryTimeline";
import SearchBar from "../../components/events/SearchBar";
import EventForm from "../../components/forms/EventForm";
import AppShell from "../../components/layout/AppShell";
import RecurringEventForm from "../../components/recurring/RecurringEventForm";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import PageCard from "../../components/ui/PageCard";
import ExportButtonGroup from "../../components/reports/ExportButtonGroup";
import Select from "../../components/ui/Select";
import Pagination from "../../components/ui/Pagination";
import {
  bulkDeleteEvents,
  bulkShiftDates,
  bulkUpdateFields,
  createEvent,
  deleteEvent,
  duplicateEvent,
  searchEvents,
  updateEvent,
} from "../../features/events/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { getNotificationPreferences } from "../../features/notification-preferences/api";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { createRecurringEvent, deleteRecurringEvent, listRecurringEvents } from "../../features/recurring/api";
import { getStoredUser } from "../../lib/auth";
import { formatDate, getErrorMessage, hasRole } from "../../lib/utils";
import type { CalendarEvent, RecurringEvent } from "../../types";
import type { EventSearchParams } from "../../features/events/api";

type EventOrdering = NonNullable<EventSearchParams["ordering"]>;

function getEventRestrictionReason(event: CalendarEvent, canOverrideWorkflow: boolean) {
  if (event.financial_year_archived) {
    return "This event belongs to an archived financial year.";
  }
  if (event.financial_year_locked) {
    return "This event belongs to a locked financial year.";
  }
  if (!canOverrideWorkflow && (event.status === "completed" || event.status === "cancelled")) {
    return "Only administrators can edit completed or cancelled events.";
  }
  return null;
}

export default function EventsPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canEditEvents = hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);
  const canDelete = hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);
  const canOverrideWorkflow = hasRole(user?.role, ["SUPER_ADMIN"]);
  const [open, setOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [historyEvent, setHistoryEvent] = useState<CalendarEvent | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [financialYearFilter, setFinancialYearFilter] = useState("");
  const [processTypeFilter, setProcessTypeFilter] = useState("");
  const [processOwnerFilter, setProcessOwnerFilter] = useState("");
  const [startDateAfterFilter, setStartDateAfterFilter] = useState("");
  const [startDateBeforeFilter, setStartDateBeforeFilter] = useState("");
  const [ordering, setOrdering] = useState<EventOrdering>("start_date");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter, financialYearFilter, processTypeFilter, processOwnerFilter, startDateAfterFilter, startDateBeforeFilter, ordering]);

  const reportFilters = useMemo(
    () => ({
      q: deferredSearch || undefined,
      status: statusFilter || undefined,
      financial_year: financialYearFilter || undefined,
      process_type: processTypeFilter || undefined,
      process_owner: processOwnerFilter || undefined,
      start_date_after: startDateAfterFilter || undefined,
      start_date_before: startDateBeforeFilter || undefined,
      ordering,
    }),
    [
      deferredSearch,
      financialYearFilter,
      processOwnerFilter,
      processTypeFilter,
      startDateAfterFilter,
      startDateBeforeFilter,
      statusFilter,
      ordering,
    ],
  );

  function toggleOrdering(field: EventOrdering) {
    setOrdering((current) => (current === field ? (`-${field}` as EventOrdering) : field));
  }

  function sortableHeader(label: string, field: EventOrdering) {
    const descendingField = `-${field}` as EventOrdering;
    const isActive = ordering === field || ordering === descendingField;
    const direction = ordering === descendingField ? "desc" : "asc";
    const SortIcon = !isActive ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown;

    return (
      <button
        type="button"
        className="inline-flex items-center gap-2 text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 transition hover:text-orange-700"
        onClick={() => toggleOrdering(field)}
        aria-label={`Sort by ${label} ${isActive && direction === "asc" ? "descending" : "ascending"}`}
      >
        <span>{label}</span>
        <SortIcon aria-hidden="true" className={`h-3.5 w-3.5 ${isActive ? "text-orange-700" : "text-slate-400"}`} />
      </button>
    );
  }

  const eventsQuery = useQuery({
    queryKey: [
      "events",
      deferredSearch,
      statusFilter,
      financialYearFilter,
      processTypeFilter,
      processOwnerFilter,
      startDateAfterFilter,
      startDateBeforeFilter,
      "allocated",
      ordering,
      page,
    ],
    queryFn: () =>
      searchEvents({
        q: deferredSearch || undefined,
        status: statusFilter || undefined,
        financial_year: financialYearFilter || undefined,
        process_type: processTypeFilter || undefined,
        process_owner: processOwnerFilter || undefined,
        start_date_after: startDateAfterFilter || undefined,
        start_date_before: startDateBeforeFilter || undefined,
        is_unallocated: false,
        ordering,
        page,
        page_size: 10,
      }),
  });
  const recurringQuery = useQuery({ queryKey: ["recurring-events"], queryFn: listRecurringEvents });
  const notificationPreferencesQuery = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: getNotificationPreferences,
    enabled: canEditEvents,
  });
  const yearsQuery = useQuery({ queryKey: ["event-form", "financial-years"], queryFn: () => listFinancialYears({ page_size: 100 }) });
  const typesQuery = useQuery({ queryKey: ["event-form", "process-types"], queryFn: () => listProcessTypes({ page_size: 100 }) });
  const ownersQuery = useQuery({ queryKey: ["event-form", "process-owners"], queryFn: () => listProcessOwners({ page_size: 100 }) });

  const mutation = useMutation({
    mutationFn: async (values: Parameters<typeof createEvent>[0]) => (editing ? updateEvent(editing.id, values) : createEvent(values)),
    meta: {
      successMessage: "Event saved successfully.",
      errorMessage: "Unable to save the event.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      setOpen(false);
      setEditing(null);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteEvent,
    meta: {
      successMessage: "Event deleted successfully.",
      errorMessage: "Unable to delete the event.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedIds([]);
    },
  });
  const duplicateMutation = useMutation({
    mutationFn: duplicateEvent,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
  const bulkDeleteMutation = useMutation({
    mutationFn: bulkDeleteEvents,
    meta: {
      successMessage: "Selected events deleted successfully.",
      errorMessage: "Unable to delete selected events.",
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedIds([]);
      setBulkFeedback(`Deleted ${result.deleted_count} event(s). Rejected ${result.rejected_count} event(s).`);
    },
  });
  const bulkShiftMutation = useMutation({
    mutationFn: ({ event_ids, shift_days }: { event_ids: number[]; shift_days: number }) => bulkShiftDates(event_ids, shift_days),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedIds([]);
      setBulkFeedback(`Shifted ${result.updated_count} event(s). Rejected ${result.rejected_count} event(s).`);
    },
  });
  const bulkUpdateFieldsMutation = useMutation({
    mutationFn: ({
      event_ids,
      updates,
    }: {
      event_ids: number[];
      updates: Partial<{ process_owner: number; process_type: number; reminder_days: number; status: string }>;
    }) => bulkUpdateFields(event_ids, updates),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedIds([]);
      setBulkFeedback(`Updated ${result.updated_count} event(s). Rejected ${result.rejected_count} event(s).`);
      setBulkStatus("");
    },
  });
  const recurringMutation = useMutation({
    mutationFn: createRecurringEvent,
    meta: {
      successMessage: "Recurring rule created successfully.",
      errorMessage: "Unable to create the recurring rule.",
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: ["recurring-events"] }),
      ]);
      setRecurringOpen(false);
    },
  });
  const deleteRecurringMutation = useMutation({
    mutationFn: deleteRecurringEvent,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: ["recurring-events"] }),
      ]);
    },
  });

  const events = eventsQuery.data?.items ?? [];

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => events.some((event) => event.id === id)));
  }, [events]);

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
  const recurringRules = recurringQuery.data ?? [];
  const recurringRulesByBaseEvent = useMemo(
    () =>
      recurringRules.reduce<Record<number, RecurringEvent>>((accumulator, rule) => {
        accumulator[rule.base_event] = rule;
        return accumulator;
      }, {}),
    [recurringRules],
  );
  const recurringBaseEvents = useMemo(
    () =>
      events.filter(
        (event) => !event.is_unallocated && !!event.start_date && !event.recurring_event && !recurringRulesByBaseEvent[event.id],
      ),
    [events, recurringRulesByBaseEvent],
  );
  const recurringEventOptions = useMemo(
    () => recurringBaseEvents.map((event) => ({ label: event.title, value: event.id })),
    [recurringBaseEvents],
  );
  const allSelected = events.length > 0 && selectedIds.length === events.length;
  const hasActiveFilters = Boolean(
    search || statusFilter || financialYearFilter || processTypeFilter || processOwnerFilter || startDateAfterFilter || startDateBeforeFilter,
  );
  const activeFilterPills = useMemo(() => {
    const pills: string[] = [];
    if (search) {
      pills.push(`Search: ${search}`);
    }
    if (statusFilter) {
      const statusLabel = {
        draft: "Draft",
        active: "Active",
        completed: "Completed",
        cancelled: "Cancelled",
      }[statusFilter] ?? statusFilter;
      pills.push(`Status: ${statusLabel}`);
    }
    if (financialYearFilter) {
      const yearLabel = yearOptions.find((option) => String(option.value) === financialYearFilter)?.label ?? financialYearFilter;
      pills.push(`Year: ${yearLabel}`);
    }
    if (processTypeFilter) {
      const typeLabel = typeOptions.find((option) => String(option.value) === processTypeFilter)?.label ?? processTypeFilter;
      pills.push(`Type: ${typeLabel}`);
    }
    if (processOwnerFilter) {
      const ownerLabel = ownerOptions.find((option) => String(option.value) === processOwnerFilter)?.label ?? processOwnerFilter;
      pills.push(`Owner: ${ownerLabel}`);
    }
    if (startDateAfterFilter) {
      pills.push(`From: ${startDateAfterFilter}`);
    }
    if (startDateBeforeFilter) {
      pills.push(`To: ${startDateBeforeFilter}`);
    }
    return pills;
  }, [
    financialYearFilter,
    ownerOptions,
    processOwnerFilter,
    processTypeFilter,
    search,
    startDateAfterFilter,
    startDateBeforeFilter,
    statusFilter,
    typeOptions,
    yearOptions,
  ]);

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setFinancialYearFilter("");
    setProcessTypeFilter("");
    setProcessOwnerFilter("");
    setStartDateAfterFilter("");
    setStartDateBeforeFilter("");
  }

  const columns = useMemo(
    () => [
      ...(canEditEvents
        ? [
          {
            header: (
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => setSelectedIds(allSelected ? [] : events.map((event) => event.id))}
                  aria-label="Select all events"
                  className="h-4 w-4 rounded border-slate-300"
                />
              </div>
            ),
            render: (row: CalendarEvent) => (
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(row.id)}
                  onChange={() =>
                    setSelectedIds((current) =>
                      current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id],
                    )
                  }
                  aria-label={`Select ${row.title}`}
                  className="h-4 w-4 rounded border-slate-300"
                />
              </div>
            ),
            className: "w-14",
          },
        ]
        : []),
      {
        header: sortableHeader("Process", "title"),
        render: (row: CalendarEvent) => {
          const restrictionReason = getEventRestrictionReason(row, canOverrideWorkflow);
          const canOpenFromTitle = canEditEvents && !restrictionReason;
          return (
            <div className="space-y-2">
              {canOpenFromTitle ? (
                <button
                  type="button"
                  className="text-left font-medium text-slate-900 underline decoration-orange-300 underline-offset-4 transition hover:text-orange-700"
                  onClick={() => {
                    mutation.reset();
                    setEditing(row);
                    setOpen(true);
                  }}
                >
                  {row.title}
                </button>
              ) : (
                <p className="font-medium text-slate-900">{row.title}</p>
              )}
              {canEditEvents && restrictionReason ? <p className="text-xs text-amber-700">{restrictionReason}</p> : null}
            </div>
          );
        },
      },
      {
        header: sortableHeader("Summary Item", "summary_item"),
        render: (row: CalendarEvent) => (row.summary_item ? <Badge tone="warning">Yes</Badge> : <span className="text-slate-400">No</span>),
      },
      {
        header: sortableHeader("Dates", "start_date"),
        render: (row: CalendarEvent) => {
          if (row.is_unallocated) {
            return row.unallocated_window ? `Unallocated: ${row.unallocated_window}` : "Unallocated";
          }
          const start = formatDate(row.start_date);
          if (!row.end_date) {
            return start;
          }
          return `${start} to ${formatDate(row.end_date)}`;
        },
      },
      { header: sortableHeader("Process Type", "process_type__name"), render: (row: CalendarEvent) => row.process_type_name },
      { header: sortableHeader("Owner", "process_owner__name"), render: (row: CalendarEvent) => row.process_owner_name },
      {
        header: "Recurrence",
        render: (row: CalendarEvent) =>
          recurringRulesByBaseEvent[row.id] ? (
            <Badge tone="warning">
              {recurringRulesByBaseEvent[row.id].recurrence_type} every {recurringRulesByBaseEvent[row.id].interval}
            </Badge>
          ) : row.recurring_event ? (
            <Badge tone="neutral">Generated instance</Badge>
          ) : (
            <span className="text-slate-400">Single event</span>
          ),
      },
      {
        header: sortableHeader("Reminders", "reminder_days"),
        render: (row: CalendarEvent) => `${row.reminder_days} day(s)`,
      },
      {
        header: sortableHeader("Status", "status"),
        render: (row: CalendarEvent) => (
          <Badge
            tone={
              row.status === "active"
                ? "success"
                : row.status === "draft"
                  ? "warning"
                  : row.status === "cancelled"
                    ? "danger"
                    : "neutral"
            }
          >
            {row.status}
          </Badge>
        ),
      },
      {
        header: "",
        render: (row: CalendarEvent) => {
          const restrictionReason = getEventRestrictionReason(row, canOverrideWorkflow);
          if (!canEditEvents) {
            return (
              <Button variant="ghost" onClick={() => setHistoryEvent(row)}>
                History
              </Button>
            );
          }
          return (
            <div className="space-y-2">
              <div className="flex flex-wrap items-start gap-2">
                <details className="group relative">
                  <summary className="inline-flex cursor-pointer list-none items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                    Actions
                  </summary>
                  <div className="absolute right-0 z-20 mt-2 w-44 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
                    <div className="space-y-1">
                      <button
                        type="button"
                        disabled={!!restrictionReason}
                        className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                        onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          mutation.reset();
                          setEditing(row);
                          setOpen(true);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={duplicateMutation.isPending || !!restrictionReason}
                        className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                        onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          void duplicateMutation.mutateAsync(row.id);
                        }}
                      >
                        {duplicateMutation.isPending ? "Duplicating..." : "Duplicate"}
                      </button>
                      <button
                        type="button"
                        className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100"
                        onClick={(event) => {
                          event.currentTarget.closest("details")?.removeAttribute("open");
                          setHistoryEvent(row);
                        }}
                      >
                        History
                      </button>
                    </div>
                  </div>
                </details>
                {canDelete ? (
                  <Button
                    variant="danger"
                    disabled={!!restrictionReason}
                    onClick={() => {
                      if (window.confirm(`Delete ${row.title}?`)) {
                        void deleteMutation.mutateAsync(row.id);
                      }
                    }}
                  >
                    Delete
                  </Button>
                ) : null}
              </div>
              {restrictionReason ? (
                <p className="text-xs text-amber-700">{restrictionReason}</p>
              ) : null}
            </div>
          );
        },
      },
    ],
    [
      allSelected,
      canDelete,
      canEditEvents,
      canOverrideWorkflow,
      deleteMutation,
      duplicateMutation,
      events,
      mutation,
      ordering,
      recurringRulesByBaseEvent,
      selectedIds,
    ],
  );

  return (
    <AppShell>
      <CrudPage
        title="Events"
        description=""
        action={
          <div className="flex flex-wrap gap-3">
            <ExportButtonGroup filters={reportFilters} />
            {canEditEvents ? (
              <>
                <Button onClick={() => setRecurringOpen(true)}>Create recurring rule</Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    mutation.reset();
                    setEditing(null);
                    setOpen(true);
                  }}
                >
                  Add Process
                </Button>
              </>
            ) : null}
          </div>
        }
        filters={
          <div className="grid gap-4">
            <PageCard className="p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-orange-600">Recurring events</p>
                  <h2 className="mt-2 text-2xl font-semibold text-slate-950">Automate repeat planning processes</h2>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
                    Create a recurring rule from any existing process to generate weekly, monthly, or daily planning
                    instances automatically.
                  </p>
                </div>
                {canEditEvents ? (
                  <Button onClick={() => setRecurringOpen(true)} disabled={!recurringEventOptions.length}>
                    New recurring rule
                  </Button>
                ) : null}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {recurringQuery.isLoading ? <p className="text-sm text-slate-500">Loading recurring rules...</p> : null}
                {recurringQuery.isError ? <p className="text-sm text-rose-600">Recurring rules could not be loaded.</p> : null}
                {!recurringQuery.isLoading && !recurringQuery.isError && !recurringRules.length ? (
                  <div className="rounded-3xl border border-dashed border-slate-300 px-5 py-6 text-sm text-slate-500">
                    No recurring rules have been configured yet.
                  </div>
                ) : null}
                {recurringRules.map((rule) => (
                  <div key={rule.id} className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-semibold text-slate-950">{rule.base_event_title}</p>
                        <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                          {rule.recurrence_type} every {rule.interval}
                        </p>
                      </div>
                      <Badge tone="warning">{rule.generated_instances_count} generated</Badge>
                    </div>
                    <p className="mt-4 text-sm text-slate-600">Runs until {formatDate(rule.end_date)}.</p>
                    {canDelete ? (
                      <Button
                        variant="ghost"
                        className="mt-4"
                        onClick={() => {
                          if (window.confirm(`Delete the recurring rule for ${rule.base_event_title}?`)) {
                            void deleteRecurringMutation.mutateAsync(rule.id);
                          }
                        }}
                      >
                        Remove rule
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </PageCard>

            <PageCard className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-orange-700">Search & filters</p>

                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-700">
                    {activeFilterPills.length} active
                  </span>
                  <Button variant="ghost" disabled={!hasActiveFilters} onClick={clearFilters}>
                    Reset all
                  </Button>
                </div>
              </div>

              <div className="space-y-3 px-5 pb-5 pt-4">
                <div className="grid gap-3">
                  <SearchBar
                    label="Search processes"
                    placeholder="Search title, description, owner, or type"
                    value={search}
                    onChange={setSearch}
                    onClear={() => setSearch("")}
                  />
                </div>

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
                  <Select
                    label="Status"
                    placeholder="All statuses"
                    options={[
                      { label: "Draft", value: "draft" },
                      { label: "Active", value: "active" },
                      { label: "Completed", value: "completed" },
                      { label: "Cancelled", value: "cancelled" },
                    ]}
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  />
                  <Select
                    label="Financial year"
                    placeholder="All financial years"
                    options={yearOptions}
                    value={financialYearFilter}
                    onChange={(event) => setFinancialYearFilter(event.target.value)}
                  />
                  <Select
                    label="Process type"
                    placeholder="All process types"
                    options={typeOptions}
                    value={processTypeFilter}
                    onChange={(event) => setProcessTypeFilter(event.target.value)}
                  />
                  <Select
                    label="Process owner"
                    placeholder="All process owners"
                    options={ownerOptions}
                    value={processOwnerFilter}
                    onChange={(event) => setProcessOwnerFilter(event.target.value)}
                  />
                  <Input
                    type="date"
                    label="Start date from"
                    value={startDateAfterFilter}
                    onChange={(event) => setStartDateAfterFilter(event.target.value)}
                  />
                  <Input
                    type="date"
                    label="Start date to"
                    value={startDateBeforeFilter}
                    onChange={(event) => setStartDateBeforeFilter(event.target.value)}
                  />
                </div>

                {activeFilterPills.length ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeFilterPills.map((pill) => (
                      <span key={pill} className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700">
                        {pill}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </PageCard>
          </div>
        }
        tableToolbar={
          canEditEvents && selectedIds.length ? (
            <BulkActionToolbar
              selectedCount={selectedIds.length}
              statusValue={bulkStatus}
              ownerOptions={ownerOptions}
              typeOptions={typeOptions}
              canDelete={canDelete}
              isApplyingStatus={bulkUpdateFieldsMutation.isPending}
              isApplyingFields={bulkUpdateFieldsMutation.isPending}
              isShifting={bulkShiftMutation.isPending}
              isDeleting={bulkDeleteMutation.isPending}
              onStatusChange={setBulkStatus}
              onApplyStatus={() => void bulkUpdateFieldsMutation.mutateAsync({ event_ids: selectedIds, updates: { status: bulkStatus } })}
              onDelete={() => {
                if (window.confirm(`Delete ${selectedIds.length} selected event(s)?`)) {
                  void bulkDeleteMutation.mutateAsync(selectedIds);
                }
              }}
              onClear={() => setSelectedIds([])}
              onShiftDates={(days) => void bulkShiftMutation.mutateAsync({ event_ids: selectedIds, shift_days: days })}
              onUpdateFields={(updates) => void bulkUpdateFieldsMutation.mutateAsync({ event_ids: selectedIds, updates })}
            />
          ) : undefined
        }
        permissionNote={
          !canEditEvents ? (
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              You have read-only event access.
            </PageCard>
          ) : bulkShiftMutation.isError ||
            bulkUpdateFieldsMutation.isError ||
            bulkDeleteMutation.isError ? (
            <PageCard className="border border-rose-200 bg-rose-50/80 text-sm text-rose-700">
              {getErrorMessage(
                bulkShiftMutation.error ??
                bulkUpdateFieldsMutation.error ??
                bulkDeleteMutation.error,
                "A bulk operation failed. Review workflow restrictions and locked-year controls, then try again.",
              )}
            </PageCard>
          ) : bulkFeedback ? (
            <PageCard className="border border-emerald-200 bg-emerald-50/80 text-sm text-emerald-700">{bulkFeedback}</PageCard>
          ) : undefined
        }
        pagination={
          <Pagination
            currentPage={eventsQuery.data?.page ?? 1}
            totalCount={eventsQuery.data?.total ?? 0}
            pageSize={eventsQuery.data?.page_size ?? 10}
            onPageChange={setPage}
          />
        }
        isLoading={eventsQuery.isLoading}
        isError={eventsQuery.isError}
        onRetry={() => eventsQuery.refetch()}
        data={events}
        rowKey={(row) => row.id}
        rowClassName={(row) => (selectedIds.includes(row.id) ? "ring-2 ring-orange-200" : undefined)}
        columns={columns}
        emptyTitle="No processes yet"
        emptyDescription="Create milestones for hearings, submissions, reviews, and publication deadlines."
        modalOpen={open}
        modalTitle={editing ? "Edit Process" : "Create Process"}
        modalDescription=""
        onCloseModal={() => {
          mutation.reset();
          setOpen(false);
          setEditing(null);
        }}
        modalContent={
          <EventForm
            financialYearOptions={yearOptions}
            processTypeOptions={typeOptions}
            processOwnerOptions={ownerOptions}
            initialValues={
              editing
                ? {
                  title: editing.title,
                  description: editing.description,
                  start_date: editing.start_date ?? "",
                  end_date: editing.end_date,
                  is_unallocated: editing.is_unallocated,
                  unallocated_window: editing.unallocated_window,
                  summary_item: editing.summary_item,
                  all_day: editing.all_day,
                  financial_year: editing.financial_year,
                  process_type: editing.process_type,
                  process_owner: editing.process_owner,
                  reminder_days: editing.reminder_days,
                  reminder_priority: editing.reminder_priority,
                  status: editing.status,
                }
                : {
                  title: "",
                  description: "",
                  start_date: "",
                  end_date: null,
                  is_unallocated: false,
                  unallocated_window: "",
                  summary_item: false,
                  all_day: true,
                  financial_year: Number(financialYearFilter || yearOptions[0]?.value || 0),
                  process_type: 0,
                  process_owner: 0,
                  reminder_days: notificationPreferencesQuery.data?.reminder_days_default ?? 3,
                  reminder_priority: "standard",
                  status: "active",
                }
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the event.") : undefined}
            onCancel={() => {
              mutation.reset();
              setOpen(false);
              setEditing(null);
            }}
            onSubmit={async (values) => {
              await mutation.mutateAsync(values);
            }}
          />
        }
      />

      <Modal
        open={recurringOpen}
        title="Create recurring rule"
        description="Use an existing milestone as the template and generate future instances at a daily, weekly, or monthly interval."
        onClose={() => {
          recurringMutation.reset();
          setRecurringOpen(false);
        }}
      >
        <RecurringEventForm
          eventOptions={recurringEventOptions}
          events={recurringBaseEvents}
          isSubmitting={recurringMutation.isPending}
          submitError={recurringMutation.isError ? getErrorMessage(recurringMutation.error, "Unable to create the recurring rule.") : undefined}
          onCancel={() => {
            recurringMutation.reset();
            setRecurringOpen(false);
          }}
          onSubmit={async (values) => {
            await recurringMutation.mutateAsync(values);
          }}
        />
      </Modal>

      <Modal
        open={!!historyEvent}
        title={historyEvent ? `Event History · ${historyEvent.title}` : "Event History"}
        description="Field-level updates are logged automatically to provide a complete change timeline."
        onClose={() => setHistoryEvent(null)}
      >
        {historyEvent ? <EventHistoryTimeline eventId={historyEvent.id} /> : null}
      </Modal>
    </AppShell>
  );
}
