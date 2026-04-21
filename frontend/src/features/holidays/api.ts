import api, { type ApiEnvelope, type PaginatedResponse } from "../../lib/api";
import type { Holiday } from "../../types";

export interface HolidayPayload {
  name: string;
  date: string;
  observed_date: string | null;
  financial_year: number;
  is_public_holiday: boolean;
}

export async function listHolidays(params?: Record<string, string | number | undefined>) {
  const response = await api.get<ApiEnvelope<PaginatedResponse<Holiday>>>("/api/v1/holidays", { params });
  return response.data.data;
}

export async function createHoliday(payload: HolidayPayload) {
  const response = await api.post<Holiday>("/api/v1/holidays", payload);
  return response.data;
}

export async function updateHoliday(id: number, payload: HolidayPayload) {
  const response = await api.put<Holiday>(`/api/v1/holidays/${id}`, payload);
  return response.data;
}

export async function deleteHoliday(id: number) {
  await api.delete(`/api/v1/holidays/${id}`);
}
