import type { TemplatePreviewResponse } from "../../features/templates/types";
import { formatDate } from "../../lib/utils";
import Badge from "../ui/Badge";

interface TemplatePreviewPanelProps {
  preview: TemplatePreviewResponse | null;
}

export default function TemplatePreviewPanel({ preview }: TemplatePreviewPanelProps) {
  if (!preview) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
        Generate a preview to inspect created events and duplicate conflicts.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Badge tone="neutral">Requested: {preview.summary.total_requested}</Badge>
        <Badge tone="success">Creatable: {preview.summary.total_creatable}</Badge>
        <Badge tone={preview.summary.total_conflicts ? "warning" : "neutral"}>
          Conflicts: {preview.summary.total_conflicts}
        </Badge>
      </div>

      <div className="grid gap-3">
        {preview.items.map((item) => (
          <div key={item.index} className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-slate-900">{item.title}</p>
              <Badge tone={item.conflict ? "warning" : "success"}>{item.conflict ? "Conflict" : "Ready"}</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {formatDate(item.start_date)} to {formatDate(item.end_date)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
