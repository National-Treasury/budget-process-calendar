import type { CalendarAnnualMonth, CalendarEventSummary } from "../../features/calendar/types";
import { buildMonthlyGrid, getMonthEventCount, getMonthHolidayCount, getMonthLabel, WEEKDAY_LABELS } from "../../features/calendar/utils";
import { cn } from "../../lib/utils";
import { getProcessTypeDotColor } from "./processTypeColors";

interface MonthCardProps {
  month: CalendarAnnualMonth;
  onOpenMonth: () => void;
  onSelectEvent: (event: CalendarEventSummary) => void;
  canCreateMilestone?: boolean;
  canUsePastDates?: boolean;
}

export default function MonthCard({
  month,
  onOpenMonth,
  onSelectEvent: _onSelectEvent,
  canCreateMilestone = false,
  canUsePastDates = false,
}: MonthCardProps) {
  const cells = buildMonthlyGrid(month.year, month.month, month.days);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  function isPastDate(dateValue?: string | null): boolean {
    if (!dateValue) return false;
    const candidate = new Date(`${dateValue}T00:00:00`);
    return candidate < todayStart;
  }

  return (
    <div
      onClick={onOpenMonth}
      className="group flex flex-col cursor-pointer rounded-3xl border border-slate-200 bg-white overflow-hidden transition-all hover:border-treasury-200 hover:shadow-2xl hover:shadow-treasury-500/10"
    >
      {/* Card Header - Matching Monthly Style */}
      <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-white group-hover:bg-slate-50/50 transition-colors">
        <div>
          <h3 className="text-xl font-black text-slate-900 tracking-tight group-hover:text-treasury-700 transition-colors">
            {getMonthLabel(month.year, month.month)}
          </h3>
          <div className="mt-1 flex items-center gap-2">
            <span className="flex h-1.5 w-1.5 rounded-full bg-treasury-500" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {getMonthEventCount(month)} Milestones
            </span>
          </div>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400 transition-all group-hover:bg-treasury-700 group-hover:text-white group-hover:rotate-90">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>

      {/* Weekday Header - Same as Monthly */}
      <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-900">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="py-2 text-center text-[9px] font-black uppercase tracking-[0.2em] text-slate-300">
            {label[0]}
          </div>
        ))}
      </div>

      {/* Grid Content */}
      <div className="grid grid-cols-7 flex-1 divide-x divide-y divide-slate-100">
        {cells.map((cell) => {
          const isCurrentMonth = cell.isCurrentMonth;
          const dayEvents = cell.data?.events ?? [];
          const dayHolidays = cell.data?.holidays ?? [];
          const isHoliday = isCurrentMonth && dayHolidays.length > 0;
          const isPastCell = isPastDate(cell.date);
          const primaryHoliday = dayHolidays[0];
          const extraHolidayCount = dayHolidays.length > 1 ? dayHolidays.length - 1 : 0;
          
          return (
            <div
              key={cell.key}
              className={cn(
                "group/day relative min-h-[80px] p-2 transition-colors",
                !isCurrentMonth ? "bg-slate-50/30" : "bg-white",
                "hover:bg-treasury-50/30"
              )}
            >
              <div className="flex justify-between items-start mb-1">
                <span className={cn(
                  "text-[10px] font-bold",
                  isHoliday ? "text-[#8c1603]" : (isCurrentMonth ? "text-slate-900" : "text-slate-300")
                )}>
                  {cell.dayNumber}
                </span>
                {isCurrentMonth && canCreateMilestone && (canUsePastDates || !isPastCell) ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      _onSelectEvent({ start_date: cell.date || "" } as any);
                    }}
                    className="opacity-0 group-hover/day:opacity-100 flex h-4 w-4 items-center justify-center rounded bg-slate-900 text-white hover:bg-treasury-700 transition-all"
                  >
                    <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                ) : null}
              </div>
              
              <div className="flex flex-col gap-1">
                {isHoliday && primaryHoliday ? (
                  <div
                    className="mx-auto max-w-full truncate rounded-sm border border-[#8C1603]/20 bg-white px-1 py-0.5 text-center text-[8px] font-semibold leading-none text-[#8C1603]"
                    title={primaryHoliday.name}
                  >
                    {primaryHoliday.name}
                  </div>
                ) : null}
                {isHoliday && extraHolidayCount > 0 ? (
                  <div className="text-center text-[8px] font-black text-[#8C1603]">
                    +{extraHolidayCount} more public holiday{extraHolidayCount > 1 ? "s" : ""}
                  </div>
                ) : null}
                {isCurrentMonth && dayEvents.map((event) => (
                  <div 
                    key={event.id}
                    className="h-1.5 w-full rounded-full opacity-80"
                    style={{ backgroundColor: event.process_type_color || "#64748b" }}
                    title={event.description ? `${event.title}\n\n${event.description}` : event.title}
                  />
                ))}
                {isCurrentMonth && dayEvents.length > 2 && (
                  <div className="text-[8px] font-black text-slate-400 pl-0.5">
                    +{dayEvents.length - 2}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
