import { useMemo, useState } from "react";
import type { CalendarEventSummary, CalendarMonthlyDay } from "../../features/calendar/types";
import { buildMonthlyGrid, WEEKDAY_LABELS } from "../../features/calendar/utils";
import { cn } from "../../lib/utils";
import EventChip from "./EventChip";
import HolidayBadge from "./HolidayBadge";

interface OutlookCalendarGridProps {
  year: number;
  month: number;
  days: CalendarMonthlyDay[];
  onSelectEvent: (event: CalendarEventSummary) => void;
  canDrag?: boolean;
  canCreateMilestone?: boolean;
  canUsePastDates?: boolean;
  isMoving?: boolean;
  onMoveEvent?: (event: CalendarEventSummary, targetDate: string) => Promise<void>;
}

export default function OutlookCalendarGrid({
  year,
  month,
  days,
  onSelectEvent,
  canDrag = false,
  canCreateMilestone = false,
  canUsePastDates = false,
  isMoving = false,
  onMoveEvent,
}: OutlookCalendarGridProps) {
  const cells = useMemo(() => buildMonthlyGrid(year, month, days), [year, month, days]);
  const [draggingEvent, setDraggingEvent] = useState<CalendarEventSummary | null>(null);
  const [dropDate, setDropDate] = useState<string | null>(null);
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() + 1 === month;
  const currentDay = today.getDate();

  function isPastDate(dateValue?: string | null): boolean {
    if (!dateValue) return false;
    const candidate = new Date(`${dateValue}T00:00:00`);
    return candidate < todayStart;
  }

  return (
    <div className="flex flex-col h-full min-h-[700px] border border-slate-200 bg-white rounded-3xl overflow-hidden shadow-sm">
      {/* Weekday Header */}
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-900">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-3 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-slate-100"
          >
            {label}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 grid-rows-5 flex-1 divide-x divide-y divide-slate-100">
        {cells.map((cell) => {
          if (!cell.data || !cell.dayNumber) {
            return <div key={cell.key} className="min-h-[120px] bg-slate-50/20" />;
          }

          const isToday = isCurrentMonth && cell.dayNumber === currentDay;
          const isNotCurrentMonth = cell.data.date ? (new Date(cell.data.date).getMonth() + 1 !== month) : false;
          const isPastCell = isPastDate(cell.data.date);
          const isDropTarget = dropDate === cell.data?.date && canDrag && !!onMoveEvent;
          const isHoliday = cell.data.holidays.length > 0;

          return (
            <div
              key={cell.key}
              className={cn(
                "group relative min-h-[120px] p-2 transition-colors hover:bg-slate-50/50",
                isNotCurrentMonth && "bg-slate-50/30 text-slate-400",
                isDropTarget && "bg-treasury-50/80 ring-1 ring-inset ring-treasury-300"
              )}
              onDragOver={(event) => {
                if (!canDrag || !onMoveEvent || !draggingEvent || isMoving || (!canUsePastDates && isPastCell)) {
                  return;
                }
                event.preventDefault();
                setDropDate(cell.data?.date ?? null);
              }}
              onDragLeave={() => {
                if (dropDate === cell.data?.date) {
                  setDropDate(null);
                }
              }}
              onDrop={async (event) => {
                event.preventDefault();
                if (!cell.data || !draggingEvent || !canDrag || !onMoveEvent || isMoving || (!canUsePastDates && isPastCell)) {
                  setDropDate(null);
                  return;
                }
                if (draggingEvent.start_date !== cell.data.date) {
                  await onMoveEvent(draggingEvent, cell.data.date);
                }
                setDropDate(null);
                setDraggingEvent(null);
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors",
                    isToday
                      ? "bg-[#8C1603] text-white shadow-sm"
                      : (isHoliday ? "text-[#8c1603] group-hover:text-[#6a1002]" : "text-slate-600 group-hover:text-treasury-700")
                  )}
                >
                  {cell.dayNumber}
                </span>

                {canCreateMilestone && (canUsePastDates || !isPastCell) ? (
                  <button
                    type="button"
                    onClick={() => onSelectEvent({ start_date: cell.data?.date || "" } as any)}
                    className="opacity-0 group-hover:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/10 text-slate-400 hover:bg-[#8C1603] hover:text-white transition-all transform hover:scale-110 active:scale-95"
                    title="Add milestone"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                ) : null}
                
                <div className="absolute left-1/2 top-2 max-w-[70%] -translate-x-1/2">
                  {cell.data.holidays.map((holiday) => (
                    <HolidayBadge key={holiday.id} holiday={holiday} compact />
                  ))}
                </div>
              </div>

              <div className="space-y-1 overflow-y-auto max-h-[80px] custom-scrollbar">
                {cell.data.events.map((event) => (
                  <div
                    key={event.id}
                    draggable={canDrag && event.can_manage && !isMoving}
                    onDragStart={(dragEvent) => {
                      if (!canDrag || !event.can_manage || !onMoveEvent || isMoving) {
                        return;
                      }
                      dragEvent.dataTransfer.effectAllowed = "move";
                      dragEvent.dataTransfer.setData("text/plain", String(event.id));
                      setDraggingEvent(event);
                    }}
                    onDragEnd={() => {
                      setDraggingEvent(null);
                      setDropDate(null);
                    }}
                    className={cn("cursor-pointer", canDrag && event.can_manage ? "cursor-grab active:cursor-grabbing" : "")}
                  >
                    <EventChip event={event} onClick={() => onSelectEvent(event)} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
