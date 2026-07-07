import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AppShell from "../../components/layout/AppShell";
import AnnualCalendarGrid from "../../components/calendar/AnnualCalendarGrid";
import OutlookCalendarGrid from "../../components/calendar/OutlookCalendarGrid";
import CalendarListView from "../../components/calendar/CalendarListView";
import CalendarEmptyState from "../../components/calendar/CalendarEmptyState";
import CalendarFilterPanel, { type CalendarFilterValues } from "../../components/calendar/CalendarFilterPanel";
import CalendarLegend from "../../components/calendar/CalendarLegend";
import CalendarLoadingState from "../../components/calendar/CalendarLoadingState";
import CalendarToolbar from "../../components/calendar/CalendarToolbar";
import EventDetailModal from "../../components/calendar/EventDetailModal";
import MonthNavigator from "../../components/calendar/MonthNavigator";
import { getProcessTypeStyles } from "../../components/calendar/processTypeColors";
import ErrorState from "../../components/ui/ErrorState";
import PageCard from "../../components/ui/PageCard";
import ExportButtonGroup from "../../components/reports/ExportButtonGroup";
import { useAnnualCalendar, useMonthlyCalendar } from "../../features/calendar/hooks";
import { getMonthLabel, shiftMonth } from "../../features/calendar/utils";
import { moveEvent, searchEvents } from "../../features/events/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { getAccessToken, getStoredUser } from "../../lib/auth";
import { cn, getErrorMessage, hasRole } from "../../lib/utils";
import type { CalendarAnnualResponse, CalendarEventSummary, CalendarMonthlyResponse } from "../../features/calendar/types";
import type { CalendarEvent, FinancialYear } from "../../types";

type ViewMode = "monthly" | "annual";
type DisplayMode = "grid" | "list";

const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

function getYearMonthFromIsoDate(value: string): { year: number; month: number } | null {
  const [yearPart, monthPart] = value.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

function resolveMonthYearForFinancialYear(
  startDate: string,
  endDate: string,
  preferredMonth: number,
): { year: number; month: number } | null {
  const start = getYearMonthFromIsoDate(startDate);
  const end = getYearMonthFromIsoDate(endDate);
  if (!start || !end) {
    return null;
  }

  const month = Number.isFinite(preferredMonth) && preferredMonth >= 1 && preferredMonth <= 12 ? preferredMonth : start.month;
  const startToken = start.year * 100 + start.month;
  const endToken = end.year * 100 + end.month;

  for (let candidateYear = start.year; candidateYear <= end.year; candidateYear += 1) {
    const candidateToken = candidateYear * 100 + month;
    if (candidateToken >= startToken && candidateToken <= endToken) {
      return { year: candidateYear, month };
    }
  }

  return { year: start.year, month: start.month };
}

function getLocalIsoDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function findFinancialYearForDate(financialYears: FinancialYear[] | undefined, value: Date): FinancialYear | undefined {
  const isoDate = getLocalIsoDate(value);
  return financialYears?.find((financialYear) => financialYear.start_date <= isoDate && financialYear.end_date >= isoDate);
}

function findFinancialYearForDisplayedMonth(financialYears: FinancialYear[] | undefined, year: number, month: number): FinancialYear | undefined {
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return undefined;
  }
  const monthIsoDate = `${year}-${String(month).padStart(2, "0")}-01`;
  return financialYears?.find((financialYear) => financialYear.start_date <= monthIsoDate && financialYear.end_date >= monthIsoDate);
}

function getMonthToken(year: number, month: number) {
  return year * 100 + month;
}

function getFinancialYearBoundaryTokens(financialYear: FinancialYear | undefined) {
  if (!financialYear) {
    return null;
  }

  const start = getYearMonthFromIsoDate(financialYear.start_date);
  const end = getYearMonthFromIsoDate(financialYear.end_date);
  if (!start || !end) {
    return null;
  }

  return {
    start: getMonthToken(start.year, start.month),
    end: getMonthToken(end.year, end.month),
  };
}

function clampMonthToFinancialYear(
  targetYear: number,
  targetMonth: number,
  financialYear: FinancialYear | undefined,
): { year: number; month: number } | null {
  const bounds = getFinancialYearBoundaryTokens(financialYear);
  if (!bounds) {
    return { year: targetYear, month: targetMonth };
  }

  const targetToken = getMonthToken(targetYear, targetMonth);
  if (targetToken < bounds.start) {
    const start = getYearMonthFromIsoDate(financialYear?.start_date ?? "");
    return start ? { year: start.year, month: start.month } : null;
  }
  if (targetToken > bounds.end) {
    const end = getYearMonthFromIsoDate(financialYear?.end_date ?? "");
    return end ? { year: end.year, month: end.month } : null;
  }

  return { year: targetYear, month: targetMonth };
}

function unallocatedWindowMatchesMonth(windowValue: string | null | undefined, month: number) {
  if (!windowValue?.trim()) {
    return false;
  }
  return windowValue.toLowerCase().includes(MONTH_NAMES[month - 1]);
}

function getUnallocatedWindowMonthIndex(windowValue: string | null | undefined) {
  if (!windowValue?.trim()) {
    return Number.MAX_SAFE_INTEGER;
  }

  const normalized = windowValue.toLowerCase();
  const monthIndex = MONTH_NAMES.findIndex((monthName) => normalized.includes(monthName));
  return monthIndex === -1 ? Number.MAX_SAFE_INTEGER : monthIndex;
}

function applyCalendarFiltersToMonthlyData(data: CalendarMonthlyResponse, filters: CalendarFilterValues): CalendarMonthlyResponse {
  const hasEventFilters = Boolean(filters.process_type || filters.process_owner || filters.process_category || filters.summary_item);
  if (!hasEventFilters) {
    return data;
  }

  return {
    ...data,
    days: data.days.map((day) => ({
      ...day,
      events: day.events.filter((event) => {
        if (filters.process_type && String(event.process_type) !== filters.process_type) {
          return false;
        }
        if (filters.process_owner && String(event.process_owner) !== filters.process_owner) {
          return false;
        }
        if (filters.process_category && event.process_category !== filters.process_category) {
          return false;
        }
        if (filters.summary_item && String(event.summary_item) !== filters.summary_item) {
          return false;
        }
        return true;
      }),
    })),
  };
}

function applyCalendarFiltersToAnnualData(data: CalendarAnnualResponse, filters: CalendarFilterValues): CalendarAnnualResponse {
  const hasEventFilters = Boolean(filters.process_type || filters.process_owner || filters.process_category || filters.summary_item);
  if (!hasEventFilters) {
    return data;
  }

  return {
    ...data,
    months: data.months.map((month) => ({
      ...month,
      days: month.days.map((day) => ({
        ...day,
        events: day.events.filter((event) => {
          if (filters.process_type && String(event.process_type) !== filters.process_type) {
            return false;
          }
          if (filters.process_owner && String(event.process_owner) !== filters.process_owner) {
            return false;
          }
          if (filters.process_category && event.process_category !== filters.process_category) {
            return false;
          }
          if (filters.summary_item && String(event.summary_item) !== filters.summary_item) {
            return false;
          }
          return true;
        }),
      })),
    })),
  };
}

export default function CalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState<Partial<CalendarEventSummary> | null>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>("grid");
  const [dragFeedback, setDragFeedback] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const isAuthenticated = Boolean(getAccessToken() && user);
  const isAnonymous = !isAuthenticated;
  const isPublicView = isAnonymous || user?.role === "VIEWER";
  const canManageMilestones = isAuthenticated && hasRole(user?.role, ["SUPER_ADMIN", "PROCESS_ADMIN"]);
  const canUsePastDates = isAuthenticated && hasRole(user?.role, ["SUPER_ADMIN"]);

  const viewMode = (searchParams.get("view") as ViewMode) ?? "monthly";
  const today = new Date();
  const year = Number(searchParams.get("year") ?? today.getFullYear());
  const month = Number(searchParams.get("month") ?? today.getMonth() + 1);

  const filters: CalendarFilterValues = {
    financial_year: searchParams.get("financial_year") ?? "",
    process_type: searchParams.get("process_type") ?? "",
    process_owner: isPublicView ? "" : searchParams.get("process_owner") ?? "",
    process_category: isPublicView ? "external" : searchParams.get("process_category") ?? "",
    summary_item: searchParams.get("summary_item") ?? "",
  };

  const yearsQuery = useQuery({ queryKey: ["calendar-filter", "financial-years"], queryFn: () => listFinancialYears({ page_size: 100 }) });
  const typesQuery = useQuery({ queryKey: ["calendar-filter", "process-types"], queryFn: () => listProcessTypes({ page_size: 100 }) });
  const ownersQuery = useQuery({
    queryKey: ["calendar-filter", "process-owners"],
    queryFn: () => listProcessOwners({ page_size: 100 }),
    enabled: !isPublicView,
  });

  useEffect(() => {
    if (!yearsQuery.data?.items.length) {
      return;
    }

    const next = new URLSearchParams(searchParams);
    if (!filters.financial_year) {
      const currentFinancialYear = findFinancialYearForDate(yearsQuery.data.items, today);
      const defaultFinancialYear = currentFinancialYear ?? yearsQuery.data.items.find((item) => item.is_active) ?? yearsQuery.data.items[0];
      next.set("financial_year", String(defaultFinancialYear.id));
      next.set("year", String(today.getFullYear()));
      next.set("month", String(today.getMonth() + 1));
      setSearchParams(next, { replace: true });
      return;
    }

    const selectedFinancialYear = yearsQuery.data.items.find((item) => String(item.id) === filters.financial_year);
    if (selectedFinancialYear) {
      const clamped = clampMonthToFinancialYear(year, month, selectedFinancialYear);
      if (clamped && (clamped.year !== year || clamped.month !== month)) {
        next.set("year", String(clamped.year));
        next.set("month", String(clamped.month));
        setSearchParams(next, { replace: true });
      }
    }
  }, [filters.financial_year, month, searchParams, setSearchParams, today, year, yearsQuery.data]);

  const calendarQueryFilters = {
    financial_year: filters.financial_year,
    process_type: filters.process_type,
    process_owner: filters.process_owner,
    process_category: filters.process_category,
    summary_item: filters.summary_item,
  };
  const monthlyQuery = useMonthlyCalendar({ year, month, ...calendarQueryFilters }, { publicRequest: isPublicView });
  const annualQuery = useAnnualCalendar(calendarQueryFilters, { publicRequest: isPublicView });
  const unallocatedQuery = useQuery({
    queryKey: ["calendar", "unallocated", calendarQueryFilters, month, viewMode],
    queryFn: () =>
      searchEvents(
        {
          financial_year: filters.financial_year || undefined,
          process_type: filters.process_type || undefined,
          process_owner: filters.process_owner || undefined,
          process_category: isPublicView ? "external" : (filters.process_category || undefined),
          summary_item: filters.summary_item ? filters.summary_item === "true" : undefined,
          is_unallocated: true,
          unallocated_month: viewMode === "monthly" ? month : undefined,
          ordering: "title",
          page_size: 100,
        },
        { publicRequest: isPublicView },
      ),
    enabled: Boolean(filters.financial_year),
  });
  const moveEventMutation = useMutation({
    mutationFn: ({ eventId, startDate }: { eventId: number; startDate: string }) => moveEvent(eventId, startDate),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["calendar"] }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
      setDragFeedback("Event moved successfully.");
    },
    onError: (error) => {
      setDragFeedback(getErrorMessage(error, "Event move failed. Check workflow or financial-year lock rules."));
    },
  });

  const yearOptions = useMemo(() => (yearsQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })), [yearsQuery.data]);
  const typeOptions = useMemo(() => (typesQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })), [typesQuery.data]);
  const ownerOptions = useMemo(() => (ownersQuery.data?.items ?? []).map((item) => ({ label: item.name, value: item.id })), [ownersQuery.data]);
  const visibleLegendProcessTypes = useMemo(
    () =>
      (typesQuery.data?.items ?? []).filter((item) =>
        isPublicView ? !item.name.toLowerCase().includes("internal") : true,
      ),
    [isPublicView, typesQuery.data?.items],
  );
  const processCategoryOptions = isPublicView
    ? [{ label: "External", value: "external" }]
    : [
        { label: "External", value: "external" },
        { label: "Internal", value: "internal" },
      ];
  const selectedFinancialYear = useMemo(
    () => yearsQuery.data?.items.find((item) => String(item.id) === filters.financial_year),
    [filters.financial_year, yearsQuery.data?.items],
  );
  const displayedFinancialYear = useMemo(
    () => findFinancialYearForDisplayedMonth(yearsQuery.data?.items, year, month),
    [month, year, yearsQuery.data?.items],
  );
  const navigationFinancialYear = selectedFinancialYear ?? displayedFinancialYear;
  const visibleUnallocatedItems = useMemo(
    () =>
      viewMode === "monthly"
        ? (unallocatedQuery.data?.items ?? []).filter((item) => unallocatedWindowMatchesMonth(item.unallocated_window, month))
        : [...(unallocatedQuery.data?.items ?? [])].sort(
            (left, right) =>
              getUnallocatedWindowMonthIndex(left.unallocated_window) - getUnallocatedWindowMonthIndex(right.unallocated_window) ||
              left.title.localeCompare(right.title),
          ),
    [month, unallocatedQuery.data?.items, viewMode],
  );
  const displayedFinancialYearBounds = useMemo(
    () => getFinancialYearBoundaryTokens(navigationFinancialYear),
    [navigationFinancialYear],
  );
  const financialYearNote = displayedFinancialYear
    ? ``
    : undefined;
  const filteredMonthlyData = useMemo(
    () => (monthlyQuery.data ? applyCalendarFiltersToMonthlyData(monthlyQuery.data, filters) : undefined),
    [filters, monthlyQuery.data],
  );
  const filteredAnnualData = useMemo(
    () => (annualQuery.data ? applyCalendarFiltersToAnnualData(annualQuery.data, filters) : undefined),
    [annualQuery.data, filters],
  );

  function setViewMode(mode: ViewMode) {
    const next = new URLSearchParams(searchParams);
    next.set("view", mode);
    setSearchParams(next);
  }

  function updateParam(name: keyof CalendarFilterValues, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name === "financial_year" && value) {
      const selectedYear = yearsQuery.data?.items.find((item) => String(item.id) === value);
      if (selectedYear) {
        const preferredMonth = Number(next.get("month") ?? month);
        const resolved = resolveMonthYearForFinancialYear(selectedYear.start_date, selectedYear.end_date, preferredMonth);
        if (resolved) {
          next.set("year", String(resolved.year));
          next.set("month", String(resolved.month));
        }
      }
    }
    setSearchParams(next);
  }

  function resetFilters() {
    const next = new URLSearchParams(searchParams);
    ["process_type", "process_owner", "process_category", "summary_item", "status"].forEach((key) => next.delete(key));
    if (isPublicView) {
      next.set("process_category", "external");
    }
    const currentFinancialYear = findFinancialYearForDate(yearsQuery.data?.items, today);
    const defaultFinancialYear = currentFinancialYear ?? yearsQuery.data?.items.find((item) => item.is_active) ?? yearsQuery.data?.items[0];
    if (defaultFinancialYear) {
      next.set("financial_year", String(defaultFinancialYear.id));
    }
    next.set("year", String(today.getFullYear()));
    next.set("month", String(today.getMonth() + 1));
    setSearchParams(next);
  }

  function navigateMonth(delta: number) {
    const nextMonth = shiftMonth(year, month, delta);
    const clamped = clampMonthToFinancialYear(nextMonth.year, nextMonth.month, navigationFinancialYear);
    if (!clamped) {
      return;
    }
    if (clamped.year !== nextMonth.year || clamped.month !== nextMonth.month) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set("year", String(clamped.year));
    next.set("month", String(clamped.month));
    setSearchParams(next);
  }

  const disablePreviousMonth = displayedFinancialYearBounds ? getMonthToken(year, month) <= displayedFinancialYearBounds.start : false;
  const disableNextMonth = displayedFinancialYearBounds ? getMonthToken(year, month) >= displayedFinancialYearBounds.end : false;

  const handleRefresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["calendar"] }),
      queryClient.invalidateQueries({ queryKey: ["events"] }),
    ]);
  };

  return (
    <AppShell>
      <CalendarToolbar
        title={viewMode === "monthly" ? "Monthly Calendar" : "Annual Calendar"}
        description={viewMode === "monthly" 
          ? ""
          : "See the financial year at a glance, then jump straight into the month that needs attention."
        }
      >
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
                <button
                  onClick={() => setViewMode("monthly")}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                    viewMode === "monthly" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setViewMode("annual")}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                    viewMode === "annual" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  Annual
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-2xl bg-slate-100 p-1">
                  <button
                    onClick={() => setDisplayMode("grid")}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                      displayMode === "grid" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
                    </svg>
                    Grid
                  </button>
                  <button
                    onClick={() => setDisplayMode("list")}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                      displayMode === "list" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                    </svg>
                    List
                  </button>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
            {!isPublicView ? (
              <ExportButtonGroup
                filters={{
                  financial_year: filters.financial_year || undefined,
                  process_type: filters.process_type || undefined,
                  process_owner: filters.process_owner || undefined,
                  process_category: filters.process_category || undefined,
                  summary_item: filters.summary_item ? filters.summary_item === "true" : undefined,
                }}
              />
            ) : null}
            {viewMode === "monthly" ? (
              <>
                <MonthNavigator
                  label={getMonthLabel(year, month)}
                  onPrevious={() => navigateMonth(-1)}
                  onNext={() => navigateMonth(1)}
                  disablePrevious={disablePreviousMonth}
                  disableNext={disableNextMonth}
                  onToday={() => {
                    const next = new URLSearchParams(searchParams);
                    const currentFinancialYear = findFinancialYearForDate(yearsQuery.data?.items, today);
                    if (currentFinancialYear) {
                      next.set("financial_year", String(currentFinancialYear.id));
                    }
                    next.set("view", "monthly");
                    next.set("year", String(today.getFullYear()));
                    next.set("month", String(today.getMonth() + 1));
                    setSearchParams(next);
                  }}
                />
              </>
            ) : null}
            </div>
          </div>

          <CalendarFilterPanel
            values={filters}
            financialYears={yearOptions}
            processTypes={typeOptions}
            processOwners={ownerOptions}
            showFinancialYear={!isPublicView}
            showProcessOwner={!isPublicView}
            showProcessCategory={!isPublicView}
            financialYearNote={financialYearNote}
            processCategoryOptions={processCategoryOptions}
            processCategoryDisabled={isPublicView}
            onChange={updateParam}
            onReset={resetFilters}
          />
          
          <CalendarLegend processTypes={visibleLegendProcessTypes} />
          {dragFeedback ? (
            <PageCard className="border border-slate-200 bg-slate-50/80 text-sm text-slate-700">{dragFeedback}</PageCard>
          ) : null}

          <div className="mt-4">
            {viewMode === "monthly" ? (
              <>
                {monthlyQuery.isLoading && <CalendarLoadingState />}
                {monthlyQuery.isError && <ErrorState message="Monthly calendar failed to load." onRetry={() => monthlyQuery.refetch()} />}
                {filteredMonthlyData && (
                  displayMode === "grid" ? (
                    <OutlookCalendarGrid
                      year={year}
                      month={month}
                      days={filteredMonthlyData.days}
                      onSelectEvent={setSelectedEvent}
                      canDrag={canManageMilestones}
                      canCreateMilestone={canManageMilestones}
                      canUsePastDates={canUsePastDates}
                      isMoving={moveEventMutation.isPending}
                      onMoveEvent={async (calendarEvent, targetDate) => {
                        if (!calendarEvent.can_manage) {
                          setDragFeedback("You can only move processes assigned to your process types.");
                          return;
                        }
                        await moveEventMutation.mutateAsync({ eventId: calendarEvent.id, startDate: targetDate });
                      }}
                    />
                  ) : (
                    <CalendarListView 
                      days={filteredMonthlyData.days}
                      onSelectEvent={setSelectedEvent}
                      showProcessOwner={!isPublicView}
                    />
                  )
                )}
              </>
            ) : (
              <>
                {annualQuery.isLoading && <CalendarLoadingState message="Loading annual calendar..." />}
                {annualQuery.isError && <ErrorState message="Annual calendar failed to load." onRetry={() => annualQuery.refetch()} />}
                {filteredAnnualData && (
                  displayMode === "grid" ? (
                  <AnnualCalendarGrid 
                    months={filteredAnnualData.months} 
                    canCreateMilestone={canManageMilestones}
                    canUsePastDates={canUsePastDates}
                    onOpenMonth={(m) => {
                      const next = new URLSearchParams(searchParams);
                      next.set("view", "monthly");
                      next.set("year", String(m.year));
                      next.set("month", String(m.month));
                      setSearchParams(next);
                    }} 
                    onSelectEvent={setSelectedEvent} 
                  />
                  ) : (
                    <CalendarListView
                      days={filteredAnnualData.months.flatMap((annualMonth) => annualMonth.days)}
                      onSelectEvent={setSelectedEvent}
                      showProcessOwner={!isPublicView}
                    />
                  )
                )}
              </>
            )}
          </div>
          <UnallocatedDatesList
            items={visibleUnallocatedItems}
            isLoading={unallocatedQuery.isLoading}
            isError={unallocatedQuery.isError}
            onRetry={() => unallocatedQuery.refetch()}
            showProcessOwner={!isPublicView}
            title={
              viewMode === "monthly"
                ? "Budget processes without specific dates occurring during the month"
                : "Budget processes without specific dates for the financial year"
            }
            financialYearName={selectedFinancialYear?.name ?? displayedFinancialYear?.name}
            onSelectEvent={(event) => setSelectedEvent(event as CalendarEventSummary)}
          />
        </div>
      </CalendarToolbar>

      <EventDetailModal 
        event={selectedEvent} 
        open={!!selectedEvent} 
        onClose={() => setSelectedEvent(null)} 
        onSuccess={handleRefresh}
      />
    </AppShell>
  );
}

function UnallocatedDatesList({
  items,
  isLoading,
  isError,
  onRetry,
  showProcessOwner,
  title,
  financialYearName,
  onSelectEvent,
}: {
  items: CalendarEvent[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  showProcessOwner: boolean;
  title: string;
  financialYearName?: string;
  onSelectEvent: (event: CalendarEvent) => void;
}) {
  if (isError) {
    return <ErrorState message="Unallocated dates failed to load." onRetry={onRetry} />;
  }

  return (
    <PageCard>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-950">{title}</h2>
          {financialYearName ? <p className="mt-1 text-sm text-slate-500">Financial year: {financialYearName}</p> : null}
        </div>
        {isLoading ? <span className="text-sm text-slate-500">Loading...</span> : null}
      </div>
      {items.length ? (
        <div className="mt-4 grid gap-3">
          {items.map((item) => {
            const { style, isDarkText } = getProcessTypeStyles(item.process_type_color);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEvent(item)}
                className="group relative rounded-3xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-treasury-200 hover:shadow-xl hover:shadow-treasury-500/5 active:scale-[0.99]"
              >
                <div
                  className="absolute left-0 top-0 h-full w-1.5 rounded-l-3xl opacity-80"
                  style={{ backgroundColor: style.backgroundColor }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          isDarkText ? "text-slate-900" : "text-white",
                        )}
                        style={style}
                      >
                        {item.process_type_name}
                      </span>
                    </div>
                    <p className="mt-2 font-semibold text-slate-950 transition-colors group-hover:text-treasury-700">{item.title}</p>
                    <p className="mt-1 text-sm text-slate-600">{item.unallocated_window || "Date not allocated"}</p>
                    {item.description ? <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.description}</p> : null}
                  </div>
                  {/* <div className="text-right text-xs font-semibold text-slate-500">
                    {showProcessOwner ? <p className="mt-1">{item.process_owner_name}</p> : null}
                  </div> */}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}
    </PageCard>
  );
}
