import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { ApprovalExecutionResponse, ApprovalRequest, ApprovalType } from "./types";

export interface ApprovalCreatePayload {
  approval_type: ApprovalType;
  assigned_approver_id?: number;
  related_event_id?: number;
  related_financial_year_id?: number;
  change_summary: string;
  requested_payload?: Record<string, unknown>;
}

export interface ApprovalFilters {
  status?: string;
  approval_type?: string;
  requester?: string | number;
  assigned_approver?: string | number;
  page_size?: string | number;
}

export async function listApprovals(params?: ApprovalFilters) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<ApprovalRequest>>>("/api/v1/approvals", { params });
  return response.data.data;
}

export async function getApproval(id: number) {
  const response = await api.get<ApiEnvelope<ApprovalRequest>>(`/api/v1/approvals/${id}`);
  return response.data.data;
}

export async function createApprovalRequest(payload: ApprovalCreatePayload) {
  const response = await api.post<ApiEnvelope<ApprovalRequest>>("/api/v1/approvals", payload);
  return response.data.data;
}

export async function approveRequest(id: number, decision_notes?: string) {
  const response = await api.post<ApiEnvelope<ApprovalExecutionResponse>>(`/api/v1/approvals/${id}/approve`, {
    decision_notes,
  });
  return response.data.data;
}

export async function rejectRequest(id: number, decision_notes: string) {
  const response = await api.post<ApiEnvelope<ApprovalRequest>>(`/api/v1/approvals/${id}/reject`, {
    decision_notes,
  });
  return response.data.data;
}

export async function cancelRequest(id: number) {
  const response = await api.post<ApiEnvelope<ApprovalRequest>>(`/api/v1/approvals/${id}/cancel`, {});
  return response.data.data;
}
