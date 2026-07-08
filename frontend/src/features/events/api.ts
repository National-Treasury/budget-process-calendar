import api, { publicApi, type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { CalendarEvent, EventStatus } from "../../types";

export interface EventListParams {
  search?: string;
  status?: string;
  financial_year?: string;
  process_type?: string;
  process_owner?: string;
  process_category?: string;
  start_date_after?: string;
  start_date_before?: string;
  is_unallocated?: boolean;
  page?: number;
  page_size?: string | number;
}

export interface EventSearchParams {
  q?: string;
  status?: string;
  statuses?: string;
  financial_year?: string;
  process_type?: string;
  process_owner?: string;
  process_category?: string;
  start_date_after?: string;
  start_date_before?: string;
  include_unknown_dates?: boolean;
  end_date_after?: string;
  end_date_before?: string;
  all_day?: boolean;
  is_unallocated?: boolean;
  unallocated_month?: number;
  summary_item?: boolean;
  ordering?:
    | "start_date"
    | "-start_date"
    | "end_date"
    | "-end_date"
    | "title"
    | "-title"
    | "summary_item"
    | "-summary_item"
    | "process_type__name"
    | "-process_type__name"
    | "process_owner__name"
    | "-process_owner__name"
    | "reminder_days"
    | "-reminder_days"
    | "status"
    | "-status"
    | "created_at"
    | "-created_at";
  page?: number;
  page_size?: string | number;
}

export interface CalendarEventPayload {
  title: string;
  description: string;
  process_category: "internal" | "external";
  start_date: string | null;
  end_date: string | null;
  is_unallocated: boolean;
  unallocated_window: string;
  summary_item: boolean;
  all_day: boolean;
  financial_year: number;
  process_type: number;
  process_owner: number;
  status: EventStatus;
}

export interface BulkUploadResponse {
  allocated_rows_processed: number;
  unallocated_rows_processed: number;
  events_created: number;
  events_updated: number;
  process_admin_users_created: number;
  process_admin_users_updated: number;
}

export async function listEvents(params?: EventListParams) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<CalendarEvent>>>("/api/v1/events", { params });
  return response.data.data;
}

export async function searchEvents(params?: EventSearchParams, options?: { publicRequest?: boolean }) {
  const client = options?.publicRequest ? publicApi : api;
  const response = await client.get<ApiEnvelope<PaginatedResponse<CalendarEvent>>>("/api/v1/events/search", { params });
  return response.data.data;
}

export async function createEvent(payload: CalendarEventPayload) {
  const response = await api.post<CalendarEvent>("/api/v1/events", payload);
  return response.data;
}

export async function updateEvent(id: number, payload: CalendarEventPayload) {
  const response = await api.put<CalendarEvent>(`/api/v1/events/${id}`, payload);
  return response.data;
}

export async function deleteEvent(id: number) {
  await api.delete(`/api/v1/events/${id}`);
}

export async function bulkCreateEvents(events: CalendarEventPayload[]) {
  const response = await api.post<ApiEnvelope<{ created_count: number }>>("/api/v1/events/bulk-create", { events });
  return response.data.data;
}

export async function bulkUpdateEvents(payload: {
  event_ids: number[];
  status?: string;
  reminder_days?: number;
}) {
  const response = await api.patch<ApiEnvelope<{ updated_count: number }>>("/api/v1/events/bulk-update", payload);
  return response.data.data;
}

export async function bulkDeleteEvents(event_ids: number[]) {
  const response = await api.delete<
    ApiEnvelope<{
      deleted_count: number;
      rejected_count: number;
      rejected: Array<{ event_id: number; reason: string }>;
    }>
  >("/api/v1/events/bulk-delete", { data: { event_ids } });
  return response.data.data;
}

export async function duplicateEvent(id: number) {
  const response = await api.post<ApiEnvelope<CalendarEvent>>(`/api/v1/events/${id}/duplicate`, {});
  return response.data.data;
}

export async function bulkShiftDates(event_ids: number[], shift_days: number) {
  const response = await api.post<ApiEnvelope<{ updated_count: number; rejected_count: number; rejected: Array<{ event_id: number; reason: string }> }>>("/api/v1/events/bulk-shift-dates", {
    event_ids,
    shift_days,
  });
  return response.data.data;
}

export async function bulkUpdateFields(
  event_ids: number[],
  updates: Partial<{ process_owner: number; process_type: number; reminder_days: number; status: string }>,
) {
  const response = await api.patch<ApiEnvelope<{ updated_count: number; rejected_count: number; rejected: Array<{ event_id: number; reason: string }> }>>("/api/v1/events/bulk-update-fields", {
    event_ids,
    updates,
  });
  return response.data.data;
}

export async function moveEvent(id: number, start_date: string) {
  const response = await api.patch<ApiEnvelope<CalendarEvent>>(`/api/v1/events/${id}/move`, { start_date });
  return response.data.data;
}

export async function inlineEditEvent(
  id: number,
  payload: Partial<{
    title: string;
    description: string;
    reminder_days: number;
    status: EventStatus;
    process_owner: number;
    process_type: number;
    all_day: boolean;
    is_unallocated: boolean;
    unallocated_window: string;
    summary_item: boolean;
    start_date: string | null;
    end_date: string | null;
  }>,
) {
  const response = await api.patch<ApiEnvelope<CalendarEvent>>(`/api/v1/events/${id}/inline`, payload);
  return response.data.data;
}

export async function bulkUploadWorkbook(file: File, unallocatedFinancialYear: string) {
  const form = new FormData();
  form.append("file", file);
  form.append("financial_year", unallocatedFinancialYear);
  const response = await api.post<ApiEnvelope<BulkUploadResponse>>("/api/v1/events/bulk-upload", form);
  return response.data.data;
}
