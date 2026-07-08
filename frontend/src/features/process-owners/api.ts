import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { ProcessOwner } from "../../types";

export interface ProcessOwnerPayload {
  name: string;
  cd: string;
  division: string;
  process_types: number[];
  responsible_users: number[];
  is_active: boolean;
}

export async function listProcessOwners(params?: Record<string, string | number | undefined>) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<ProcessOwner>>>("/api/v1/process-owners", { params });
  return response.data.data;
}

export async function createProcessOwner(payload: ProcessOwnerPayload) {
  const response = await api.post<ProcessOwner>("/api/v1/process-owners", payload);
  return response.data;
}

export async function updateProcessOwner(id: number, payload: ProcessOwnerPayload) {
  const response = await api.put<ProcessOwner>(`/api/v1/process-owners/${id}`, payload);
  return response.data;
}

export async function deleteProcessOwner(id: number) {
  await api.delete(`/api/v1/process-owners/${id}`);
}
