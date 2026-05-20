import type { CalendarEventSummary } from "../../features/calendar/types";
import { cn } from "../../lib/utils";
import { getProcessTypeStyles } from "./processTypeColors";


export default function EventChip({
  event,
  onClick,
  compact = false,
}: {
  event: CalendarEventSummary;
  onClick: () => void;
  compact?: boolean;
}) {
  const { style } = getProcessTypeStyles(event.process_type_color);
  const baseClasses = "w-full rounded-md border-b-2 px-2.5 py-1.5 text-left text-xs font-semibold text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-treasury-500 shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]";
  const compactClasses = "px-1.5 py-0.5 text-[9px] leading-tight";

  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      className={cn(baseClasses, compact && compactClasses)}
      title={event.description ? `${event.title}\n\n${event.description}` : event.title}
    >
      <span className="block truncate">{event.title}</span>
    </button>
  );
}
