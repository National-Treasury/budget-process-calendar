import { useQuery } from "@tanstack/react-query";
import { getAnnualCalendar, getMonthlyCalendar, type MonthlyCalendarParams } from "./api";
import type { CalendarFilters } from "./types";

interface CalendarQueryOptions {
  publicRequest?: boolean;
}

export function useMonthlyCalendar(params: MonthlyCalendarParams, options?: CalendarQueryOptions) {
  return useQuery({
    queryKey: ["calendar", "monthly", params, options?.publicRequest ? "public" : "authenticated"],
    queryFn: () => getMonthlyCalendar(params, options),
  });
}

export function useAnnualCalendar(params: CalendarFilters & { financial_year: string }, options?: CalendarQueryOptions) {
  return useQuery({
    queryKey: ["calendar", "annual", params, options?.publicRequest ? "public" : "authenticated"],
    queryFn: () => getAnnualCalendar(params, options),
    enabled: !!params.financial_year,
  });
}
