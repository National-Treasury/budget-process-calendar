import { useEffect, useState } from "react";
import { cn } from "../../lib/utils";
import Button from "../ui/Button";

interface InlineEditOption {
  label: string;
  value: string | number;
}

export default function InlineEditField({
  value,
  onSave,
  disabled,
  placeholder = "Not set",
  type = "text",
  options,
  className,
}: {
  value: string | number | null | undefined;
  onSave: (value: string | number) => Promise<void>;
  disabled?: boolean;
  placeholder?: string;
  type?: "text" | "number";
  options?: InlineEditOption[];
  className?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setDraft(value == null ? "" : String(value));
      setError(null);
    }
  }, [isEditing, value]);

  return (
    <div className={cn("space-y-1", className)}>
      {!isEditing ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className={value == null || value === "" ? "text-slate-400" : "text-slate-800"}>
            {value == null || value === "" ? placeholder : String(value)}
          </span>
          {!disabled ? (
            <button
              type="button"
              className="rounded-xl border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-treasury-300 hover:text-treasury-700"
              onClick={() => setIsEditing(true)}
            >
              Edit
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          {options ? (
            <select
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-treasury-500 focus:ring-2 focus:ring-treasury-200"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={isSaving}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={type}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-treasury-500 focus:ring-2 focus:ring-treasury-200"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={isSaving}
            />
          )}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="px-3 py-1.5 text-xs"
              disabled={isSaving}
              onClick={async () => {
                setError(null);
                setIsSaving(true);
                try {
                  const parsedValue = type === "number" ? Number(draft) : draft;
                  await onSave(parsedValue);
                  setIsEditing(false);
                } catch {
                  setError("Unable to save");
                } finally {
                  setIsSaving(false);
                }
              }}
            >
              {isSaving ? "Saving..." : "Save"}
            </Button>
            <Button
              variant="ghost"
              className="px-3 py-1.5 text-xs"
              disabled={isSaving}
              onClick={() => {
                setIsEditing(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
          {error ? <p className="text-xs text-rose-600">{error}</p> : null}
        </div>
      )}
    </div>
  );
}
