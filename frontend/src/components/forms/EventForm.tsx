import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import type { CalendarEventPayload } from "../../features/events/api";
import { eventSchema, type EventFormValues } from "../../features/events/schemas";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";
import Select from "../ui/Select";
import Textarea from "../ui/Textarea";
import type { BaseEntityFormProps } from "./types";

interface EventFormProps extends BaseEntityFormProps<CalendarEventPayload> {
  financialYearOptions: SelectOption[];
  processTypeOptions: SelectOption[];
  processOwnerOptions: SelectOption[];
}

function getLocalIsoDate(input = new Date()): string {
  const year = input.getFullYear();
  const month = String(input.getMonth() + 1).padStart(2, "0");
  const day = String(input.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function EventForm({
  initialValues,
  financialYearOptions,
  processTypeOptions,
  processOwnerOptions,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
}: EventFormProps) {
  const todayIso = getLocalIsoDate();
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: "",
      description: "",
      process_category: "internal",
      start_date: "",
      end_date: "",
      is_unallocated: false,
      unallocated_window: "",
      summary_item: false,
      all_day: true,
      financial_year: 0,
      process_type: 0,
      process_owner: 0,
      reminder_days: 0,
      reminder_priority: "standard",
      status: "active",
    },
  });

  useEffect(() => {
    reset({
      title: initialValues?.title ?? "",
      description: initialValues?.description ?? "",
      process_category: initialValues?.process_category ?? "internal",
      start_date: initialValues?.start_date ?? "",
      end_date: initialValues?.end_date ?? "",
      is_unallocated: initialValues?.is_unallocated ?? false,
      unallocated_window: initialValues?.unallocated_window ?? "",
      summary_item: initialValues?.summary_item ?? false,
      all_day: initialValues?.all_day ?? true,
      financial_year: initialValues?.financial_year ?? 0,
      process_type: initialValues?.process_type ?? 0,
      process_owner: initialValues?.process_owner ?? 0,
      reminder_days: initialValues?.reminder_days ?? 0,
      reminder_priority: initialValues?.reminder_priority ?? "standard",
      status: initialValues?.status ?? "active",
    });
  }, [initialValues, reset]);

  const isUnallocated = watch("is_unallocated");
  const selectedStartDate = watch("start_date");
  const isCriticalReminder = watch("reminder_priority") === "critical";

  return (
    <form
      className="grid gap-5 md:grid-cols-2"
      onSubmit={handleSubmit(async (values) =>
        onSubmit({
          ...values,
          start_date: values.is_unallocated ? null : values.start_date || null,
          end_date: values.is_unallocated ? null : values.end_date || null,
          unallocated_window: values.is_unallocated ? values.unallocated_window || "" : "",
        }),
      )}
    >
      <div className="md:col-span-2">
        <Input label="Title" error={errors.title?.message} {...register("title")} />
      </div>
      <div className="md:col-span-2">
        <Textarea label="Description" error={errors.description?.message} {...register("description")} />
      </div>
      <div className="md:col-span-2">
        <Checkbox label="Mark as unallocated event (no date assigned yet)" {...register("is_unallocated")} />
      </div>
      {isUnallocated ? (
        <div className="md:col-span-2">
          <Input label="Unallocated window" placeholder="Late July" error={errors.unallocated_window?.message} {...register("unallocated_window")} />
        </div>
      ) : null}
      <div className="md:col-span-2">
        <Checkbox label="Summary Item" {...register("summary_item")} />
      </div>
      <Input
        label="Start date"
        type="date"
        disabled={isUnallocated}
        min={todayIso}
        error={errors.start_date?.message}
        {...register("start_date")}
      />
      <Input
        label="End date"
        type="date"
        disabled={isUnallocated}
        min={selectedStartDate && selectedStartDate > todayIso ? selectedStartDate : todayIso}
        error={errors.end_date?.message}
        {...register("end_date")}
      />
      <Select
        label="Financial year"
        placeholder="Choose a financial year"
        options={financialYearOptions}
        error={errors.financial_year?.message}
        {...register("financial_year")}
      />
      <Select
        label="Process type"
        placeholder="Choose a process type"
        options={processTypeOptions}
        error={errors.process_type?.message}
        {...register("process_type")}
      />
      <Select
        label="Process owner"
        placeholder="Choose a process owner"
        options={processOwnerOptions}
        error={errors.process_owner?.message}
        {...register("process_owner")}
      />
      <Select
        label="External or Internal Process"
        options={[
          { label: "Internal", value: "internal" },
          { label: "External", value: "external" },
        ]}
        error={errors.process_category?.message}
        {...register("process_category")}
      />
      <Input label="Reminder days" type="number" min={0} error={errors.reminder_days?.message} {...register("reminder_days")} />
      <div className="md:col-span-2">
        <Checkbox
          label="Mark this event as critical reminder"
          hint="Critical reminders are sent immediately. Standard reminders are bundled into digest windows."
          checked={isCriticalReminder}
          onChange={(event) =>
            setValue("reminder_priority", event.target.checked ? "critical" : "standard", {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />
      </div>
      <Select
        label="Status"
        options={[
          { label: "Draft", value: "draft" },
          { label: "Active", value: "active" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
        ]}
        error={errors.status?.message}
        {...register("status")}
      />
      <div className="md:col-span-2">
        <Checkbox label="Treat this as an all-day milestone" {...register("all_day")} />
      </div>
      {submitError ? (
        <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{submitError}</div>
      ) : null}
      <div className="md:col-span-2 flex justify-end gap-3">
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
