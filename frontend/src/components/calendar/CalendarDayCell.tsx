import type { CalendarEventSummary, CalendarMonthlyDay } from "../../features/calendar/types";
import EventChip from "./EventChip";
import HolidayBadge from "./HolidayBadge";
import { cn } from "../../lib/utils";

export default function CalendarDayCell({
  day,
  dayNumber,
  onSelectEvent,
  compact = false,
}: {
  day: CalendarMonthlyDay | null;
  dayNumber: number | null;
  onSelectEvent: (event: CalendarEventSummary) => void;
  compact?: boolean;
}) {
  if (!day || !dayNumber) {
    return <div className="min-h-28 rounded-3xl border border-transparent bg-transparent" />;
  }

  const visibleEvents = compact ? day.events.slice(0, 2) : day.events.slice(0, 3);
  const remainingCount = day.events.length - visibleEvents.length;
  const isHoliday = day.holidays.length > 0;

  return (
      <div className={cn(
        compact ? "min-h-24 p-2" : "min-h-36 p-3",
        "rounded-3xl border transition-colors",
        isHoliday ? "border-[#8c1603]/20 bg-white/80" : "border-slate-200 bg-white/80"
      )}>
      <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-center">
        <span className={cn("text-sm font-semibold", isHoliday ? "text-[#8c1603]" : "text-slate-900")}>{dayNumber}</span>
        {day.holidays.length ? <HolidayBadge holiday={day.holidays[0]} compact={compact} /> : <span />}
        <span />
      </div>

      <div className="space-y-1.5">
        {visibleEvents.map((event) => (
          <EventChip key={event.id} event={event} onClick={() => onSelectEvent(event)} compact={compact} />
        ))}
        {remainingCount > 0 ? <div className="px-1 text-[11px] font-medium text-slate-500">+{remainingCount} more</div> : null}
      </div>
    </div>
  );
}
