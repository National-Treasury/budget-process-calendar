import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { FinancialYear } from "../../types";

export interface FinancialYearPayload {
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface DuplicationPreviewItem {
  source_event_id: number;
  title: string;
  source_start_date: string;
  mapped_start_date: string | null;
  source_end_date: string | null;
  mapped_end_date: string | null;
  is_unallocated: boolean;
  unallocated_window: string;
  process_owner_name: string;
  process_type_name: string;
  action: "create" | "conflict";
  conflict_reason?: string | null;
}

export interface DuplicationSummary {
  total_source_events: number;
  total_creatable: number;
  total_conflicts: number;
}

export interface DuplicationPreviewResponse {
  job_id: number;
  summary: DuplicationSummary;
  items: DuplicationPreviewItem[];
}

export interface DuplicationExecuteResponse {
  job_id: number;
  status: string;
  summary: {
    total_source_events: number;
    total_created_events: number;
    total_skipped_events: number;
    total_conflicts: number;
  };
  items: Array<DuplicationPreviewItem & { result: "created" | "skipped" }>;
}

export async function listFinancialYears(params?: Record<string, string | number | undefined>) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<FinancialYear>>>("/api/v1/financial-years", { params });
  return response.data.data;
}

export async function createFinancialYear(payload: FinancialYearPayload) {
  const response = await api.post<FinancialYear>("/api/v1/financial-years", payload);
  return response.data;
}

export async function updateFinancialYear(id: number, payload: FinancialYearPayload) {
  const response = await api.put<FinancialYear>(`/api/v1/financial-years/${id}`, payload);
  return response.data;
}

export async function deleteFinancialYear(id: number) {
  await api.delete(`/api/v1/financial-years/${id}`);
}

export async function lockFinancialYear(id: number) {
  const response = await api.post<ApiEnvelope<FinancialYear>>(`/api/v1/financial-years/${id}/lock`);
  return response.data.data;
}

export async function unlockFinancialYear(id: number) {
  const response = await api.post<ApiEnvelope<FinancialYear>>(`/api/v1/financial-years/${id}/unlock`);
  return response.data.data;
}

export async function archiveFinancialYear(id: number) {
  const response = await api.post<ApiEnvelope<FinancialYear>>(`/api/v1/financial-years/${id}/archive`);
  return response.data.data;
}

export async function unarchiveFinancialYear(id: number) {
  const response = await api.post<ApiEnvelope<FinancialYear>>(`/api/v1/financial-years/${id}/unarchive`);
  return response.data.data;
}

export async function previewFinancialYearDuplication(targetYearId: number, sourceYearId: number) {
  const response = await api.post<ApiEnvelope<DuplicationPreviewResponse>>(
    `/api/v1/financial-years/${targetYearId}/duplicate/preview`,
    { source_financial_year_id: sourceYearId },
  );
  return response.data.data;
}

export async function executeFinancialYearDuplication(targetYearId: number, payload: { source_financial_year_id: number; preview_job_id?: number }) {
  const response = await api.post<ApiEnvelope<DuplicationExecuteResponse>>(
    `/api/v1/financial-years/${targetYearId}/duplicate/execute`,
    payload,
  );
  return response.data.data;
}
