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
  allowPastDates?: boolean;
}

function getLocalIsoDate(input = new Date()): string {
  const year = input.getFullYear();
  const month = String(input.getMonth() + 1).padStart(2, "0");
  const day = String(input.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getNextWeekdayIso(input = new Date()): string {
  const date = new Date(input);
  date.setHours(0, 0, 0, 0);
  while (date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() + 1);
  }
  return getLocalIsoDate(date);
}

function isWeekendIso(value?: string | null): boolean {
  if (!value) {
    return false;
  }
  const date = new Date(`${value}T00:00:00`);
  return date.getDay() === 0 || date.getDay() === 6;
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
  allowPastDates = false,
}: EventFormProps) {
  const minimumProcessDateIso = getNextWeekdayIso();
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
      status: initialValues?.status ?? "active",
    });
  }, [initialValues, reset]);

  const isUnallocated = watch("is_unallocated");
  const selectedStartDate = watch("start_date");
  const startDateRegistration = register("start_date", {
    onChange: (event) => {
      const nextStartDate = event.target.value;
      setValue("end_date", nextStartDate, { shouldDirty: true, shouldValidate: true });
    },
  });

  return (
    <form
      className="grid gap-5 md:grid-cols-2"
      onSubmit={handleSubmit(async (values) =>
        onSubmit({
          ...values,
          all_day: true,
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
        <Checkbox label="Mark as unknown dates process (no date assigned yet)" {...register("is_unallocated")} />
      </div>
      {isUnallocated ? (
        <div className="md:col-span-2">
          <Input label="Unknown date window" placeholder="Late July" error={errors.unallocated_window?.message} {...register("unallocated_window")} />
        </div>
      ) : null}
      <div className="md:col-span-2">
        <Checkbox label="Summary Item" {...register("summary_item")} />
      </div>
      <Input
        label="Start date"
        type="date"
        disabled={isUnallocated}
        min={allowPastDates ? undefined : minimumProcessDateIso}
        error={errors.start_date?.message ?? (isWeekendIso(selectedStartDate) ? "Processes cannot be scheduled on weekends." : undefined)}
        {...startDateRegistration}
      />
      <Input
        label="End date"
        type="date"
        disabled={isUnallocated}
        min={allowPastDates ? selectedStartDate || undefined : selectedStartDate && selectedStartDate > minimumProcessDateIso ? selectedStartDate : minimumProcessDateIso}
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
