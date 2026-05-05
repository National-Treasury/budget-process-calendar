import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { ProcessTypePayload } from "../../features/process-types/api";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";
import Textarea from "../ui/Textarea";
import { cn } from "../../lib/utils";
import type { BaseEntityFormProps } from "./types";

const schema = z.object({
  name: z.string().min(2, "Name is required."),
  description: z.string().optional().default(""),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format."),
  is_active: z.boolean().default(true),
});

const PRESET_COLORS = [
  "#6366f1", // Indigo
  "#4f46e5", // Deep indigo
  "#8b5cf6", // Violet
  "#a855f7", // Purple
  "#ec4899", // Pink
  "#f43f5e", // Rose
  "#ef4444", // Red
  "#f97316", // Orange
  "#f59e0b", // Amber
  "#eab308", // Yellow
  "#84cc16", // Lime
  "#10b981", // Emerald
  "#14b8a6", // Teal
  "#06b6d4", // Cyan
  "#0ea5e9", // Sky
  "#3b82f6", // Blue
  "#0f766e", // Deep teal
  "#15803d", // Green
  "#92400e", // Brown
  "#64748b", // Slate
  "#334155", // Deep slate
];

export default function ProcessTypeForm({
  initialValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
}: BaseEntityFormProps<ProcessTypePayload>) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProcessTypePayload>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
      color: "#6366f1",
      is_active: true,
    },
  });

  const selectedColor = watch("color");

  useEffect(() => {
    reset({
      name: initialValues?.name ?? "",
      description: initialValues?.description ?? "",
      color: initialValues?.color ?? "#6366f1",
      is_active: initialValues?.is_active ?? true,
    });
  }, [initialValues, reset]);

  return (
    <form className="grid gap-5" onSubmit={handleSubmit(async (values) => onSubmit(values))}>
      <Input label="Name" error={errors.name?.message} {...register("name")} />
      <Textarea label="Description" error={errors.description?.message} {...register("description")} />

      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700">Color Coding</label>
        <div className="flex flex-wrap gap-2">
          {PRESET_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={cn(
                "h-8 w-8 rounded-full border-2 transition-all",
                selectedColor === color ? "border-slate-900 scale-110 shadow-sm" : "border-transparent hover:scale-105",
              )}
              style={{ backgroundColor: color }}
              onClick={() => setValue("color", color)}
              title={color}
            />
          ))}
          <div className="relative h-8 w-8 overflow-hidden rounded-full border-2 border-slate-200 hover:border-slate-300">
            <input
              type="color"
              className="absolute inset-0 h-[200%] w-[200%] -translate-x-1/4 -translate-y-1/4 cursor-pointer"
              value={selectedColor}
              onChange={(e) => setValue("color", e.target.value)}
            />
          </div>
        </div>
        {errors.color?.message && <p className="text-xs text-rose-600">{errors.color.message}</p>}
      </div>

      <Checkbox label="Available for event assignment" {...register("is_active")} />
      {submitError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{submitError}</div>
      ) : null}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
