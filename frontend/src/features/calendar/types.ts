import type { CalendarEvent, Holiday } from "../../types";

export interface CalendarHolidaySummary extends Pick<Holiday, "id" | "name" | "date" | "observed_date" | "is_public_holiday"> {}

export interface CalendarEventSummary
  extends Pick<
    CalendarEvent,
    | "id"
    | "title"
    | "description"
    | "process_category"
    | "start_date"
    | "end_date"
    | "is_unallocated"
    | "unallocated_window"
    | "summary_item"
    | "all_day"
    | "financial_year"
    | "financial_year_name"
    | "financial_year_locked"
    | "financial_year_archived"
    | "process_type"
    | "process_type_name"
    | "process_type_color"
    | "process_owner"
    | "process_owner_name"
    | "reminder_days"
    | "status"
    | "can_manage"
  > {}

export interface CalendarMonthlyDay {
  date: string;
  events: CalendarEventSummary[];
  holidays: CalendarHolidaySummary[];
}

export interface CalendarMonthlyResponse {
  month: number;
  year: number;
  days: CalendarMonthlyDay[];
}

export interface CalendarAnnualMonth {
  month: number;
  year: number;
  days: CalendarMonthlyDay[];
}

export interface CalendarAnnualResponse {
  year: string;
  months: CalendarAnnualMonth[];
}

export interface CalendarFilters {
  financial_year?: string;
  process_type?: string;
  process_owner?: string;
  process_category?: string;
  summary_item?: string;
}
