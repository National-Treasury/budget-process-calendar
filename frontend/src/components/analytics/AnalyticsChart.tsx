import type { DashboardTrends, CompletionBreakdown } from "../../features/analytics/types";
import ChartWidget from "./ChartWidget";

interface AnalyticsChartProps {
  title: string;
  description: string;
  trends?: DashboardTrends;
  breakdown?: CompletionBreakdown[];
}

export default function AnalyticsChart({ title, description, trends, breakdown }: AnalyticsChartProps) {
  return (
    <ChartWidget
      title={title}
      description={description}
      bars={
        trends
          ? trends.periods.map((period) => ({
              key: period.month,
              label: period.label,
              value: period.total_events,
              secondaryValue: period.completed_events,
            }))
          : undefined
      }
      progress={
        breakdown
          ? breakdown.map((item) => ({
              key: item.label,
              label: item.label,
              value: item.completed_events,
              total: item.total_events,
            }))
          : undefined
      }
    />
  );
}
