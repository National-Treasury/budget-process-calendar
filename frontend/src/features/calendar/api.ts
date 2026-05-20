import api, { publicApi, type ApiEnvelope } from "../../lib/api";
import type { CalendarAnnualResponse, CalendarEventSummary, CalendarFilters, CalendarMonthlyResponse } from "./types";

export interface MonthlyCalendarParams extends CalendarFilters {
  year: number;
  month: number;
}

interface CalendarRequestOptions {
  publicRequest?: boolean;
}

function getCalendarClient(options?: CalendarRequestOptions) {
  return options?.publicRequest ? publicApi : api;
}

export async function getMonthlyCalendar(params: MonthlyCalendarParams, options?: CalendarRequestOptions) {
  const response = await getCalendarClient(options).get<ApiEnvelope<CalendarMonthlyResponse>>("/api/v1/calendar/monthly", { params });
  return response.data.data;
}

export async function getAnnualCalendar(params: CalendarFilters & { financial_year: string }, options?: CalendarRequestOptions) {
  const response = await getCalendarClient(options).get<ApiEnvelope<CalendarAnnualResponse>>("/api/v1/calendar/annual", { params });
  return response.data.data;
}

export async function createEvent(data: Partial<CalendarEventSummary>) {
  const response = await api.post<ApiEnvelope<CalendarEventSummary>>("/api/v1/events", data);
  return response.data.data;
}

export async function updateEvent(id: number, data: Partial<CalendarEventSummary>) {
  const response = await api.patch<ApiEnvelope<CalendarEventSummary>>(`/api/v1/events/${id}`, data);
  return response.data.data;
}

export async function deleteEvent(id: number) {
  await api.delete(`/api/v1/events/${id}`);
}
