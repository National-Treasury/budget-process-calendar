import type { CalendarHolidaySummary } from "../../features/calendar/types";

export default function HolidayBadge({ holiday, compact = false }: { holiday: CalendarHolidaySummary; compact?: boolean }) {
  return (
    <span
      className={compact
        ? "inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900"
        : "inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900"}
    >
      {holiday.name}
    </span>
  );
}
