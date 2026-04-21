import api, { type ApiEnvelope } from "../../lib/api";
import type { RecurringEvent } from "../../types";

export interface RecurringEventPayload {
  base_event: number;
  recurrence_type: "daily" | "weekly" | "monthly";
  interval: number;
  end_date: string;
}

export async function listRecurringEvents() {
  const response = await api.get<ApiEnvelope<RecurringEvent[]>>("/api/v1/recurring-events");
  return response.data.data;
}

export async function createRecurringEvent(payload: RecurringEventPayload) {
  const response = await api.post<ApiEnvelope<RecurringEvent>>("/api/v1/recurring-events", payload);
  return response.data.data;
}

export async function deleteRecurringEvent(id: number) {
  await api.delete(`/api/v1/recurring-events/${id}`);
}
