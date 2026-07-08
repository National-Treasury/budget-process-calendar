import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNotificationPreferences, useUpdateNotificationPreferences } from "../../features/notifications/hooks";
import { listProcessTypes } from "../../features/process-types/api";
import { getStoredUser } from "../../lib/auth";
import type { NotificationPreferences } from "../../types";
import { getErrorMessage, hasRole } from "../../lib/utils";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import ErrorState from "../ui/ErrorState";
import Input from "../ui/Input";
import LoadingState from "../ui/LoadingState";
import PageCard from "../ui/PageCard";

function normalizeTimeValue(value: string) {
  return value ? value : null;
}

function filterScopedProcessTypeIds(processTypeIds: number[], allowedProcessTypeIds: Set<number>) {
  return processTypeIds.filter((processTypeId) => allowedProcessTypeIds.has(processTypeId));
}

export default function NotificationPreferencesPanel() {
  const [user] = useState(() => getStoredUser());
  const canViewAllProcessTypes = hasRole(user?.role, ["SUPER_ADMIN", "CALENDAR_ADMIN"]);
  const preferencesQuery = useNotificationPreferences();
  const processTypesQuery = useQuery({
    queryKey: ["notification-preferences", "process-types"],
    queryFn: () => listProcessTypes({ page_size: 100 }),
  });
  const updateMutation = useUpdateNotificationPreferences();
  const [formState, setFormState] = useState<NotificationPreferences | null>(null);
  const [reminderDaysInput, setReminderDaysInput] = useState("0");
  const allowedProcessTypeIds = useMemo(() => new Set(user?.assigned_process_types ?? []), [user?.assigned_process_types]);

  useEffect(() => {
    if (preferencesQuery.data) {
      const nextProcessTypeIds = canViewAllProcessTypes
        ? preferencesQuery.data.process_types
        : filterScopedProcessTypeIds(preferencesQuery.data.process_types, allowedProcessTypeIds);
      setFormState({ ...preferencesQuery.data, process_types: nextProcessTypeIds });
      setReminderDaysInput(String(preferencesQuery.data.reminder_days_default));
    }
  }, [allowedProcessTypeIds, canViewAllProcessTypes, preferencesQuery.data]);

  if (preferencesQuery.isLoading || processTypesQuery.isLoading || !formState) {
    return <LoadingState message="Loading notification preferences..." />;
  }

  if (preferencesQuery.isError || processTypesQuery.isError) {
    return (
      <ErrorState
        message={getErrorMessage(preferencesQuery.error ?? processTypesQuery.error, "Notification preferences could not be loaded.")}
        onRetry={() => {
          void preferencesQuery.refetch();
          void processTypesQuery.refetch();
        }}
      />
    );
  }

  const currentForm = formState;
  const processTypes = (processTypesQuery.data?.items ?? []).filter((processType) => (
    processType.is_active && (canViewAllProcessTypes || allowedProcessTypeIds.has(processType.id))
  ));

  function toggleProcessType(processTypeId: number, checked: boolean) {
    setFormState((current) => {
      if (!current) return current;
      const currentIds = new Set(current.process_types);
      if (checked) {
        currentIds.add(processTypeId);
      } else {
        currentIds.delete(processTypeId);
      }
      return { ...current, process_types: Array.from(currentIds) };
    });
  }

  async function handleSave() {
    const nextProcessTypeIds = canViewAllProcessTypes
      ? currentForm.process_types
      : filterScopedProcessTypeIds(currentForm.process_types, allowedProcessTypeIds);
    const saved = await updateMutation.mutateAsync({
      ...currentForm,
      process_types: nextProcessTypeIds,
      reminder_days_default: Number(reminderDaysInput || "0"),
      quiet_hours_start: normalizeTimeValue(currentForm.quiet_hours_start ?? ""),
      quiet_hours_end: normalizeTimeValue(currentForm.quiet_hours_end ?? ""),
    });
    setFormState({
      ...saved,
      process_types: canViewAllProcessTypes
        ? saved.process_types
        : filterScopedProcessTypeIds(saved.process_types, allowedProcessTypeIds),
    });
    setReminderDaysInput(String(saved.reminder_days_default));
  }

  return (
    <PageCard className="space-y-5">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-treasury-700">Preferences</p>
        <h3 className="mt-2 text-xl font-semibold text-slate-950">How you receive notifications</h3>
        <p className="mt-1 text-sm text-slate-500">
          Choose whether to receive email alerts, in-app notices, and how many days before a process date reminders should arrive.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Checkbox
          label="Email notifications"
          checked={formState.email_enabled}
          onChange={(event) => {
            setFormState((current) => (current ? { ...current, email_enabled: event.target.checked } : current));
          }}
        />
        <Checkbox
          label="In-app notifications"
          checked={formState.in_app_enabled}
          onChange={(event) => {
            setFormState((current) => (current ? { ...current, in_app_enabled: event.target.checked } : current));
          }}
        />
        <Checkbox
          label="Due soon reminders"
          checked={formState.notify_on_due_soon}
          onChange={(event) => {
            setFormState((current) => (current ? { ...current, notify_on_due_soon: event.target.checked } : current));
          }}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Days before process date"
          type="number"
          min={0}
          max={30}
          value={reminderDaysInput}
          onChange={(event) => {
            const nextValue = event.target.value;
            if (nextValue === "" || (/^\d+$/.test(nextValue) && Number(nextValue) <= 30)) {
              setReminderDaysInput(nextValue);
            }
          }}
        />
      </div>

      <div className="space-y-3">
        <div>
          <p className="text-sm font-medium text-slate-900">Process Types</p>
          <p className="mt-1 text-sm text-slate-500">
            Select which process types should generate email and in-app notifications.
          </p>
        </div>

        {processTypes.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {processTypes.map((processType) => (
              <Checkbox
                key={processType.id}
                label={processType.name}
                checked={currentForm.process_types.includes(processType.id)}
                onChange={(event) => {
                  toggleProcessType(processType.id, event.target.checked);
                }}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No active process types are available.</p>
        )}
      </div>

      {updateMutation.isError ? (
        <p className="text-sm text-rose-600">{getErrorMessage(updateMutation.error, "Unable to save notification preferences.")}</p>
      ) : null}

      <div className="flex justify-end">
        <Button onClick={() => void handleSave()} disabled={updateMutation.isPending}>
          {updateMutation.isPending ? "Saving..." : "Save preferences"}
        </Button>
      </div>
    </PageCard>
  );
}
