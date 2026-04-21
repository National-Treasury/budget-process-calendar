import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { NotificationPreferences } from "../../types";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";
import Select from "../ui/Select";

const notificationPreferencesSchema = z.object({
  email_enabled: z.boolean().default(true),
  in_app_enabled: z.boolean().default(true),
  reminder_days_default: z.coerce.number().int().min(0, "Reminder days must be zero or greater."),
  digest_frequency: z.enum(["realtime", "daily", "weekly"]).default("realtime"),
  notify_on_due_soon: z.boolean().default(true),
  notify_on_overdue: z.boolean().default(true),
  notify_on_status_change: z.boolean().default(true),
  quiet_hours_start: z.string().nullable().optional(),
  quiet_hours_end: z.string().nullable().optional(),
});

type NotificationPreferencesFormValues = z.infer<typeof notificationPreferencesSchema>;

interface NotificationPreferencesFormProps {
  initialValues?: NotificationPreferences;
  isSubmitting?: boolean;
  submitError?: string;
  onSubmit: (values: NotificationPreferencesFormValues) => Promise<void>;
}

export default function NotificationPreferencesForm({
  initialValues,
  isSubmitting,
  submitError,
  onSubmit,
}: NotificationPreferencesFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NotificationPreferencesFormValues>({
    resolver: zodResolver(notificationPreferencesSchema),
    defaultValues: {
      email_enabled: true,
      in_app_enabled: true,
      reminder_days_default: 3,
      digest_frequency: "realtime",
      notify_on_due_soon: true,
      notify_on_overdue: true,
      notify_on_status_change: true,
      quiet_hours_start: "",
      quiet_hours_end: "",
    },
  });

  useEffect(() => {
    if (initialValues) {
      reset({
        email_enabled: initialValues.email_enabled,
        in_app_enabled: initialValues.in_app_enabled,
        reminder_days_default: initialValues.reminder_days_default,
        digest_frequency: initialValues.digest_frequency,
        notify_on_due_soon: initialValues.notify_on_due_soon,
        notify_on_overdue: initialValues.notify_on_overdue,
        notify_on_status_change: initialValues.notify_on_status_change,
        quiet_hours_start: initialValues.quiet_hours_start ?? "",
        quiet_hours_end: initialValues.quiet_hours_end ?? "",
      });
    }
  }, [initialValues, reset]);

  return (
    <form className="grid gap-5" onSubmit={handleSubmit(onSubmit)}>
      <Checkbox
        label="Email reminders enabled"
        hint="Keep email notifications active for reminder and planning prompts."
        {...register("email_enabled")}
      />
      <Checkbox
        label="In-app notifications enabled"
        hint="Show reminder prompts and alerts inside the workspace."
        {...register("in_app_enabled")}
      />
      <Input
        label="Default reminder days"
        type="number"
        min={0}
        error={errors.reminder_days_default?.message}
        {...register("reminder_days_default")}
      />
      <Select
        label="Digest frequency"
        options={[
          { label: "Realtime", value: "realtime" },
          { label: "Daily", value: "daily" },
          { label: "Weekly", value: "weekly" },
        ]}
        {...register("digest_frequency")}
      />
      <Checkbox
        label="Notify on due soon events"
        hint="Send digest entries when events are approaching their reminder window."
        {...register("notify_on_due_soon")}
      />
      <Checkbox
        label="Notify on overdue events"
        hint="Include overdue items in reminders and summaries."
        {...register("notify_on_overdue")}
      />
      <Checkbox
        label="Notify on status changes"
        hint="Allow reminders when event lifecycle statuses are updated."
        {...register("notify_on_status_change")}
      />
      <Input
        label="Quiet hours start (optional)"
        type="time"
        {...register("quiet_hours_start", {
          setValueAs: (value: string) => (value?.trim() ? value : null),
        })}
      />
      <Input
        label="Quiet hours end (optional)"
        type="time"
        {...register("quiet_hours_end", {
          setValueAs: (value: string) => (value?.trim() ? value : null),
        })}
      />
      {submitError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{submitError}</div> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save preferences"}
        </Button>
      </div>
    </form>
  );
}
