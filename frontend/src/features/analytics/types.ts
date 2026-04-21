export interface TrendPeriod {
  month: string;
  label: string;
  total_events: number;
  completed_events: number;
  active_events: number;
  draft_events: number;
  cancelled_events: number;
}

export interface DashboardTrends {
  periods: TrendPeriod[];
}

export interface CompletionBreakdown {
  label: string;
  total_events: number;
  completed_events: number;
  completion_rate: number;
}

export interface DashboardCompletionRate {
  total_events: number;
  completed_events: number;
  completion_rate: number;
  group_by: string;
  breakdown: CompletionBreakdown[];
  by_financial_year: Array<{
    financial_year_id: number;
    label: string;
    total_events: number;
    completed_events: number;
    completion_rate: number;
  }>;
  events_per_process_owner: CompletionBreakdown[];
}

export interface DashboardOverdueRate {
  reference_date: string;
  total_events: number;
  overdue_events: number;
  overdue_rate: number;
  due_within_7_days: number;
  overdue_by_process_owner: Array<{
    label: string;
    overdue_events: number;
  }>;
}
