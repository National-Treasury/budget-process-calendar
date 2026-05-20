import { useCallback, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { createHoliday, type HolidayPayload } from "../../features/holidays/api";
import type { FinancialYear, Holiday, SelectOption } from "../../types";
import Button from "../ui/Button";
import Modal from "../ui/Modal";

interface DraftHoliday {
  /** Unique key for React rendering */
  key: string;
  name: string;
  date: string;
  is_public_holiday: boolean;
  error?: string;
}

interface CopyHolidaysModalProps {
  open: boolean;
  onClose: () => void;
  holidays: Holiday[];
  financialYears: FinancialYear[];
  financialYearOptions: SelectOption[];
  onSaved: () => void;
}

/**
 * Move a date to the requested calendar year while keeping leap-day dates valid.
 * Handles leap year edge case (Feb 29 → Feb 28).
 */
function safeDateForYear(dateStr: string, year: number): string {
  const d = new Date(dateStr + "T00:00:00");
  const month = d.getMonth();
  const day = d.getDate();

  // Handle Feb 29 in a leap year → Feb 28 in a non-leap year
  const shifted = new Date(year, month, day);
  if (shifted.getMonth() !== month) {
    // Overflow happened (e.g. Feb 29 → Mar 1), so clamp to last day of intended month
    return new Date(year, month + 1, 0).toISOString().split("T")[0];
  }
  return shifted.toISOString().split("T")[0];
}

function isWithinFinancialYear(dateStr: string, financialYear: FinancialYear): boolean {
  return dateStr >= financialYear.start_date && dateStr <= financialYear.end_date;
}

function mapDateToFinancialYear(dateStr: string, sourceYear: FinancialYear, targetYear: FinancialYear): string {
  const sourceDate = new Date(dateStr + "T00:00:00");
  const sourceStart = new Date(sourceYear.start_date + "T00:00:00");
  const targetStart = new Date(targetYear.start_date + "T00:00:00");
  const yearDelta = targetStart.getFullYear() - sourceStart.getFullYear();
  const candidates = [
    safeDateForYear(dateStr, sourceDate.getFullYear() + yearDelta),
    safeDateForYear(dateStr, sourceDate.getFullYear() + yearDelta + 1),
    safeDateForYear(dateStr, sourceDate.getFullYear() + yearDelta - 1),
  ];

  return candidates.find((candidate) => isWithinFinancialYear(candidate, targetYear)) ?? candidates[0];
}

export default function CopyHolidaysModal({
  open,
  onClose,
  holidays,
  financialYears,
  financialYearOptions,
  onSaved,
}: CopyHolidaysModalProps) {
  const [sourceFyId, setSourceFyId] = useState<number | "">("");
  const [targetFyId, setTargetFyId] = useState<number | "">("");
  const [drafts, setDrafts] = useState<DraftHoliday[]>([]);
  const [step, setStep] = useState<"select" | "review">("select");
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  // Source FY options: only FYs that have at least one public holiday.
  const fyIdsWithHolidays = useMemo(() => {
    const ids = new Set(holidays.map((h) => h.financial_year));
    return ids;
  }, [holidays]);

  const sourceOptions = useMemo(
    () => financialYearOptions.filter((opt) => fyIdsWithHolidays.has(Number(opt.value))),
    [financialYearOptions, fyIdsWithHolidays],
  );

  const targetOptions = useMemo(
    () => financialYearOptions.filter((opt) => Number(opt.value) !== Number(sourceFyId)),
    [financialYearOptions, sourceFyId],
  );

  const sourceFyName = useMemo(
    () => financialYears.find((fy) => fy.id === Number(sourceFyId))?.name ?? "",
    [financialYears, sourceFyId],
  );

  const targetFyName = useMemo(
    () => financialYears.find((fy) => fy.id === Number(targetFyId))?.name ?? "",
    [financialYears, targetFyId],
  );

  const handleLoad = useCallback(() => {
    if (!sourceFyId || !targetFyId) return;
    const sourceYear = financialYears.find((fy) => fy.id === Number(sourceFyId));
    const targetYear = financialYears.find((fy) => fy.id === Number(targetFyId));
    if (!sourceYear || !targetYear) return;

    const sourceHolidays = holidays.filter((h) => h.financial_year === Number(sourceFyId));
    const loaded: DraftHoliday[] = sourceHolidays.map((h, i) => ({
      key: `draft-${i}-${Date.now()}`,
      name: h.name,
      date: mapDateToFinancialYear(h.date, sourceYear, targetYear),
      is_public_holiday: h.is_public_holiday,
    }));
    setDrafts(loaded);
    setStep("review");
  }, [sourceFyId, targetFyId, holidays, financialYears]);

  const handleUpdateDraft = useCallback((key: string, field: keyof DraftHoliday, value: string | boolean) => {
    setDrafts((prev) =>
      prev.map((d) => (d.key === key ? { ...d, [field]: value, error: undefined } : d)),
    );
  }, []);

  const handleRemoveDraft = useCallback((key: string) => {
    setDrafts((prev) => prev.filter((d) => d.key !== key));
  }, []);

  const handleSaveAll = useCallback(async () => {
    if (!targetFyId || drafts.length === 0) return;

    // Validate all dates are filled
    const hasEmpty = drafts.some((d) => !d.date);
    if (hasEmpty) {
      setDrafts((prev) =>
        prev.map((d) => (!d.date ? { ...d, error: "Date is required" } : d)),
      );
      return;
    }

    setSaving(true);
    setProgress({ current: 0, total: drafts.length });

    let created = 0;
    let failed = 0;
    const updatedDrafts = [...drafts];

    for (let i = 0; i < drafts.length; i++) {
      const draft = drafts[i];
      setProgress({ current: i + 1, total: drafts.length });
      const payload: HolidayPayload = {
        name: draft.name,
        date: draft.date,
        observed_date: null, // Let the backend auto-calculate
        financial_year: Number(targetFyId),
        is_public_holiday: draft.is_public_holiday,
      };
      try {
        await createHoliday(payload);
        created++;
        updatedDrafts[i] = { ...updatedDrafts[i], error: undefined };
      } catch (err: unknown) {
        failed++;
        const message =
          err instanceof Error ? err.message : "Failed to save";
        updatedDrafts[i] = { ...updatedDrafts[i], error: message };
      }
    }

    setSaving(false);
    setDrafts(updatedDrafts);

    if (failed === 0) {
      toast.success(`Created ${created} public holiday${created !== 1 ? "s" : ""} for ${targetFyName}.`);
      onSaved();
      handleReset();
    } else {
      toast.error(`${created} created, ${failed} failed. Fix the errors below and retry.`);
      // Remove successfully saved — keep only failed ones
      setDrafts(updatedDrafts.filter((d) => d.error));
    }
  }, [targetFyId, drafts, targetFyName, onSaved]);

  const handleReset = useCallback(() => {
    setStep("select");
    setSourceFyId("");
    setTargetFyId("");
    setDrafts([]);
    setProgress({ current: 0, total: 0 });
  }, []);

  const handleClose = useCallback(() => {
    handleReset();
    onClose();
  }, [handleReset, onClose]);

  return (
    <Modal
      open={open}
      title="Copy public holidays from another year"
      description={
        step === "select"
          ? "Select a source financial year to copy public holidays from, and a target year to copy them into."
          : "Review and correct the dates below. Nothing is saved until you click Save All."
      }
      onClose={handleClose}
    >
      {step === "select" ? (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {/* Source FY */}
            <div>
              <label className="field-label">
                Copy from
              </label>
              <select
                id="copy-source-fy"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-treasury-500 focus:ring-2 focus:ring-treasury-200"
                value={sourceFyId}
                onChange={(e) => setSourceFyId(e.target.value ? Number(e.target.value) : "")}
              >
                <option value="">Select source year</option>
                {sourceOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            {/* Target FY */}
            <div>
              <label className="field-label">
                Copy into
              </label>
              <select
                id="copy-target-fy"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-treasury-500 focus:ring-2 focus:ring-treasury-200"
                value={targetFyId}
                onChange={(e) => setTargetFyId(e.target.value ? Number(e.target.value) : "")}
              >
                <option value="">Select target year</option>
                {targetOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {sourceFyId && targetFyId ? (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
              This will load{" "}
              <strong>
                {holidays.filter((h) => h.financial_year === Number(sourceFyId)).length}
              </strong>{" "}
              public holiday(s) from <strong>{sourceFyName}</strong> and map their dates into{" "}
              <strong>{targetFyName}</strong>. You will be able to review and correct them before saving.
            </div>
          ) : null}

          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              disabled={!sourceFyId || !targetFyId}
              onClick={handleLoad}
            >
              Load public holidays
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Info banner */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <strong>Review required — </strong>
            Dates have been mapped from <strong>{sourceFyName}</strong> into{" "}
            <strong>{targetFyName}</strong>. Correct any dates that need adjustment, then click Save All.
            Observed dates will be calculated automatically.
          </div>

          {drafts.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              No public holidays to copy. All public holidays may have been saved or removed.
            </div>
          ) : (
            <div className="max-h-[400px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-3">Name</th>
                    <th className="pb-3 pr-3">Date</th>
                    <th className="pb-3 pr-3">Public</th>
                    <th className="pb-3 w-16"></th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((draft) => (
                    <tr key={draft.key} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            handleUpdateDraft(draft.key, "name", e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-treasury-500 focus:ring-2 focus:ring-treasury-200"
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="date"
                          value={draft.date}
                          onChange={(e) =>
                            handleUpdateDraft(draft.key, "date", e.target.value)
                          }
                          className={`w-full rounded-xl border bg-white px-3 py-2 text-slate-900 outline-none transition focus:ring-2 ${
                            draft.error
                              ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100"
                              : "border-slate-200 focus:border-treasury-500 focus:ring-treasury-200"
                          }`}
                        />
                        {draft.error ? (
                          <p className="mt-1 text-xs text-rose-600">{draft.error}</p>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="checkbox"
                          checked={draft.is_public_holiday}
                          onChange={(e) =>
                            handleUpdateDraft(
                              draft.key,
                              "is_public_holiday",
                              e.target.checked,
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => handleRemoveDraft(draft.key)}
                          className="rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Remove from list"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="text-sm text-slate-500">
              {saving
                ? `Saving ${progress.current} of ${progress.total}…`
                : `${drafts.length} public holiday${drafts.length !== 1 ? "s" : ""} ready to save`}
            </div>
            <div className="flex gap-3">
              <Button variant="ghost" onClick={() => setStep("select")} disabled={saving}>
                Back
              </Button>
              <Button variant="ghost" onClick={handleClose} disabled={saving}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveAll}
                disabled={saving || drafts.length === 0}
              >
                {saving ? `Saving ${progress.current}/${progress.total}…` : "Save all"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
