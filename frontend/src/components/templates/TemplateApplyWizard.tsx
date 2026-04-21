import { useState } from "react";
import type { TemplateApplyPayload } from "../../features/templates/api";
import type { TemplatePreviewResponse } from "../../features/templates/types";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Select from "../ui/Select";
import TemplatePreviewPanel from "./TemplatePreviewPanel";

interface TemplateApplyWizardProps {
  templateName: string;
  financialYearOptions: SelectOption[];
  processOwnerOptions: SelectOption[];
  onPreview: (payload: TemplateApplyPayload) => Promise<TemplatePreviewResponse>;
  onApply: (payload: TemplateApplyPayload) => Promise<void>;
  isPreviewing: boolean;
  isApplying: boolean;
  error?: string;
  onClose: () => void;
}

export default function TemplateApplyWizard({
  templateName,
  financialYearOptions,
  processOwnerOptions,
  onPreview,
  onApply,
  isPreviewing,
  isApplying,
  error,
  onClose,
}: TemplateApplyWizardProps) {
  const [financialYearId, setFinancialYearId] = useState<string>("");
  const [anchorDate, setAnchorDate] = useState<string>("");
  const [count, setCount] = useState<number>(1);
  const [titleOverride, setTitleOverride] = useState("");
  const [ownerOverride, setOwnerOverride] = useState("");
  const [reminderOverride, setReminderOverride] = useState("");
  const [statusOverride, setStatusOverride] = useState("");
  const [preview, setPreview] = useState<TemplatePreviewResponse | null>(null);

  async function handlePreview() {
    const payload: TemplateApplyPayload = {
      financial_year_id: Number(financialYearId),
      anchor_date: anchorDate,
      count,
      overrides: {
        title: titleOverride || undefined,
        process_owner: ownerOverride ? Number(ownerOverride) : undefined,
        reminder_days: reminderOverride ? Number(reminderOverride) : undefined,
        status: statusOverride
          ? (statusOverride as "draft" | "active" | "completed" | "cancelled")
          : undefined,
      },
    };
    const result = await onPreview(payload);
    setPreview(result);
  }

  async function handleApply() {
    const payload: TemplateApplyPayload = {
      financial_year_id: Number(financialYearId),
      anchor_date: anchorDate,
      count,
      overrides: {
        title: titleOverride || undefined,
        process_owner: ownerOverride ? Number(ownerOverride) : undefined,
        reminder_days: reminderOverride ? Number(reminderOverride) : undefined,
        status: statusOverride
          ? (statusOverride as "draft" | "active" | "completed" | "cancelled")
          : undefined,
      },
    };
    await onApply(payload);
    onClose();
  }

  const canRun = !!financialYearId && !!anchorDate;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700">
        Applying template: <span className="font-medium text-slate-900">{templateName}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Select
          label="Financial year"
          placeholder="Select year"
          options={financialYearOptions}
          value={financialYearId}
          onChange={(event) => setFinancialYearId(event.target.value)}
        />
        <Input type="date" label="Anchor date" value={anchorDate} onChange={(event) => setAnchorDate(event.target.value)} />
        <Input
          type="number"
          min={1}
          max={50}
          label="Count"
          value={count}
          onChange={(event) => setCount(Number(event.target.value || 1))}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Input label="Title override" value={titleOverride} onChange={(event) => setTitleOverride(event.target.value)} />
        <Select
          label="Owner override"
          placeholder="Use template default owner"
          options={processOwnerOptions}
          value={ownerOverride}
          onChange={(event) => setOwnerOverride(event.target.value)}
        />
        <Input
          type="number"
          min={0}
          label="Reminder override"
          value={reminderOverride}
          onChange={(event) => setReminderOverride(event.target.value)}
        />
        <Select
          label="Status override"
          placeholder="Use template default status"
          options={[
            { label: "Draft", value: "draft" },
            { label: "Active", value: "active" },
            { label: "Completed", value: "completed" },
            { label: "Cancelled", value: "cancelled" },
          ]}
          value={statusOverride}
          onChange={(event) => setStatusOverride(event.target.value)}
        />
      </div>

      <TemplatePreviewPanel preview={preview} />

      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button variant="secondary" onClick={() => void handlePreview()} disabled={!canRun || isPreviewing || isApplying}>
          {isPreviewing ? "Previewing..." : "Preview"}
        </Button>
        <Button onClick={() => void handleApply()} disabled={!canRun || isApplying}>
          {isApplying ? "Applying..." : "Apply template"}
        </Button>
      </div>
    </div>
  );
}
