import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import CrudPage from "../../components/crud/CrudPage";
import SearchBar from "../../components/events/SearchBar";
import EventForm from "../../components/forms/EventForm";
import AppShell from "../../components/layout/AppShell";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageCard from "../../components/ui/PageCard";
import Select from "../../components/ui/Select";
import Pagination from "../../components/ui/Pagination";
import { createEvent, deleteEvent, searchEvents, updateEvent } from "../../features/events/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { getNotificationPreferences } from "../../features/notification-preferences/api";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage, hasRole } from "../../lib/utils";
import type { CalendarEvent } from "../../types";

export default function UnallocatedEventsPage() {
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const canEditEvents = hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);
  const canDelete = hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [financialYearFilter, setFinancialYearFilter] = useState("");
  const [processTypeFilter, setProcessTypeFilter] = useState("");
  const [processOwnerFilter, setProcessOwnerFilter] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter, financialYearFilter, processTypeFilter, processOwnerFilter]);

  const eventsQuery = useQuery({
    queryKey: ["events", "unallocated", deferredSearch, statusFilter, financialYearFilter, processTypeFilter, processOwnerFilter, page],
    queryFn: () =>
      searchEvents({
        q: deferredSearch || undefined,
        status: statusFilter || undefined,
        financial_year: financialYearFilter || undefined,
        process_type: processTypeFilter || undefined,
        process_owner: processOwnerFilter || undefined,
        is_unallocated: true,
        ordering: "title",
        page,
        page_size: 10,
      }),
  });

  const yearsQuery = useQuery({ queryKey: ["event-form", "financial-years"], queryFn: () => listFinancialYears({ page_size: 100 }) });
  const typesQuery = useQuery({ queryKey: ["event-form", "process-types"], queryFn: () => listProcessTypes({ page_size: 100 }) });
  const ownersQuery = useQuery({ queryKey: ["event-form", "process-owners"], queryFn: () => listProcessOwners({ page_size: 100 }) });
  const notificationPreferencesQuery = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: getNotificationPreferences,
    enabled: canEditEvents,
  });

  const mutation = useMutation({
    mutationFn: async (values: Parameters<typeof createEvent>[0]) => (editing ? updateEvent(editing.id, values) : createEvent(values)),
    meta: {
      successMessage: "Unallocated event saved successfully.",
      errorMessage: "Unable to save the unallocated event.",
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
      successMessage: "Unallocated event deleted successfully.",
      errorMessage: "Unable to delete the unallocated event.",
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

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

  const events = eventsQuery.data?.items ?? [];

  const columns = useMemo(
    () => [
      {
        header: "Event",
        render: (row: CalendarEvent) => (
          <div>
            <p className="font-medium text-slate-900">{row.title}</p>
            {row.unallocated_window ? <p className="text-xs font-medium text-orange-700">{row.unallocated_window}</p> : null}
            <p className="text-xs text-slate-500">{row.description || "No description"}</p>
          </div>
        ),
      },
      { header: "Process Type", render: (row: CalendarEvent) => row.process_type_name },
      { header: "Owner", render: (row: CalendarEvent) => row.process_owner_name },
      {
        header: "Status",
        render: (row: CalendarEvent) => (
          <Badge tone={row.status === "active" ? "success" : row.status === "draft" ? "warning" : "neutral"}>{row.status}</Badge>
        ),
      },
      {
        header: "Actions",
        render: (row: CalendarEvent) =>
          canEditEvents ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  mutation.reset();
                  setEditing(row);
                  setOpen(true);
                }}
              >
                Schedule
              </Button>
              {canDelete ? (
                <Button
                  variant="danger"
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
          ) : (
            <span className="text-slate-400">View only</span>
          ),
      },
    ],
    [canDelete, canEditEvents, deleteMutation, mutation],
  );

  return (
    <AppShell>
      <CrudPage
        title="Unallocated Events"
        description=""
        action={
          canEditEvents ? (
            <Button
              onClick={() => {
                mutation.reset();
                setEditing(null);
                setOpen(true);
              }}
            >
              Add unallocated event
            </Button>
          ) : undefined
        }
        filters={
          <PageCard className="grid gap-4 md:grid-cols-5">
            <SearchBar
              label="Search"
              placeholder="Search title, description, owner, or type"
              value={search}
              onChange={setSearch}
              onClear={() => setSearch("")}
            />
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
          </PageCard>
        }
        permissionNote={
          !canEditEvents ? (
            <PageCard className="border-dashed border-slate-300 bg-slate-50/90 text-sm text-slate-600">
              You have read-only access.
            </PageCard>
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
        columns={columns}
        emptyTitle="No unallocated events"
        emptyDescription="Create an unallocated event when milestones are known but scheduling dates are still pending."
        modalOpen={open}
        modalTitle={editing ? "Schedule unallocated event" : "Create unallocated event"}
        modalDescription="You can save this without dates, then schedule it later once dates are confirmed."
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
                    is_unallocated: true,
                    unallocated_window: "",
                    summary_item: false,
                    all_day: true,
                    financial_year: Number(financialYearFilter || yearOptions[0]?.value || 0),
                    process_type: 0,
                    process_owner: 0,
                    reminder_days: notificationPreferencesQuery.data?.reminder_days_default ?? 3,
                    reminder_priority: "standard",
                    status: "draft",
                  }
            }
            isSubmitting={mutation.isPending}
            submitError={mutation.isError ? getErrorMessage(mutation.error, "Unable to save the unallocated event.") : undefined}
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
    </AppShell>
  );
}
