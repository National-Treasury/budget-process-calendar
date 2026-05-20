import type { CalendarHolidaySummary } from "../../features/calendar/types";

export default function HolidayBadge({ holiday, compact = false }: { holiday: CalendarHolidaySummary; compact?: boolean }) {
  return (
    <span
      title={holiday.name}
      className={compact
        ? "inline-flex max-w-full justify-center rounded-full border border-[#8C1603]/25 bg-white px-2 py-0.5 text-center text-[10px] font-semibold text-[#8C1603]"
        : "inline-flex max-w-full justify-center rounded-full border border-[#8C1603]/25 bg-white px-2.5 py-1 text-center text-xs font-semibold text-[#8C1603]"}
    >
      {holiday.name}
    </span>
  );
}
