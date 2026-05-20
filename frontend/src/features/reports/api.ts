import api, { type ApiEnvelope } from "../../lib/api";
import type { ReportSummary } from "./types";

export interface ReportFilters {
  q?: string;
  financial_year?: string;
  process_type?: string;
  process_owner?: string;
  status?: string;
  process_category?: string;
  start_date_after?: string;
  start_date_before?: string;
  summary_item?: boolean;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

export async function getReportSummary(params?: ReportFilters) {
  const response = await api.get<ApiEnvelope<ReportSummary>>("/api/v1/reports/summary", { params });
  return response.data.data;
}

async function exportBlob(path: string, filename: string, params?: ReportFilters) {
  const response = await api.get(path, { params, responseType: "blob" });
  downloadBlob(response.data as Blob, filename);
}

export async function exportEventsCsv(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/events/export.csv", "events-export.csv", params);
}

export async function exportEventsXlsx(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/events/export.xlsx", "events-export.xlsx", params);
}

export async function exportEventsPdf(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/events/export.pdf", "events-export.pdf", params);
}

export async function exportUpcomingCsv(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/upcoming/export.csv", "upcoming-events-export.csv", params);
}

export async function exportOverdueCsv(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/overdue/export.csv", "overdue-events-export.csv", params);
}

export async function exportSummaryItemsCsv(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/events/export.csv", "summary-items-export.csv", { ...params, summary_item: true });
}

export async function exportSummaryItemsXlsx(params?: ReportFilters) {
  await exportBlob("/api/v1/reports/events/export.xlsx", "summary-items-export.xlsx", { ...params, summary_item: true });
}
