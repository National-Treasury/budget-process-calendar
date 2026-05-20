import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { HolidayPayload } from "../../features/holidays/api";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";
import Select from "../ui/Select";
import type { BaseEntityFormProps } from "./types";

const schema = z.object({
  name: z.string().min(2, "Name is required."),
  date: z.string().min(1, "Public holiday date is required."),
  observed_date: z.string().optional(),
  financial_year: z.coerce.number().int().positive("Choose a financial year."),
  is_public_holiday: z.boolean().default(true),
});

type HolidayFormValues = z.infer<typeof schema>;

interface HolidayFormProps extends BaseEntityFormProps<HolidayPayload> {
  financialYearOptions: SelectOption[];
}

export default function HolidayForm({
  initialValues,
  financialYearOptions,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
}: HolidayFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<HolidayFormValues>({
    // Keep date inputs string-backed in the form and normalize to null on submit.
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      date: "",
      observed_date: "",
      financial_year: 0,
      is_public_holiday: true,
    },
  });

  useEffect(() => {
    reset({
      name: initialValues?.name ?? "",
      date: initialValues?.date ?? "",
      observed_date: initialValues?.observed_date ?? "",
      financial_year: initialValues?.financial_year ?? 0,
      is_public_holiday: initialValues?.is_public_holiday ?? true,
    });
  }, [initialValues, reset]);

  return (
    <form
      className="grid gap-5 md:grid-cols-2"
      onSubmit={handleSubmit(async (values) => onSubmit({ ...values, observed_date: values.observed_date || null }))}
    >
      <Input label="Name" error={errors.name?.message} {...register("name")} />
      <Select
        label="Financial year"
        placeholder="Choose a financial year"
        options={financialYearOptions}
        error={errors.financial_year?.message}
        {...register("financial_year")}
      />
      <Input label="Public holiday date" type="date" error={errors.date?.message} {...register("date")} />
      <Input label="Observed date" type="date" error={errors.observed_date?.message} {...register("observed_date")} />
      <div className="md:col-span-2">
        <Checkbox label="This is an official public holiday" {...register("is_public_holiday")} />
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
