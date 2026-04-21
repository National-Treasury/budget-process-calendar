import type { CalendarEvent, Holiday } from "../../types";

export interface CalendarHolidaySummary extends Pick<Holiday, "id" | "name" | "date" | "observed_date" | "is_public_holiday"> {}

export interface CalendarEventSummary
  extends Pick<
    CalendarEvent,
    | "id"
    | "title"
    | "description"
    | "start_date"
    | "end_date"
    | "all_day"
    | "financial_year"
    | "financial_year_name"
    | "process_type"
    | "process_type_name"
    | "process_type_color"
    | "process_owner"
    | "process_owner_name"
    | "reminder_days"
    | "status"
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
  status?: string;
}
