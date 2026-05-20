import type { CalendarMonthlyDay, CalendarEventSummary } from "../../features/calendar/types";
import { formatDate, cn } from "../../lib/utils";
import { getProcessTypeStyles } from "./processTypeColors";
import HolidayBadge from "./HolidayBadge";

interface CalendarListViewProps {
  days: CalendarMonthlyDay[];
  onSelectEvent: (event: CalendarEventSummary) => void;
  showProcessOwner?: boolean;
}

export default function CalendarListView({ days, onSelectEvent, showProcessOwner = true }: CalendarListViewProps) {
  const daysWithEvents = days.filter((day) => day.events.length > 0 || day.holidays.length > 0);

  if (daysWithEvents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <svg className="h-8 w-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <h3 className="mt-4 text-lg font-semibold text-slate-900">No items found</h3>
        <p className="mt-1 text-sm text-slate-500">There are no activities or public holidays scheduled for the selected period or filters.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {daysWithEvents.map((day) => (
        <div key={day.date} className="relative">
          {/* Date Header */}
          <div className="sticky top-0 z-10 -mx-4 bg-slate-50/80 px-4 py-2 backdrop-blur-md rounded-xl md:mx-0 md:px-0 md:py-4 md:bg-transparent md:backdrop-blur-none">
            <div className="flex items-center gap-4">
              <div className="flex flex-col">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-treasury-700">
                  {new Date(day.date).toLocaleDateString("en-ZA", { weekday: "long" })}
                </span>
                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  {formatDate(day.date)}
                </h3>
              </div>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
          </div>

          {/* Events List */}
          <div className="mt-4 grid gap-3">
            {day.holidays.map((holiday) => (
              <div key={`holiday-${holiday.id}-${day.date}`} className="rounded-2xl border border-[#8C1603]/20 bg-white px-4 py-3">
                <HolidayBadge holiday={holiday} />
              </div>
            ))}
            {day.events.map((event) => {
              const { style, isDarkText } = getProcessTypeStyles(event.process_type_color);
              
              return (
                <button
                  key={event.id}
                  onClick={() => onSelectEvent(event)}
                  className="group relative flex flex-col items-start gap-4 rounded-3xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-treasury-200 hover:shadow-xl hover:shadow-treasury-500/5 active:scale-[0.99] md:flex-row md:items-center"
                >
                  {/* Process Color Bar */}
                  <div 
                    className="absolute left-0 top-0 h-full w-1.5 rounded-l-3xl opacity-80" 
                    style={{ backgroundColor: style.backgroundColor }}
                  />

                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                       <span 
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider",
                          isDarkText ? "text-slate-900" : "text-white"
                        )}
                        style={style}
                      >
                        {event.process_type_name}
                      </span>
                      {event.all_day && (
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">All Day</span>
                      )}
                    </div>
                    <h4 className="text-lg font-bold text-slate-900 group-hover:text-treasury-700 transition-colors">
                      {event.title}
                    </h4>
                    {event.description && (
                      <p className="line-clamp-2 text-sm text-slate-500">{event.description}</p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 pr-2">
                    {showProcessOwner ? (
                      <span className="text-xs font-medium text-slate-400">{event.process_owner_name}</span>
                    ) : null}
                  </div>
                  
                  <div className="hidden h-10 w-10 items-center justify-center rounded-2xl bg-slate-50 text-slate-400 transition-all group-hover:bg-treasury-700 group-hover:text-white md:flex">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
