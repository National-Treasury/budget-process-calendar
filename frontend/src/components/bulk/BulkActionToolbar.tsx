import { useState } from "react";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import Input from "../ui/Input";
import PageCard from "../ui/PageCard";
import Select from "../ui/Select";

interface BulkActionToolbarProps {
  selectedCount: number;
  ownerOptions: SelectOption[];
  typeOptions: SelectOption[];
  onDelete: () => void;
  onClear: () => void;
  onShiftDates: (days: number) => void;
  onUpdateFields: (updates: Partial<{ process_owner: number; process_type: number; reminder_days: number }>) => void;
  canDelete?: boolean;
  isApplyingFields?: boolean;
  isShifting?: boolean;
  isDeleting?: boolean;
}

export default function BulkActionToolbar({
  selectedCount,
  ownerOptions,
  typeOptions,
  onDelete,
  onClear,
  onShiftDates,
  onUpdateFields,
  canDelete = true,
  isApplyingFields,
  isShifting,
  isDeleting,
}: BulkActionToolbarProps) {
  const [shiftDays, setShiftDays] = useState("");
  const [ownerValue, setOwnerValue] = useState("");
  const [typeValue, setTypeValue] = useState("");
  const [reminderValue, setReminderValue] = useState("");

  const hasFieldUpdates = ownerValue || typeValue || reminderValue;

  return (
    <PageCard className="border border-treasury-200 bg-treasury-50/80 p-5">
      <div className="space-y-5">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-treasury-700">Bulk actions</p>
          <h3 className="mt-2 text-xl font-semibold text-slate-950">{selectedCount} event(s) selected</h3>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Shift dates or update owner/type/reminder values for selected events.
          </p>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="rounded-2xl border border-treasury-200/70 bg-white/80 p-4">
            <Input
              label="Shift dates by days"
              type="number"
              value={shiftDays}
              onChange={(event) => setShiftDays(event.target.value)}
              placeholder="e.g. 7 or -3"
            />
            <Button
              className="mt-3 w-full"
              onClick={() => {
                const parsed = Number(shiftDays);
                if (!Number.isNaN(parsed) && parsed !== 0) {
                  onShiftDates(parsed);
                }
              }}
              disabled={!shiftDays || Number(shiftDays) === 0 || isShifting}
            >
              {isShifting ? "Shifting..." : "Shift dates"}
            </Button>
          </div>

          <div className="rounded-2xl border border-treasury-200/70 bg-white/80 p-4">
            <div className="grid gap-3">
              <Select
                label="Process owner"
                placeholder="Keep existing owner"
                options={ownerOptions}
                value={ownerValue}
                onChange={(event) => setOwnerValue(event.target.value)}
              />
              <Select
                label="Process type"
                placeholder="Keep existing type"
                options={typeOptions}
                value={typeValue}
                onChange={(event) => setTypeValue(event.target.value)}
              />
              <Input
                label="Reminder days"
                type="number"
                min={0}
                value={reminderValue}
                onChange={(event) => setReminderValue(event.target.value)}
                placeholder="Keep existing reminder days"
              />
            </div>
            <Button
              className="mt-3 w-full"
              onClick={() => {
                const updates: Partial<{ process_owner: number; process_type: number; reminder_days: number }> = {};
                if (ownerValue) {
                  updates.process_owner = Number(ownerValue);
                }
                if (typeValue) {
                  updates.process_type = Number(typeValue);
                }
                if (reminderValue !== "") {
                  updates.reminder_days = Number(reminderValue);
                }
                onUpdateFields(updates);
              }}
              disabled={!hasFieldUpdates || isApplyingFields}
            >
              {isApplyingFields ? "Updating..." : "Apply field updates"}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          {canDelete ? (
            <Button variant="danger" onClick={onDelete} disabled={isDeleting}>
              {isDeleting ? "Deleting..." : "Delete selected"}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClear}>
            Clear selection
          </Button>
        </div>
      </div>
    </PageCard>
  );
}
