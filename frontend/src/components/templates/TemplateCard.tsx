import type { EventTemplate } from "../../features/templates/types";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

interface TemplateCardProps {
  template: EventTemplate;
  canManage: boolean;
  canApply: boolean;
  onEdit: (template: EventTemplate) => void;
  onDelete: (template: EventTemplate) => void;
  onApply: (template: EventTemplate) => void;
}

export default function TemplateCard({ template, canManage, canApply, onEdit, onDelete, onApply }: TemplateCardProps) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-950">{template.name}</h3>
          <p className="mt-1 text-sm text-slate-600">{template.description || "No description provided."}</p>
        </div>
        <Badge tone={template.is_active ? "success" : "neutral"}>{template.is_active ? "Active" : "Inactive"}</Badge>
      </div>

      <div className="mt-4 space-y-1 text-sm text-slate-600">
        <p>Title template: {template.title_template}</p>
        <p>Process type: {template.default_process_type_name || "Not set"}</p>
        <p>Process owner: {template.default_process_owner_name || "Not set"}</p>
        <p>
          Offsets: start {template.relative_start_offset_days}, end {template.relative_end_offset_days}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {canManage ? (
          <>
            <Button variant="ghost" onClick={() => onEdit(template)}>
              Edit
            </Button>
            <Button variant="danger" onClick={() => onDelete(template)}>
              Delete
            </Button>
          </>
        ) : null}
        {canApply ? (
          <Button variant="secondary" onClick={() => onApply(template)}>
            Apply
          </Button>
        ) : null}
      </div>
    </div>
  );
}
