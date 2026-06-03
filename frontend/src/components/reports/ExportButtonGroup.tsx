import { useEffect, useRef, useState } from "react";
import {
  useExportEventsCsv,
  useExportEventsPdf,
  useExportEventsXlsx,
  useExportOverdueCsv,
  useExportSummaryItemsCsv,
  useExportSummaryItemsXlsx,
  useExportUpcomingCsv,
  type ReportFilters,
} from "../../features/reports/hooks";
import Button from "../ui/Button";

interface ExportButtonGroupProps {
  filters?: ReportFilters;
}

export default function ExportButtonGroup({ filters }: ExportButtonGroupProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const exportEventsCsvMutation = useExportEventsCsv();
  const exportEventsXlsxMutation = useExportEventsXlsx();
  const exportEventsPdfMutation = useExportEventsPdf();
  const exportUpcomingMutation = useExportUpcomingCsv();
  const exportOverdueMutation = useExportOverdueCsv();
  const exportSummaryItemsCsvMutation = useExportSummaryItemsCsv();
  const exportSummaryItemsXlsxMutation = useExportSummaryItemsXlsx();

  const isBusy =
    exportEventsCsvMutation.isPending ||
    exportEventsXlsxMutation.isPending ||
    exportEventsPdfMutation.isPending ||
    exportUpcomingMutation.isPending ||
    exportOverdueMutation.isPending ||
    exportSummaryItemsCsvMutation.isPending ||
    exportSummaryItemsXlsxMutation.isPending;

  useEffect(() => {
    function onDocumentMouseDown(event: MouseEvent) {
      if (!containerRef.current) {
        return;
      }
      if (containerRef.current.contains(event.target as Node)) {
        return;
      }
      setOpen(false);
    }

    document.addEventListener("mousedown", onDocumentMouseDown);
    return () => document.removeEventListener("mousedown", onDocumentMouseDown);
  }, []);

  const exportActions: Array<{ label: string; run: () => Promise<unknown> }> = [
    {
      label: "Export CSV",
      run: () => exportEventsCsvMutation.mutateAsync(filters),
    },
    {
      label: "Export Excel",
      run: () => exportEventsXlsxMutation.mutateAsync(filters),
    },
    {
      label: "Export PDF",
      run: () => exportEventsPdfMutation.mutateAsync(filters),
    },
    {
      label: "Upcoming CSV",
      run: () => exportUpcomingMutation.mutateAsync(filters),
    },
    {
      label: "Overdue CSV",
      run: () => exportOverdueMutation.mutateAsync(filters),
    },
    {
      label: "Key processes CSV",
      run: () => exportSummaryItemsCsvMutation.mutateAsync(filters),
    },
    {
      label: "Key processes Excel",
      run: () => exportSummaryItemsXlsxMutation.mutateAsync(filters),
    },
  ];

  return (
    <div ref={containerRef} className="relative">
      <Button variant="ghost" disabled={isBusy} onClick={() => setOpen((current) => !current)}>
        {isBusy ? "Exporting..." : "Export"}
      </Button>

      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
          <div className="space-y-1">
            {exportActions.map((action) => (
              <button
                key={action.label}
                type="button"
                className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100"
                onClick={() => {
                  setOpen(false);
                  void action.run();
                }}
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
