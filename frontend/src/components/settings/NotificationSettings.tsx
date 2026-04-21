import type { NotificationPreferences } from "../../types";
import NotificationPreferencesForm from "../forms/NotificationPreferencesForm";

export default function NotificationSettings({
  initialValues,
  isSubmitting,
  submitError,
  onSubmit,
}: {
  initialValues?: NotificationPreferences;
  isSubmitting?: boolean;
  submitError?: string;
  onSubmit: (values: {
    email_enabled: boolean;
    in_app_enabled: boolean;
    reminder_days_default: number;
    digest_frequency: "realtime" | "daily" | "weekly";
    notify_on_due_soon: boolean;
    notify_on_overdue: boolean;
    notify_on_status_change: boolean;
    quiet_hours_start?: string | null;
    quiet_hours_end?: string | null;
  }) => Promise<void>;
}) {
  return (
    <NotificationPreferencesForm
      initialValues={initialValues}
      isSubmitting={isSubmitting}
      submitError={submitError}
      onSubmit={onSubmit}
    />
  );
}
