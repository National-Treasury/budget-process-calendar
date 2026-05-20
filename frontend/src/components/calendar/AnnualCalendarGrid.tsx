import type { CalendarAnnualMonth, CalendarEventSummary } from "../../features/calendar/types";
import MonthCard from "./MonthCard";

export default function AnnualCalendarGrid({
  months,
  onOpenMonth,
  onSelectEvent,
  canCreateMilestone = false,
  canUsePastDates = false,
}: {
  months: CalendarAnnualMonth[];
  onOpenMonth: (month: CalendarAnnualMonth) => void;
  onSelectEvent: (event: CalendarEventSummary) => void;
  canCreateMilestone?: boolean;
  canUsePastDates?: boolean;
}) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {months.map((month) => (
        <MonthCard
          key={`${month.year}-${month.month}`}
          month={month}
          onOpenMonth={() => onOpenMonth(month)}
          onSelectEvent={onSelectEvent}
          canCreateMilestone={canCreateMilestone}
          canUsePastDates={canUsePastDates}
        />
      ))}
    </div>
  );
}
