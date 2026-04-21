import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { RecurringEventPayload } from "../../features/recurring/api";
import type { CalendarEvent, SelectOption } from "../../types";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Select from "../ui/Select";

const recurringEventSchema = z.object({
  base_event: z.coerce.number().int().positive("Choose a base event."),
  recurrence_type: z.enum(["daily", "weekly", "monthly"]),
  interval: z.coerce.number().int().min(1, "Interval must be at least 1."),
  end_date: z.string().min(1, "Choose an end date."),
});

type RecurringEventFormValues = z.infer<typeof recurringEventSchema>;

function addMonths(baseDate: Date, months: number) {
  const result = new Date(baseDate);
  result.setMonth(result.getMonth() + months);
  return result;
}

function shiftDate(baseDate: Date, recurrenceType: RecurringEventFormValues["recurrence_type"], interval: number) {
  const shifted = new Date(baseDate);
  if (recurrenceType === "daily") {
    shifted.setDate(shifted.getDate() + interval);
    return shifted;
  }
  if (recurrenceType === "weekly") {
    shifted.setDate(shifted.getDate() + interval * 7);
    return shifted;
  }
  return addMonths(shifted, interval);
}

function buildPreviewDates(baseEvent: CalendarEvent | undefined, values: RecurringEventFormValues) {
  if (!baseEvent || !baseEvent.start_date || !values.end_date) {
    return [];
  }

  const endDate = new Date(values.end_date);
  let cursor = shiftDate(new Date(baseEvent.start_date), values.recurrence_type, values.interval);
  const dates: string[] = [];

  while (cursor <= endDate && dates.length < 8) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor = shiftDate(cursor, values.recurrence_type, values.interval);
  }

  return dates;
}

interface RecurringEventFormProps {
  eventOptions: SelectOption[];
  events: CalendarEvent[];
  isSubmitting?: boolean;
  submitError?: string;
  onCancel: () => void;
  onSubmit: (values: RecurringEventPayload) => Promise<void>;
}

export default function RecurringEventForm({
  eventOptions,
  events,
  isSubmitting,
  submitError,
  onCancel,
  onSubmit,
}: RecurringEventFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RecurringEventFormValues>({
    resolver: zodResolver(recurringEventSchema),
    defaultValues: {
      base_event: 0,
      recurrence_type: "weekly",
      interval: 1,
      end_date: "",
    },
  });

  const watchedValues = watch();
  const selectedBaseEvent = events.find((event) => event.id === Number(watchedValues.base_event));
  const previewDates = useMemo(
    () => buildPreviewDates(selectedBaseEvent, watchedValues),
    [selectedBaseEvent, watchedValues],
  );

  return (
    <form className="grid gap-5 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
      <Select
        label="Base event"
        placeholder="Choose an existing milestone"
        options={eventOptions}
        error={errors.base_event?.message}
        {...register("base_event")}
      />
      <Select
        label="Recurrence type"
        options={[
          { label: "Daily", value: "daily" },
          { label: "Weekly", value: "weekly" },
          { label: "Monthly", value: "monthly" },
        ]}
        error={errors.recurrence_type?.message}
        {...register("recurrence_type")}
      />
      <Input label="Interval" type="number" min={1} error={errors.interval?.message} {...register("interval")} />
      <Input label="End date" type="date" error={errors.end_date?.message} {...register("end_date")} />

      <div className="md:col-span-2 rounded-3xl border border-slate-200 bg-slate-50/80 p-5">
        <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Preview</p>
        <h3 className="mt-2 text-lg font-semibold text-slate-950">Generated milestones</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          {previewDates.length ? (
            previewDates.map((previewDate) => (
              <span key={previewDate} className="rounded-full bg-white px-3 py-2 text-sm text-slate-700 shadow-sm">
                {previewDate}
              </span>
            ))
          ) : (
            <p className="text-sm text-slate-500">Choose a base event and end date to preview generated instances.</p>
          )}
        </div>
      </div>

      {submitError ? (
        <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{submitError}</div>
      ) : null}
      <div className="md:col-span-2 flex justify-end gap-3">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Generating..." : "Create recurrence"}
        </Button>
      </div>
    </form>
  );
}
