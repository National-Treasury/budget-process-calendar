import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { getMonthlyCalendar } from "../../features/calendar/api";
import type { CalendarEventSummary } from "../../features/calendar/types";
import { listFinancialYears } from "../../features/financial-years/api";
import { getProcessTypeStyles } from "../calendar/processTypeColors";
import { getStoredUser } from "../../lib/auth";
import { formatDate } from "../../lib/utils";
import Badge from "../ui/Badge";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";
import PageCard from "../ui/PageCard";
import Button from "../ui/Button";

interface ViewerUpcomingEvent extends CalendarEventSummary {
  feed_date: string;
}

function getLocalIsoDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMonthsBetween(start: Date, end: Date) {
  const months: Array<{ year: number; month: number }> = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1);

  while (cursor <= endMonth) {
    months.push({
      year: cursor.getFullYear(),
      month: cursor.getMonth() + 1,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return months;
}

function isSubmissionEvent(event: CalendarEventSummary) {
  const searchableText = [event.title, event.description, event.process_type_name].join(" ").toLowerCase();
  return searchableText.includes("submission") || searchableText.includes("submit");
}

export default function ViewerDashboard() {
  const navigate = useNavigate();
  const isAnonymous = !getStoredUser();
  const now = new Date();
  const today = getLocalIsoDate(now);
  const endDate = new Date(now);
  endDate.setMonth(endDate.getMonth() + 3);
  const upcomingEndDate = getLocalIsoDate(endDate);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const upcomingMonths = getMonthsBetween(now, endDate);

  const upcomingQuery = useQuery({
    queryKey: ["dashboard", "upcoming-events", today, upcomingEndDate],
    queryFn: async () => {
      const monthlyData = await Promise.all(
        upcomingMonths.map((month) => getMonthlyCalendar({ year: month.year, month: month.month, process_category: "external" }, { publicRequest: true })),
      );

      const byEventId = new Map<number, ViewerUpcomingEvent>();
      const allDays = monthlyData.flatMap((monthData) => monthData.days);

      allDays.forEach((day) => {
        day.events.forEach((event) => {
          const feedDate = event.start_date || day.date;
          if (!feedDate || feedDate < today || feedDate > upcomingEndDate || !isSubmissionEvent(event)) {
            return;
          }

          const existing = byEventId.get(event.id);
          if (!existing || feedDate < existing.feed_date) {
            byEventId.set(event.id, {
              ...event,
              feed_date: feedDate,
            });
          }
        });
      });

      return Array.from(byEventId.values())
        .sort((a, b) => a.feed_date.localeCompare(b.feed_date) || a.title.localeCompare(b.title));
    },
  });

  const yearsQuery = useQuery({
    queryKey: ["dashboard", "active-year"],
    queryFn: () => listFinancialYears({ page_size: 100 }),
  });

  const activeYear = yearsQuery.data?.items.find((y) => y.is_active);

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="relative overflow-hidden rounded-2xl border border-[#254a25] bg-[#07170c] px-6 py-6 text-white shadow-xl">
        <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-treasury-gold">Public Portal</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              National Budget{" "}
              <span className="text-treasury-gold">Process Calendar</span>
            </h1>
            <p className="mt-3 text-sm font-medium leading-6 text-treasury-50/80 md:text-base">
              Stay informed about critical budget milestones, departmental processes, and official public holidays.
              View the complete schedule and track upcoming deadlines through our public transparency portal.
            </p>
            
            <div className="mt-6 flex flex-wrap gap-3">
              <Button 
                onClick={() => navigate("/calendar")}
                variant="secondary"
                className="h-11 rounded-xl px-5 text-sm font-bold"
              >
                Go to Calendar
              </Button>
            </div>
          </div>
          
          <div className="hidden lg:block lg:w-64">
            {activeYear && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <span className="text-xs font-bold text-treasury-gold">Current Cycle</span>
                <p className="mt-2 text-2xl font-bold">{activeYear.name}</p>
                <div className="mt-3 flex items-center justify-between text-xs font-bold text-treasury-50/60">
                  <span>Starts: {formatDate(activeYear.start_date)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Upcoming Activities Feed */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Upcoming Activities</h2>
            <Button variant="ghost" onClick={() => navigate("/calendar")} className="p-0 font-bold text-treasury-700 hover:bg-transparent hover:text-treasury-900">View all</Button>
          </div>

          {upcomingQuery.isLoading ? (
            <LoadingState message="Loading activities..." />
          ) : upcomingQuery.isError ? (
            <ErrorState message="Upcoming activities could not be loaded right now." onRetry={() => upcomingQuery.refetch()} />
          ) : (upcomingQuery.data ?? []).length > 0 ? (
            <div className="grid gap-4">
              {(upcomingQuery.data ?? []).map((event) => {
                const { style } = getProcessTypeStyles(event.process_type_color);
                const eventDate = new Date(event.feed_date);
                return (
                  <PageCard key={event.id} className="group relative transition-all hover:scale-[1.01] hover:shadow-xl">
                    <div className="absolute left-0 top-0 h-full w-1.5 rounded-l-3xl" style={{ backgroundColor: style.backgroundColor }} />
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                          {eventDate.toLocaleDateString("en-ZA", { weekday: "long", month: "long", day: "numeric" })}
                        </span>
                        <h4 className="text-xl font-black text-slate-900 leading-tight transition-colors group-hover:text-treasury-700">
                          {event.title}
                        </h4>
                        <div className="mt-1 flex items-center gap-2">
                          <Badge tone="neutral" className="text-[9px] font-black uppercase tracking-tighter">
                            {event.process_type_name}
                          </Badge>
                          {!isAnonymous ? (
                            <span className="text-xs font-bold text-slate-400">{event.process_owner_name}</span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge tone={event.status === "completed" ? "success" : "neutral"} className="capitalize">
                          {event.status}
                        </Badge>
                      </div>
                    </div>
                  </PageCard>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center">
              <p className="text-slate-500 font-medium">No upcoming submissions found for the next 3 months.</p>
            </div>
          )}
        </div>

        {/* Quick Info / Stats Card */}
        <div className="space-y-4">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight px-2">Quick Access</h2>
          <div className="grid gap-4">
             <button 
                onClick={() => navigate("/calendar?view=monthly")}
                className="flex items-center gap-4 rounded-[2rem] border border-treasury-100 bg-treasury-50 p-6 text-left transition-all hover:bg-treasury-100"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-treasury-700 shadow-sm shadow-treasury-900/10">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                   <h5 className="font-bold text-slate-900 italic">Monthly View</h5>
                   <p className="text-xs text-slate-500 font-medium mt-0.5">Explore the full month grid</p>
                </div>
             </button>

             <button 
                onClick={() => navigate("/calendar?view=annual")}
                className="flex items-center gap-4 rounded-[2rem] border border-amber-100 bg-amber-50 p-6 text-left transition-all hover:bg-amber-100"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-treasury-gold shadow-sm shadow-amber-900/10">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                   <h5 className="font-bold text-slate-900 italic">Annual Report</h5>
                   <p className="text-xs text-slate-500 font-medium mt-0.5">Full financial year overview</p>
                </div>
             </button>
          </div>
        </div>
      </div>
    </div>
  );
}
