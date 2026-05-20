import { useMutation, useQuery } from "@tanstack/react-query";
import {
  exportEventsCsv,
  exportEventsPdf,
  exportEventsXlsx,
  exportOverdueCsv,
  exportSummaryItemsCsv,
  exportSummaryItemsXlsx,
  exportUpcomingCsv,
  getReportSummary,
  type ReportFilters,
} from "./api";

export type { ReportFilters } from "./api";

export function useReportSummary(filters?: ReportFilters) {
  return useQuery({
    queryKey: ["reports", "summary", filters],
    queryFn: () => getReportSummary(filters),
  });
}

export function useExportEventsCsv() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportEventsCsv(filters),
  });
}

export function useExportEventsXlsx() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportEventsXlsx(filters),
  });
}

export function useExportEventsPdf() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportEventsPdf(filters),
  });
}

export function useExportUpcomingCsv() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportUpcomingCsv(filters),
  });
}

export function useExportOverdueCsv() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportOverdueCsv(filters),
  });
}

export function useExportSummaryItemsCsv() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportSummaryItemsCsv(filters),
  });
}

export function useExportSummaryItemsXlsx() {
  return useMutation({
    mutationFn: (filters?: ReportFilters) => exportSummaryItemsXlsx(filters),
  });
}
