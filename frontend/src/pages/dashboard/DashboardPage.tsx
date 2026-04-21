import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AnalyticsDashboard from "../../components/analytics/AnalyticsDashboard";
import ChartWidget from "../../components/analytics/ChartWidget";
import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageCard from "../../components/ui/PageCard";
import Select from "../../components/ui/Select";
import ViewerDashboard from "../../components/dashboard/ViewerDashboard";
import { getDashboardCompletionRate, getDashboardOverdueRate, getDashboardTrends } from "../../features/analytics/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { listHolidays } from "../../features/holidays/api";
import { listProcessOwners } from "../../features/process-owners/api";
import { getStoredUser } from "../../lib/auth";
import { formatNumber } from "../../lib/utils";

export default function DashboardPage() {
  const user = getStoredUser();
  const isViewer = !user || user.role === "VIEWER";

  const [financialYearFilter, setFinancialYearFilter] = useState("");
  const [groupBy, setGroupBy] = useState("process_type");

  const yearsQuery = useQuery({ 
    queryKey: ["dashboard", "financial-years"], 
    queryFn: () => listFinancialYears({ page_size: 100 }),
    enabled: !isViewer // Disable expensive queries for viewers
  });
  const ownersQuery = useQuery({ 
    queryKey: ["dashboard", "process-owners"], 
    queryFn: () => listProcessOwners({ page_size: 100 }),
    enabled: !isViewer
  });
  const holidaysQuery = useQuery({ 
    queryKey: ["dashboard", "holidays"], 
    queryFn: () => listHolidays({ page_size: 100 }),
    enabled: !isViewer
  });
  const trendsQuery = useQuery({
    queryKey: ["dashboard", "trends", financialYearFilter],
    queryFn: () => getDashboardTrends({ financial_year: financialYearFilter || undefined }),
    enabled: !isViewer
  });
  const completionQuery = useQuery({
    queryKey: ["dashboard", "completion-rate", financialYearFilter, groupBy],
    queryFn: () =>
      getDashboardCompletionRate({
        financial_year: financialYearFilter || undefined,
        group_by: groupBy,
      }),
    enabled: !isViewer
  });
  const overdueQuery = useQuery({
    queryKey: ["dashboard", "overdue-rate", financialYearFilter],
    queryFn: () =>
      getDashboardOverdueRate({
        financial_year: financialYearFilter || undefined,
      }),
    enabled: !isViewer
  });

  const yearOptions = useMemo(
    () => (yearsQuery.data?.items ?? []).map((year) => ({ label: year.name, value: year.id })),
    [yearsQuery.data],
  );
  const activeYearLabel = useMemo(
    () =>
      yearsQuery.data?.items.find((year) => year.id === Number(financialYearFilter))?.name ??
      yearsQuery.data?.items.find((year) => year.is_active)?.name ??
      "No active year",
    [financialYearFilter, yearsQuery.data],
  );

  const isLoading =
    yearsQuery.isLoading ||
    ownersQuery.isLoading ||
    holidaysQuery.isLoading ||
    trendsQuery.isLoading ||
    completionQuery.isLoading ||
    overdueQuery.isLoading;
  const hasError =
    yearsQuery.isError ||
    ownersQuery.isError ||
    holidaysQuery.isError ||
    trendsQuery.isError ||
    completionQuery.isError ||
    overdueQuery.isError;

  const cards = [
    { label: "Tracked Processes", value: formatNumber(completionQuery.data?.total_events) },
    // { label: "Completed Processes", value: formatNumber(completionQuery.data?.completed_events) },
    //{ label: "Completion Rate", value: `${completionQuery.data?.completion_rate ?? 0}%` },
    // { label: "Overdue Rate", value: `${overdueQuery.data?.overdue_rate ?? 0}%` },
    // { label: "Due In 7 Days", value: formatNumber(overdueQuery.data?.due_within_7_days) },
    { label: "Active Financial Year", value: activeYearLabel },
    { label: "Process Owners", value: formatNumber(ownersQuery.data?.total) },
    { label: "Holidays", value: formatNumber(holidaysQuery.data?.total) }
  ];

  return (
    <AppShell>
      <PageContainer
        title={isViewer ? "Budget Process Portal" : "Analytics Dashboard"}
        description={isViewer ? "" : ""}
      >
        {isViewer ? (
          <ViewerDashboard />
        ) : (
          <>
            <PageCard className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_220px]">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-orange-600">Analytics filters</p>
              </div>
              <Select
                label="Financial year"
                placeholder="All financial years"
                options={yearOptions}
                value={financialYearFilter}
                onChange={(event) => setFinancialYearFilter(event.target.value)}
              />
              <Select
                label="Completion grouping"
                options={[
                  { label: "Process Type", value: "process_type" },
                  { label: "Process Owner", value: "process_owner" },
                ]}
                value={groupBy}
                onChange={(event) => setGroupBy(event.target.value)}
              />
            </PageCard>

            {isLoading ? <LoadingState message="Loading advanced dashboard analytics..." /> : null}
            {hasError ? <ErrorState message="The dashboard analytics could not be loaded right now." /> : null}

            {!isLoading && !hasError ? (
              <AnalyticsDashboard cards={cards}>
                <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
                  {/* ChartWidgets (currently commented out in original) */}
                </div>

                <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                  {/* More ChartWidgets */}
                </div>
              </AnalyticsDashboard>
            ) : null}
          </>
        )}
      </PageContainer>
    </AppShell>
  );
}
