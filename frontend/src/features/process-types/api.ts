import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { ProcessType } from "../../types";

export type ProcessTypePayload = Omit<ProcessType, "id" | "created_at" | "updated_at">;

export async function listProcessTypes(params?: Record<string, string | number | undefined>) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<ProcessType>>>("/api/v1/process-types", { params });
  return response.data.data;
}

export async function createProcessType(payload: ProcessTypePayload) {
  const response = await api.post<ProcessType>("/api/v1/process-types", payload);
  return response.data;
}

export async function updateProcessType(id: number, payload: ProcessTypePayload) {
  const response = await api.put<ProcessType>(`/api/v1/process-types/${id}`, payload);
  return response.data;
}

export async function deleteProcessType(id: number) {
  await api.delete(`/api/v1/process-types/${id}`);
}
