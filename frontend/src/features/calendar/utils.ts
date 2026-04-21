import type { CalendarAnnualMonth, CalendarMonthlyDay } from "./types";

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface CalendarGridCell {
  key: string;
  date: string | null;
  dayNumber: number | null;
  data: CalendarMonthlyDay | null;
  isCurrentMonth: boolean;
}

export function getMonthLabel(year: number, month: number) {
  return new Intl.DateTimeFormat("en-ZA", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

export function toMonthQueryValue(year: number, month: number) {
  return { year: String(year), month: String(month) };
}

export function shiftMonth(year: number, month: number, delta: number) {
  const shifted = new Date(year, month - 1 + delta, 1);
  return {
    year: shifted.getFullYear(),
    month: shifted.getMonth() + 1,
  };
}

export function buildMonthlyGrid(year: number, month: number, days: CalendarMonthlyDay[]): CalendarGridCell[] {
  const firstDay = new Date(year, month - 1, 1);
  const firstWeekday = (firstDay.getDay() + 6) % 7;
  const leadingBlanks = Array.from({ length: firstWeekday }, (_, index) => ({
    key: `leading-${index}`,
    date: null,
    dayNumber: null,
    data: null,
    isCurrentMonth: false,
  }));

  const mappedDays = days.map((day) => ({
    key: day.date,
    date: day.date,
    dayNumber: new Date(day.date).getDate(),
    data: day,
    isCurrentMonth: true,
  }));

  const totalCells = Math.ceil((leadingBlanks.length + mappedDays.length) / 7) * 7;
  const trailingCount = totalCells - leadingBlanks.length - mappedDays.length;
  const trailingBlanks = Array.from({ length: trailingCount }, (_, index) => ({
    key: `trailing-${index}`,
    date: null,
    dayNumber: null,
    data: null,
    isCurrentMonth: false,
  }));

  return [...leadingBlanks, ...mappedDays, ...trailingBlanks];
}

export function getMonthEventCount(month: CalendarAnnualMonth) {
  return month.days.reduce((count, day) => count + day.events.length, 0);
}

export function getMonthHolidayCount(month: CalendarAnnualMonth) {
  return month.days.reduce((count, day) => count + day.holidays.length, 0);
}
