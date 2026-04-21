import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { EventTemplate, TemplateApplyResponse, TemplatePreviewResponse } from "./types";

export interface TemplatePayload {
  name: string;
  description: string;
  title_template: string;
  default_process_type: number | null;
  default_process_owner: number | null;
  default_reminder_days: number;
  default_status: "draft" | "active" | "completed" | "cancelled";
  relative_start_offset_days: number;
  relative_end_offset_days: number;
  is_active: boolean;
}

export interface TemplateApplyPayload {
  financial_year_id: number;
  anchor_date: string;
  count?: number;
  overrides?: Partial<{
    title: string;
    process_owner: number;
    reminder_days: number;
    status: "draft" | "active" | "completed" | "cancelled";
  }>;
}

export async function listTemplates(params?: Record<string, string | number | undefined>) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<EventTemplate>>>("/api/v1/templates", { params });
  return response.data.data;
}

export async function createTemplate(payload: TemplatePayload) {
  const response = await api.post<EventTemplate>("/api/v1/templates", payload);
  return response.data;
}

export async function updateTemplate(id: number, payload: TemplatePayload) {
  const response = await api.patch<EventTemplate>(`/api/v1/templates/${id}`, payload);
  return response.data;
}

export async function deleteTemplate(id: number) {
  await api.delete(`/api/v1/templates/${id}`);
}

export async function previewTemplate(id: number, payload: TemplateApplyPayload) {
  const response = await api.post<ApiEnvelope<TemplatePreviewResponse>>(`/api/v1/templates/${id}/preview`, payload);
  return response.data.data;
}

export async function applyTemplate(id: number, payload: TemplateApplyPayload) {
  const response = await api.post<ApiEnvelope<TemplateApplyResponse>>(`/api/v1/templates/${id}/apply`, payload);
  return response.data.data;
}
