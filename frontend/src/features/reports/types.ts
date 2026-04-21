export interface ReportCountItem {
  name: string;
  count: number;
}

export interface ReportSummary {
  total_events: number;
  draft_count: number;
  active_count: number;
  completed_count: number;
  cancelled_count: number;
  overdue_count: number;
  upcoming_count: number;
  counts_by_process_type: Array<ReportCountItem & { process_type_id: number | null }>;
  counts_by_process_owner: Array<ReportCountItem & { process_owner_id: number | null }>;
  counts_by_financial_year: Array<ReportCountItem & { financial_year_id: number | null }>;
}
