import { useEffect, useState } from "react";
import { useNotificationPreferences, useUpdateNotificationPreferences } from "../../features/notifications/hooks";
import type { NotificationPreferences } from "../../types";
import { getErrorMessage } from "../../lib/utils";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import ErrorState from "../ui/ErrorState";
import Input from "../ui/Input";
import LoadingState from "../ui/LoadingState";
import PageCard from "../ui/PageCard";

function normalizeTimeValue(value: string) {
  return value ? value : null;
}

export default function NotificationPreferencesPanel() {
  const preferencesQuery = useNotificationPreferences();
  const updateMutation = useUpdateNotificationPreferences();
  const [formState, setFormState] = useState<NotificationPreferences | null>(null);
  const [reminderDaysInput, setReminderDaysInput] = useState("0");

  useEffect(() => {
    if (preferencesQuery.data) {
      setFormState(preferencesQuery.data);
      setReminderDaysInput(String(preferencesQuery.data.reminder_days_default));
    }
  }, [preferencesQuery.data]);

  if (preferencesQuery.isLoading || !formState) {
    return <LoadingState message="Loading notification preferences..." />;
  }

  if (preferencesQuery.isError) {
    return (
      <ErrorState
        message={getErrorMessage(preferencesQuery.error, "Notification preferences could not be loaded.")}
        onRetry={() => preferencesQuery.refetch()}
      />
    );
  }

  const currentForm = formState;

  async function handleSave() {
    const saved = await updateMutation.mutateAsync({
      ...currentForm,
      reminder_days_default: Number(reminderDaysInput || "0"),
      quiet_hours_start: normalizeTimeValue(currentForm.quiet_hours_start ?? ""),
      quiet_hours_end: normalizeTimeValue(currentForm.quiet_hours_end ?? ""),
    });
    setFormState(saved);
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
