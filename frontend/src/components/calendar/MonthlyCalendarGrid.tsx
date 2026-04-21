import type { CalendarEventSummary, CalendarMonthlyDay } from "../../features/calendar/types";
import { buildMonthlyGrid, WEEKDAY_LABELS } from "../../features/calendar/utils";
import CalendarDayCell from "./CalendarDayCell";

export default function MonthlyCalendarGrid({
  year,
  month,
  days,
  onSelectEvent,
}: {
  year: number;
  month: number;
  days: CalendarMonthlyDay[];
  onSelectEvent: (event: CalendarEventSummary) => void;
}) {
  const cells = buildMonthlyGrid(year, month, days);

  return (
    <div className="panel overflow-hidden p-4 md:p-5">
      <div className="mb-3 grid grid-cols-7 gap-2">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="px-2 py-2 text-center text-xs font-medium uppercase tracking-[0.2em] text-slate-500">
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
        {cells.map((cell) => (
          <CalendarDayCell key={cell.key} day={cell.data} dayNumber={cell.dayNumber} onSelectEvent={onSelectEvent} />
        ))}
      </div>
    </div>
  );
}
