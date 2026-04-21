export type ApprovalType =
  | "event_update"
  | "event_delete"
  | "financial_year_unlock"
  | "financial_year_unarchive"
  | "bulk_status_override";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface ApprovalRequest {
  id: number;
  approval_type: ApprovalType;
  status: ApprovalStatus;
  requested_by: number;
  requested_by_email: string;
  assigned_approver: number | null;
  assigned_approver_email: string;
  related_event: number | null;
  related_event_title: string;
  related_financial_year: number | null;
  related_financial_year_name: string;
  change_summary: string;
  requested_payload: Record<string, unknown>;
  decision_notes: string;
  decided_at: string | null;
  decided_by: number | null;
  decided_by_email: string;
  created_at: string;
  updated_at: string;
}

export interface ApprovalExecutionResponse {
  approval: ApprovalRequest;
  execution_result: Record<string, unknown>;
}
