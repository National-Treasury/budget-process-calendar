import api, { type ApiEnvelope } from "../../lib/api";
import type { SavedView } from "../../types";

export interface SavedViewFiltersPayload {
  q?: string;
  status?: string;
  statuses?: string;
  financial_year?: string;
  process_type?: string;
  process_owner?: string;
  start_date_after?: string;
  start_date_before?: string;
  end_date_after?: string;
  end_date_before?: string;
  all_day?: boolean;
  ordering?: string;
}

export async function listSavedViews() {
  const response = await api.get<ApiEnvelope<SavedView[]>>("/api/v1/saved-views");
  return response.data.data;
}

export async function createSavedView(payload: { name: string; filters: SavedViewFiltersPayload }) {
  const response = await api.post<ApiEnvelope<SavedView>>("/api/v1/saved-views", payload);
  return response.data.data;
}

export async function deleteSavedView(id: number) {
  const response = await api.delete<ApiEnvelope<{ deleted: boolean }>>(`/api/v1/saved-views/${id}`);
  return response.data.data;
}
