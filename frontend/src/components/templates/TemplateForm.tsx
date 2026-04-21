import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { TemplatePayload } from "../../features/templates/api";
import type { SelectOption } from "../../types";
import type { BaseEntityFormProps } from "../forms/types";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";
import Select from "../ui/Select";
import Textarea from "../ui/Textarea";

const schema = z.object({
  name: z.string().min(2, "Template name is required."),
  description: z.string().optional().default(""),
  title_template: z.string().min(2, "Title template is required."),
  default_process_type: z.number().nullable(),
  default_process_owner: z.number().nullable(),
  default_reminder_days: z.number().min(0, "Reminder days must be zero or greater."),
  default_status: z.enum(["draft", "active", "completed", "cancelled"]),
  relative_start_offset_days: z.number(),
  relative_end_offset_days: z.number(),
  is_active: z.boolean(),
});

interface TemplateFormProps extends BaseEntityFormProps<TemplatePayload> {
  processTypeOptions: SelectOption[];
  processOwnerOptions: SelectOption[];
}

export default function TemplateForm({
  initialValues,
  processTypeOptions,
  processOwnerOptions,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
}: TemplateFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TemplatePayload>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
      title_template: "",
      default_process_type: null,
      default_process_owner: null,
      default_reminder_days: 3,
      default_status: "draft",
      relative_start_offset_days: 0,
      relative_end_offset_days: 0,
      is_active: true,
    },
  });

  useEffect(() => {
    reset({
      name: initialValues?.name ?? "",
      description: initialValues?.description ?? "",
      title_template: initialValues?.title_template ?? "",
      default_process_type: initialValues?.default_process_type ?? null,
      default_process_owner: initialValues?.default_process_owner ?? null,
      default_reminder_days: initialValues?.default_reminder_days ?? 3,
      default_status: initialValues?.default_status ?? "draft",
      relative_start_offset_days: initialValues?.relative_start_offset_days ?? 0,
      relative_end_offset_days: initialValues?.relative_end_offset_days ?? 0,
      is_active: initialValues?.is_active ?? true,
    });
  }, [initialValues, reset]);

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit(async (values) => onSubmit(values))}>
      <Input label="Template name" error={errors.name?.message} {...register("name")} />
      <Input label="Title template" error={errors.title_template?.message} {...register("title_template")} />
      <Textarea className="md:col-span-2" label="Description" error={errors.description?.message} {...register("description")} />
      <Select
        label="Default process type"
        placeholder="Select process type"
        options={processTypeOptions}
        error={errors.default_process_type?.message}
        {...register("default_process_type", {
          setValueAs: (value: string) => (value === "" ? null : Number(value)),
        })}
      />
      <Select
        label="Default process owner"
        placeholder="Select process owner"
        options={processOwnerOptions}
        error={errors.default_process_owner?.message}
        {...register("default_process_owner", {
          setValueAs: (value: string) => (value === "" ? null : Number(value)),
        })}
      />
      <Input
        type="number"
        label="Default reminder days"
        error={errors.default_reminder_days?.message}
        {...register("default_reminder_days", { valueAsNumber: true })}
      />
      <Select
        label="Default status"
        options={[
          { label: "Draft", value: "draft" },
          { label: "Active", value: "active" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
        ]}
        error={errors.default_status?.message}
        {...register("default_status")}
      />
      <Input
        type="number"
        label="Start offset days"
        error={errors.relative_start_offset_days?.message}
        {...register("relative_start_offset_days", { valueAsNumber: true })}
      />
      <Input
        type="number"
        label="End offset days"
        error={errors.relative_end_offset_days?.message}
        {...register("relative_end_offset_days", { valueAsNumber: true })}
      />
      <div className="md:col-span-2">
        <Checkbox label="Template is active" {...register("is_active")} />
      </div>

      {submitError ? (
        <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {submitError}
        </div>
      ) : null}

      <div className="md:col-span-2 flex justify-end gap-3">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save template"}
        </Button>
      </div>
    </form>
  );
}
