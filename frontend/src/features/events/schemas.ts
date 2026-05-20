import { z } from "zod";

function isWeekendDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return date.getDay() === 0 || date.getDay() === 6;
}

export const eventSchema = z
  .object({
    title: z.string().min(2, "Give the event a descriptive title."),
    description: z.string().optional().default(""),
    process_category: z.enum(["internal", "external"]).default("internal"),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    is_unallocated: z.boolean().default(false),
    unallocated_window: z.string().optional().default(""),
    summary_item: z.boolean().default(false),
    all_day: z.boolean().default(true),
    financial_year: z.coerce.number().int().positive("Choose a financial year."),
    process_type: z.coerce.number().int().positive("Choose a process type."),
    process_owner: z.coerce.number().int().positive("Choose a process owner."),
    reminder_days: z.coerce.number().min(0, "Reminder days cannot be negative."),
    status: z.enum(["draft", "active", "completed", "cancelled"]),
  })
  .superRefine((values, context) => {
    if (values.is_unallocated) {
      if (values.start_date || values.end_date) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Unallocated events cannot have dates.",
          path: ["start_date"],
        });
      }
      return;
    }

    if (!values.start_date) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Start date is required.",
        path: ["start_date"],
      });
      return;
    }

    if (isWeekendDate(values.start_date)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Processes cannot be scheduled on weekends.",
        path: ["start_date"],
      });
    }

    if (values.end_date && new Date(values.end_date) < new Date(values.start_date)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date cannot be before the start date.",
        path: ["end_date"],
      });
    }
  });

export type EventFormValues = z.infer<typeof eventSchema>;
