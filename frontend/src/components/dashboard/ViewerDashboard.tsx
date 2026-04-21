import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { getMonthlyCalendar } from "../../features/calendar/api";
import type { CalendarEventSummary } from "../../features/calendar/types";
import { listFinancialYears } from "../../features/financial-years/api";
import { getProcessTypeStyles } from "../calendar/processTypeColors";
import { formatDate } from "../../lib/utils";
import Badge from "../ui/Badge";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";
import PageCard from "../ui/PageCard";
import Button from "../ui/Button";

interface ViewerUpcomingEvent extends CalendarEventSummary {
  feed_date: string;
}

export default function ViewerDashboard() {
  const navigate = useNavigate();
  const now = new Date();
  const today = now.toISOString().split("T")[0];
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const nextMonthDate = new Date(currentYear, currentMonth, 1);
  const nextMonth = {
    year: nextMonthDate.getFullYear(),
    month: nextMonthDate.getMonth() + 1,
  };

  const upcomingQuery = useQuery({
    queryKey: ["dashboard", "upcoming-events", currentYear, currentMonth],
    queryFn: async () => {
      const [currentMonthData, nextMonthData] = await Promise.all([
        getMonthlyCalendar({ year: currentYear, month: currentMonth }),
        getMonthlyCalendar({ year: nextMonth.year, month: nextMonth.month }),
      ]);

      const byEventId = new Map<number, ViewerUpcomingEvent>();
      const allDays = [...currentMonthData.days, ...nextMonthData.days];

      allDays.forEach((day) => {
        day.events.forEach((event) => {
          const feedDate = event.start_date || day.date;
          if (!feedDate || feedDate < today) {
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
        .sort((a, b) => a.feed_date.localeCompare(b.feed_date) || a.title.localeCompare(b.title))
        .slice(0, 5);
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
      <div className="relative overflow-hidden rounded-[2.5rem] bg-slate-900 px-8 py-12 text-white shadow-2xl">
        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-black uppercase tracking-[0.3em] text-orange-400">Public Portal</p>
            <h1 className="mt-4 text-4xl font-black tracking-tight md:text-5xl lg:text-6xl">
              National Budget <br />
              <span className="text-orange-500">Process Calendar</span>
            </h1>
            <p className="mt-6 text-lg font-medium text-slate-300 leading-relaxed">
              Stay informed about critical budget milestones, departmental processes, and official holidays. 
              View the complete schedule and track upcoming deadlines through our public transparency portal.
            </p>
            
            <div className="mt-10 flex flex-wrap gap-4">
              <Button 
                onClick={() => navigate("/calendar")}
                className="bg-orange-500 text-white hover:bg-orange-600 h-14 px-8 rounded-2xl text-lg font-bold shadow-xl shadow-orange-500/20"
              >
                Go to Calendar
              </Button>
              <Button 
                variant="ghost"
                onClick={() => navigate("/help")}
                className="h-14 rounded-2xl !border-white/30 !bg-transparent px-8 text-lg font-bold !text-white hover:!bg-white/10"
              >
                How it works
              </Button>
            </div>
          </div>
          
          <div className="hidden lg:block lg:max-w-xs">
            {activeYear && (
              <div className="rounded-3xl bg-white/5 p-6 backdrop-blur-md ring-1 ring-white/10">
                <span className="text-[10px] font-black uppercase tracking-widest text-orange-400">Current Cycle</span>
                <p className="mt-2 text-3xl font-black">{activeYear.name}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-400 font-bold">
                  <span>Starts: {formatDate(activeYear.start_date)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Decorative background elements */}
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-orange-600/10 blur-[100px]" />
        <div className="absolute -bottom-40 -left-40 h-[30rem] w-[30rem] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Upcoming Activities Feed */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Upcoming Activities</h2>
            <Button variant="ghost" onClick={() => navigate("/calendar")} className="text-orange-600 font-bold p-0">View all</Button>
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
                        <h4 className="text-xl font-black text-slate-900 leading-tight group-hover:text-orange-600 transition-colors">
                          {event.title}
                        </h4>
                        <div className="mt-1 flex items-center gap-2">
                          <Badge tone="neutral" className="text-[9px] font-black uppercase tracking-tighter">
                            {event.process_type_name}
                          </Badge>
                          <span className="text-xs font-bold text-slate-400">{event.process_owner_name}</span>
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
              <p className="text-slate-500 font-medium">No upcoming activities found for the current period.</p>
            </div>
          )}
        </div>

        {/* Quick Info / Stats Card */}
        <div className="space-y-4">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight px-2">Quick Access</h2>
          <div className="grid gap-4">
             <button 
                onClick={() => navigate("/calendar?view=monthly")}
                className="flex items-center gap-4 p-6 rounded-[2rem] bg-orange-50 border border-orange-100 hover:bg-orange-100 transition-all text-left"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-orange-600 shadow-sm shadow-orange-500/10">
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
                className="flex items-center gap-4 p-6 rounded-[2rem] bg-blue-50 border border-blue-100 hover:bg-blue-100 transition-all text-left"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-sm shadow-blue-500/10">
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
          
          <div className="p-8 rounded-[2.5rem] bg-slate-50 border border-slate-100 mt-6 mt-0">
             <h3 className="font-black text-slate-950 uppercase tracking-widest text-[10px]">Portal Support</h3>
             <p className="mt-4 text-sm text-slate-600 leading-relaxed font-medium">
                If you are an official user and need administrative access to manage processes, please use the **Login** button in the header.
             </p>
             <Button 
                variant="ghost" 
                onClick={() => navigate("/help")}
                className="mt-6 text-orange-600 font-black p-0 hover:bg-transparent"
              >
                Learn More About Access →
              </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
