import { useState, useEffect } from "react";
import type { CalendarEventSummary } from "../../features/calendar/types";
import { cn, formatDate, hasRole } from "../../lib/utils";
import Modal from "../ui/Modal";
import { createEvent, updateEvent, deleteEvent } from "../../features/calendar/api";
import api from "../../lib/api";
import { getStoredUser } from "../../lib/auth";
import { listProcessOwners } from "../../features/process-owners/api";
import { listProcessTypes } from "../../features/process-types/api";
import { listFinancialYears } from "../../features/financial-years/api";
import { toast } from "react-hot-toast";
import type { FinancialYear } from "../../types";

interface EventDetailModalProps {
  event: Partial<CalendarEventSummary> | null;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialDate?: string;
}

function getLocalIsoDate(input = new Date()): string {
  const year = input.getFullYear();
  const month = String(input.getMonth() + 1).padStart(2, "0");
  const day = String(input.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function EventDetailModal({
  event: initialEvent,
  open,
  onClose,
  onSuccess,
  initialDate,
}: EventDetailModalProps) {
  const user = getStoredUser();
  const canManageMilestones = hasRole(user?.role, ["SUPER_ADMIN"]);
  const todayIso = getLocalIsoDate();
  const todayStart = new Date(`${todayIso}T00:00:00`);
  const [isEditing, setIsEditing] = useState(Boolean(!initialEvent?.id && canManageMilestones));
  const [loading, setLoading] = useState(false);
  const [processTypes, setProcessTypes] = useState<any[]>([]);
  const [processOwners, setProcessOwners] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);

  const [formData, setFormData] = useState<Partial<CalendarEventSummary>>({
    title: "",
    description: "",
    start_date: initialDate || todayIso,
    end_date: initialDate || todayIso,
    all_day: true,
    status: "draft",
    process_type: undefined,
    process_owner: undefined,
    ...initialEvent
  });

  useEffect(() => {
    if (open) {
      setFormData({
        title: "",
        description: "",
        start_date: initialDate || todayIso,
        end_date: initialDate || todayIso,
        all_day: true,
        status: "active", // Default to active as seen in model default
        process_type: undefined,
        process_owner: undefined,
        financial_year: undefined,
        ...initialEvent
      });
      setIsEditing(Boolean(canManageMilestones && !initialEvent?.id));

      // Load dependencies
      Promise.all([
        listProcessTypes(),
        listProcessOwners(),
        listFinancialYears({ page_size: 100 }),
        api.get("/api/v1/holidays?page_size=100")
      ]).then(([types, owners, years, holidaysRes]) => {
        setProcessTypes(types.items);
        setProcessOwners(owners.items);
        setFinancialYears(years.items);
        setHolidays(holidaysRes.data?.data?.items || []);
      });
    }
  }, [canManageMilestones, open, initialEvent, initialDate, todayIso]);

  // Determine financial year when start_date changes
  useEffect(() => {
    if (formData.start_date && financialYears.length > 0 && isEditing) {
      const date = new Date(formData.start_date);
      const matchedYear = financialYears.find(fy => {
        const start = new Date(fy.start_date);
        const end = new Date(fy.end_date);
        return date >= start && date <= end;
      });

      if (matchedYear && matchedYear.id !== formData.financial_year) {
        setFormData(prev => ({ ...prev, financial_year: matchedYear.id }));
      }
    }
  }, [formData.start_date, financialYears, isEditing, formData.financial_year]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageMilestones) {
      toast.error("You do not have permission to perform this action.");
      return;
    }
    if (isInvalid) return;

    setLoading(true);
    try {
      if (formData.id) {
        await updateEvent(formData.id, formData);
        toast.success("Event updated successfully");
      } else {
        const payload = { ...formData };
        if (!payload.financial_year) {
          // Fallback to active year if still not set
          const activeYear = financialYears.find(fy => fy.is_active);
          if (activeYear) {
            payload.financial_year = activeYear.id;
          } else {
            toast.error("No valid financial year found for this date.");
            setLoading(false);
            return;
          }
        }
        await createEvent(payload);
        toast.success("Event created successfully");
      }
      onSuccess();
      onClose();
    } catch (error: any) {
      const errorData = error.response?.data;
      console.error("Save error:", errorData);

      // Try to extract a meaningful error message
      let message = "An error occurred while saving.";

      if (errorData) {
        if (typeof errorData === 'string') {
          message = errorData;
        } else if (errorData.detail) {
          message = errorData.detail;
        } else if (errorData.message) {
          message = errorData.message;
        } else {
          // Check for field-specific errors
          const fieldErrors = Object.entries(errorData)
            .map(([field, errors]) => `${field}: ${Array.isArray(errors) ? errors[0] : errors}`)
            .join(". ");
          if (fieldErrors) message = fieldErrors;
        }
      }

      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!canManageMilestones) {
      toast.error("You do not have permission to perform this action.");
      return;
    }
    if (!formData.id || !confirm("Are you sure you want to delete this process?")) return;
    setLoading(true);
    try {
      await deleteEvent(formData.id);
      toast.success("Process deleted");
      onSuccess();
      onClose();
    } catch (error) {
      toast.error("Failed to delete process");
    } finally {
      setLoading(false);
    }
  };

  const currentHoliday = holidays.find(h => h.date === formData.start_date);
  const isHoliday = !!currentHoliday;
  const isWeekend = formData.start_date ? [0, 6].includes(new Date(formData.start_date).getDay()) : false;
  const isPastDate = formData.start_date ? new Date(`${formData.start_date}T00:00:00`) < todayStart : false;

  const selectedFY = financialYears.find(fy => fy.id === formData.financial_year);
  const isLockedFY = selectedFY?.is_locked || selectedFY?.is_archived;
  const fyNotFoundError = !!(formData.start_date && !formData.financial_year && financialYears.length > 0);

  const hasMissingFields = !formData.title || !formData.process_type || !formData.process_owner || !formData.start_date || !formData.financial_year;
  const isInvalid = isEditing && (isPastDate || isWeekend || isHoliday || isLockedFY || hasMissingFields || fyNotFoundError);

  return (
    <Modal
      open={open}
      title={formData.id ? (isEditing ? "Edit Process" : "Process details") : "Create New Process"}
      description={isEditing ? "Fill in the details for your budget process." : "Inspect the process without leaving the calendar."}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-6 pt-4">
        {isEditing && (isPastDate || isWeekend || isHoliday || isLockedFY || fyNotFoundError) && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-100 rounded-2xl animate-in fade-in slide-in-from-top-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-red-900">
                {fyNotFoundError ? "Financial Year Not Found" : (isLockedFY ? "Financial Year Restricted" : "Restricted Date")}
              </p>
              <p className="text-xs text-red-700">
                {fyNotFoundError
                  ? `No financial year corresponds to ${formData.start_date}. Please check the date or ensure the financial year is defined.`
                  : (isLockedFY
                    ? `The financial year "${selectedFY?.name}" is ${selectedFY?.is_locked ? 'locked' : 'archived'}. Events cannot be added or modified.`
                    : (isPastDate
                      ? "Past dates are not allowed. Please choose today or a future date."
                      : (isHoliday
                        ? `"${currentHoliday.name}" is a public holiday. Events cannot be scheduled on this day.`
                        : `This date falls on a weekend (${new Date(formData.start_date!).toLocaleDateString('en-US', { weekday: 'long' })}).`
                      )
                    )
                  )}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label>Title</Label>
            {isEditing ? (
              <input
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            ) : (
              <Value text={formData.title || "-"} />
            )}
          </div>

          <div className="md:col-span-2">
            <Label>Description</Label>
            {isEditing ? (
              <textarea
                rows={3}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            ) : (
              <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                {formData.description || "No description provided."}
              </div>
            )}
          </div>

          <div>
            <Label>Start Date</Label>
            {isEditing ? (
              <input
                type="date"
                required
                min={todayIso}
                className={cn(
                  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500",
                  (isWeekend || isPastDate) && "border-red-500 ring-1 ring-red-500"
                )}
                value={formData.start_date ?? ""}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              />
            ) : (
              <Value text={formatDate(formData.start_date)} />
            )}
            {isEditing && (isPastDate || isWeekend) && (
              <p className="mt-1 text-[10px] font-bold text-red-500 uppercase tracking-wider">
                {isPastDate ? "Cannot schedule in the past" : "Cannot schedule on weekends"}
              </p>
            )}
          </div>

          <div>
            <Label>Status</Label>
            {isEditing ? (
              <select
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            ) : (
              <Value text={formData.status || "-"} />
            )}
          </div>

          <div>
            <Label>Financial Year</Label>
            {isEditing ? (
              <select
                required
                className={cn(
                  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500",
                  fyNotFoundError && "border-red-500 ring-1 ring-red-500"
                )}
                value={formData.financial_year || ""}
                onChange={(e) => setFormData({ ...formData, financial_year: e.target.value ? Number(e.target.value) : undefined })}
              >
                <option value="">Select Financial Year</option>
                {financialYears.map(fy => (
                  <option key={fy.id} value={fy.id}>
                    {fy.name} {fy.is_active ? "(Active)" : ""} {fy.is_locked ? "[Locked]" : ""}
                  </option>
                ))}
              </select>
            ) : (
              <Value text={formData.financial_year_name || "-"} />
            )}
            {isEditing && fyNotFoundError && <p className="mt-1 text-[10px] font-bold text-red-500 uppercase tracking-wider">Please select matching FY</p>}
          </div>

          <div>
            <Label>Process Type</Label>
            {isEditing ? (
              <select
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                value={formData.process_type || ""}
                onChange={(e) => setFormData({ ...formData, process_type: e.target.value ? Number(e.target.value) : undefined })}
              >
                <option value="">Select Type</option>
                {processTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            ) : (
              <Value text={formData.process_type_name || "-"} />
            )}
          </div>

          <div>
            <Label>Process Owner</Label>
            {isEditing ? (
              <select
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                value={formData.process_owner || ""}
                onChange={(e) => setFormData({ ...formData, process_owner: e.target.value ? Number(e.target.value) : undefined })}
              >
                <option value="">Select Owner</option>
                {processOwners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            ) : (
              <Value text={formData.process_owner_name || "-"} />
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div>
            {formData.id && canManageMilestones && (
              <button
                type="button"
                onClick={handleDelete}
                className="text-xs font-bold uppercase tracking-widest text-red-500 hover:text-red-600 transition-colors"
              >
                Delete Process
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-slate-500 hover:bg-slate-50 rounded-xl transition-all"
            >
              Cancel
            </button>
            {isEditing && canManageMilestones ? (
              <button
                type="submit"
                disabled={loading || isInvalid}
                className="px-8 py-2.5 bg-slate-900 text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-orange-600 disabled:opacity-50 disabled:bg-slate-300 transition-all shadow-lg shadow-black/10"
              >
                {loading ? "Saving..." : "Save Process"}
              </button>
            ) : canManageMilestones ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="px-8 py-2.5 bg-orange-600 text-white text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-orange-700 transition-all shadow-lg shadow-orange-500/20"
              >
                Edit Details
              </button>
            ) : null}
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{children}</p>;
}

function Value({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm font-semibold text-slate-900">
      {text}
    </div>
  );
}
