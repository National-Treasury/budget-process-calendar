import PageCard from "../ui/PageCard";
import { cn } from "../../lib/utils";

export interface BarSeriesPoint {
  key: string;
  label: string;
  value: number;
  secondaryValue?: number;
}

export interface ProgressSeriesPoint {
  key: string;
  label: string;
  value: number;
  total?: number;
}

export default function ChartWidget({
  title,
  description,
  bars,
  progress,
}: {
  title: string;
  description: string;
  bars?: BarSeriesPoint[];
  progress?: ProgressSeriesPoint[];
}) {
  const maxBarValue = Math.max(...(bars?.map((item) => item.value) ?? [0]), 1);

  return (
    <PageCard className="p-6">
      <div className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.24em] text-treasury-700">{title}</p>
        <h3 className="text-2xl font-semibold text-slate-950">{description}</h3>
      </div>

      {bars ? (
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {bars.map((item) => (
            <div key={item.key} className="rounded-3xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex h-32 items-end gap-2">
                <div
                  className="w-1/2 rounded-t-full bg-slate-900"
                  style={{ height: `${Math.max((item.value / maxBarValue) * 100, 8)}%` }}
                />
                <div
                  className="w-1/2 rounded-t-full bg-treasury-500"
                  style={{ height: `${Math.max(((item.secondaryValue ?? 0) / maxBarValue) * 100, 4)}%` }}
                />
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-900">{item.label}</p>
              <p className="mt-1 text-xs text-slate-500">
                {item.value} total{item.secondaryValue !== undefined ? ` / ${item.secondaryValue} completed` : ""}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {progress ? (
        <div className="mt-6 space-y-3">
          {progress.map((item) => {
            const ratio = item.total ? (item.value / item.total) * 100 : item.value;
            return (
              <div key={item.key} className="rounded-3xl border border-slate-200 bg-white px-4 py-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-slate-900">{item.label}</p>
                    {item.total !== undefined ? (
                      <p className="mt-1 text-xs text-slate-500">
                        {item.value} of {item.total}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-lg font-semibold text-slate-950">{ratio.toFixed(1)}%</p>
                </div>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn("h-full rounded-full", ratio >= 70 ? "bg-emerald-500" : "bg-treasury-500")}
                    style={{ width: `${Math.max(ratio, 4)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </PageCard>
  );
}
