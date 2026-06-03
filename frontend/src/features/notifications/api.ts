import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { InAppNotificationItem, NotificationPreferences } from "../../types";

export interface NotificationListResponse extends PaginatedResponse<InAppNotificationItem> {
  unread_count?: number;
}

export async function listNotifications(params?: { page?: number; page_size?: number }) {
  const response = await api.get<ApiEnvelope<NotificationListResponse>>("/api/v1/notifications", { params });
  return response.data.data;
}

export async function markNotificationRead(id: number) {
  const response = await api.patch<ApiEnvelope<InAppNotificationItem>>(`/api/v1/notifications/${id}/read`, {});
  return response.data.data;
}

export async function markAllNotificationsRead() {
  const response = await api.post<ApiEnvelope<{ marked_count: number }>>("/api/v1/notifications/read-all", {});
  return response.data.data;
}

export async function deleteNotification(id: number) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(`/api/v1/notifications/${id}`);
  return response.data.data;
}

export async function getNotificationPreferences() {
  const response = await api.get<ApiEnvelope<NotificationPreferences>>("/api/v1/notification-preferences");
  return response.data.data;
}

export async function updateNotificationPreferences(payload: Partial<NotificationPreferences>) {
  const response = await api.patch<ApiEnvelope<NotificationPreferences>>("/api/v1/notification-preferences", payload);
  return response.data.data;
}
