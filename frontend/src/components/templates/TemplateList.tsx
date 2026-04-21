import type { EventTemplate } from "../../features/templates/types";
import EmptyState from "../ui/EmptyState";
import TemplateCard from "./TemplateCard";

interface TemplateListProps {
  templates: EventTemplate[];
  canManage: boolean;
  canApply: boolean;
  onEdit: (template: EventTemplate) => void;
  onDelete: (template: EventTemplate) => void;
  onApply: (template: EventTemplate) => void;
}

export default function TemplateList({ templates, canManage, canApply, onEdit, onDelete, onApply }: TemplateListProps) {
  if (!templates.length) {
    return (
      <EmptyState
        title="No templates yet"
        description="Create a reusable template to speed up annual event setup."
      />
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {templates.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          canManage={canManage}
          canApply={canApply}
          onEdit={onEdit}
          onDelete={onDelete}
          onApply={onApply}
        />
      ))}
    </div>
  );
}
