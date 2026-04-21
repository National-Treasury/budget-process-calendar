import { useQuery } from "@tanstack/react-query";
import { getAnnualCalendar, getMonthlyCalendar, type MonthlyCalendarParams } from "./api";
import type { CalendarFilters } from "./types";

export function useMonthlyCalendar(params: MonthlyCalendarParams) {
  return useQuery({
    queryKey: ["calendar", "monthly", params],
    queryFn: () => getMonthlyCalendar(params),
  });
}

export function useAnnualCalendar(params: CalendarFilters & { financial_year: string }) {
  return useQuery({
    queryKey: ["calendar", "annual", params],
    queryFn: () => getAnnualCalendar(params),
    enabled: !!params.financial_year,
  });
}
