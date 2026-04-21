import api, { type ApiEnvelope } from "../../lib/api";
import type { EventHistoryEntry } from "../../types";

export async function getEventHistory(eventId: number) {
  const response = await api.get<ApiEnvelope<EventHistoryEntry[]>>(`/api/v1/events/${eventId}/history`);
  return response.data.data;
}

