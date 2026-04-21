import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { InAppNotificationItem } from "../../types";

export async function listNotifications(params?: { page?: number; page_size?: number }) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<InAppNotificationItem>>>("/api/v1/notifications", { params });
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

