import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CalendarEventSummary } from "../../features/calendar/types";
import { createEvent, deleteEvent, updateEvent, type CalendarEventPayload } from "../../features/events/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { getStoredUser } from "../../lib/auth";
import { formatDate, getErrorMessage, hasRole } from "../../lib/utils";
import type { FinancialYear } from "../../types";
import EventForm from "../forms/EventForm";
import Button from "../ui/Button";
import LoadingState from "../ui/LoadingState";
import Modal from "../ui/Modal";

interface EventDetailModalProps {
  event: Partial<CalendarEventSummary> | null;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialDate?: string;
}

function findFinancialYearForDate(financialYears: FinancialYear[], date?: string | null): number {
  if (!date) {
    return financialYears.find((financialYear) => financialYear.is_active)?.id ?? financialYears[0]?.id ?? 0;
  }
  return (
    financialYears.find((financialYear) => financialYear.start_date <= date && financialYear.end_date >= date)?.id ??
    financialYears.find((financialYear) => financialYear.is_active)?.id ??
    financialYears[0]?.id ??
    0
  );
}

export default function EventDetailModal({
  event,
  open,
  onClose,
  onSuccess,
  initialDate,
}: EventDetailModalProps) {
  const user = getStoredUser();
  const queryClient = useQueryClient();
  const isAnonymous = !user;
  const isPublicView = isAnonymous || user?.role === "VIEWER";
  const canManageProcesses = hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);
  const isCreate = !event?.id;
  const canManageSelectedProcess = canManageProcesses && (isCreate || Boolean(event?.can_manage));
  const canUsePastDates = hasRole(user?.role, ["SUPER_ADMIN"]);
  const [isEditing, setIsEditing] = useState(isCreate);

  useEffect(() => {
    if (open) {
      setIsEditing(!event?.id);
    }
  }, [event?.id, open]);

  const yearsQuery = useQuery({
    queryKey: ["calendar-event-form", "financial-years"],
    queryFn: () => listFinancialYears({ page_size: 100 }),
    enabled: open,
  });
  const typesQuery = useQuery({
    queryKey: ["calendar-event-form", "process-types"],
    queryFn: () => listProcessTypes({ page_size: 100 }),
    enabled: open,
  });
  const ownersQuery = useQuery({
    queryKey: ["calendar-event-form", "process-owners"],
    queryFn: () => listProcessOwners({ page_size: 100 }),
    enabled: open && canManageProcesses,
  });
  const yearOptions = useMemo(
    () => (yearsQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [yearsQuery.data],
  );
  const typeOptions = useMemo(
    () =>
      (typesQuery.data?.items ?? [])
        .filter((item) => user?.role !== "PROCESS_ADMIN" || user.assigned_process_types.includes(item.id))
        .map((item) => ({ label: item.name, value: item.id })),
    [typesQuery.data, user?.assigned_process_types, user?.role],
  );
  const ownerOptions = useMemo(
    () => (ownersQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })),
    [ownersQuery.data],
  );

  const selectedDate = event?.start_date ?? initialDate ?? "";
  const initialValues = useMemo<Partial<CalendarEventPayload>>(
    () => ({
      title: event?.title ?? "",
      description: event?.description ?? "",
      process_category: event?.process_category ?? "internal",
      start_date: event?.is_unallocated ? null : selectedDate || null,
      end_date: event?.is_unallocated ? null : ((event?.end_date ?? selectedDate) || null),
      is_unallocated: event?.is_unallocated ?? false,
      unallocated_window: event?.unallocated_window ?? "",
      summary_item: event?.summary_item ?? false,
      all_day: event?.all_day ?? true,
      financial_year: event?.financial_year ?? findFinancialYearForDate(yearsQuery.data?.items ?? [], selectedDate),
      process_type: event?.process_type ?? 0,
      process_owner: event?.process_owner ?? 0,
      status: event?.status ?? "active",
    }),
    [event, selectedDate, yearsQuery.data],
  );

  const saveMutation = useMutation({
    mutationFn: (values: CalendarEventPayload) => (event?.id ? updateEvent(event.id, values) : createEvent(values)),
    meta: {
      successMessage: "Process saved successfully.",
      errorMessage: "Unable to save the process.",
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["calendar"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
      onSuccess();
      onClose();
      setIsEditing(true);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteEvent,
    meta: {
      successMessage: "Process deleted successfully.",
      errorMessage: "Unable to delete the process.",
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["calendar"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
      onSuccess();
      onClose();
      setIsEditing(true);
    },
  });

  function handleClose() {
    saveMutation.reset();
    deleteMutation.reset();
    setIsEditing(isCreate);
    onClose();
  }

  const dependenciesLoading = yearsQuery.isLoading || typesQuery.isLoading || (canManageProcesses && ownersQuery.isLoading);
  const dependenciesError = yearsQuery.isError || typesQuery.isError || (canManageProcesses && ownersQuery.isError);

  return (
    <Modal
      open={open}
      title={isCreate ? "Create Process" : isEditing ? "Edit Process" : "Process details"}
      description=""
      onClose={handleClose}
    >
      {dependenciesLoading ? <LoadingState message="Loading process form..." /> : null}
      {dependenciesError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Process form data could not be loaded.
        </div>
      ) : null}
      {!dependenciesLoading && !dependenciesError && isEditing && canManageSelectedProcess ? (
        <EventForm
          financialYearOptions={yearOptions}
          processTypeOptions={typeOptions}
          processOwnerOptions={ownerOptions}
          initialValues={initialValues}
          isSubmitting={saveMutation.isPending}
          submitError={saveMutation.isError ? getErrorMessage(saveMutation.error, "Unable to save the process.") : undefined}
          allowPastDates={canUsePastDates}
          onCancel={handleClose}
          onSubmit={async (values) => {
            await saveMutation.mutateAsync(values);
          }}
        />
      ) : null}
      {!dependenciesLoading && !dependenciesError && (!isEditing || !canManageSelectedProcess) ? (
        <div className="space-y-6 pt-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label>Title</Label>
              <Value text={event?.title || "-"} />
            </div>
            <div className="md:col-span-2">
              <Label>Description</Label>
              <Value text={event?.description || "No description provided."} />
            </div>
            <div>
              <Label>Dates</Label>
              <Value text={event?.is_unallocated ? event.unallocated_window || "Unallocated" : formatDate(event?.start_date)} />
            </div>
            <div>
              <Label>Financial Year</Label>
              <Value text={event?.financial_year_name || "-"} />
            </div>
            <div>
              <Label>Process Type</Label>
              <Value text={event?.process_type_name || "-"} />
            </div>
            {!isPublicView ? (
              <>
                <div>
                  <Label>Process Owner</Label>
                  <Value text={event?.process_owner_name || "-"} />
                </div>
              </>
            ) : null}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-2">
            <div>
              {event?.id && canManageSelectedProcess ? (
                <Button
                  variant="danger"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    const eventId = event.id;
                    if (!eventId) return;
                    if (window.confirm(`Delete ${event.title}?`)) {
                      void deleteMutation.mutateAsync(eventId);
                    }
                  }}
                >
                  {deleteMutation.isPending ? "Deleting..." : "Delete"}
                </Button>
              ) : null}
            </div>
            <div className="flex gap-3">
              <Button variant="ghost" onClick={handleClose}>
                Close
              </Button>
              {canManageSelectedProcess ? <Button onClick={() => setIsEditing(true)}>Edit</Button> : null}
            </div>
          </div>
          {!isCreate && canManageProcesses && !event?.can_manage ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              You can view this process, but you can only edit or delete processes assigned to your process types.
            </div>
          ) : null}
          {deleteMutation.isError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {getErrorMessage(deleteMutation.error, "Unable to delete the process.")}
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-sm font-bold text-treasury-800">{children}</p>;
}

function Value({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-900">
      {text}
    </div>
  );
}
