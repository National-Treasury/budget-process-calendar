import api, { type ApiEnvelope } from "../../lib/api";
import type { DashboardCompletionRate, DashboardOverdueRate, DashboardTrends } from "./types";

export interface AnalyticsFilterParams {
  financial_year?: string;
  process_type?: string;
  process_owner?: string;
  group_by?: string;
}

export async function getDashboardTrends(params?: AnalyticsFilterParams) {
  const response = await api.get<ApiEnvelope<DashboardTrends>>("/api/v1/analytics/trends", { params });
  return response.data.data;
}

export async function getDashboardCompletionRate(params?: AnalyticsFilterParams) {
  const response = await api.get<ApiEnvelope<DashboardCompletionRate>>("/api/v1/analytics/completion-rate", { params });
  return response.data.data;
}

export async function getDashboardOverdueRate(params?: AnalyticsFilterParams) {
  const response = await api.get<ApiEnvelope<DashboardOverdueRate>>("/api/v1/analytics/overdue-rate", { params });
  return response.data.data;
}
