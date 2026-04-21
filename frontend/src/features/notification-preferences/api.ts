import api, { type ApiEnvelope } from "../../lib/api";
import type { NotificationPreferences } from "../../types";

export async function getNotificationPreferences() {
  const response = await api.get<ApiEnvelope<NotificationPreferences>>("/api/v1/notification-preferences");
  return response.data.data;
}

export async function updateNotificationPreferences(
  payload: Partial<
    Pick<
      NotificationPreferences,
      | "email_enabled"
      | "in_app_enabled"
      | "reminder_days_default"
      | "digest_frequency"
      | "notify_on_due_soon"
      | "notify_on_overdue"
      | "notify_on_status_change"
      | "quiet_hours_start"
      | "quiet_hours_end"
    >
  >,
) {
  const response = await api.patch<ApiEnvelope<NotificationPreferences>>("/api/v1/notification-preferences", payload);
  return response.data.data;
}
