import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import type { FinancialYearPayload } from "../../features/financial-years/api";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import Input from "../ui/Input";
import { getErrorMessage } from "../../lib/utils";
import type { BaseEntityFormProps } from "./types";

const schema = z
  .object({
    name: z.string().min(4, "Give the financial year a name."),
    start_date: z.string().min(1, "Start date is required."),
    end_date: z.string().min(1, "End date is required."),
    is_active: z.boolean().default(false),
  })
  .refine((values) => new Date(values.end_date) >= new Date(values.start_date), {
    path: ["end_date"],
    message: "End date cannot be before the start date.",
  });

function deriveDatesFromFinancialYearName(name: string): Pick<FinancialYearPayload, "start_date" | "end_date"> | null {
  const match = name.trim().match(/^(\d{4})\s*\/\s*(\d{2})$/);
  if (!match) {
    return null;
  }

  const startYear = Number(match[1]);
  const endYear = startYear + 1;
  const expectedSuffix = String(endYear).slice(-2);
  if (match[2] !== expectedSuffix) {
    return null;
  }

  return {
    start_date: `${startYear}-04-01`,
    end_date: `${endYear}-03-31`,
  };
}

function defaultFinancialYearValues(): FinancialYearPayload {
  const today = new Date();
  const startYear = today.getMonth() + 1 >= 4 ? today.getFullYear() : today.getFullYear() - 1;
  const endYear = startYear + 1;
  return {
    name: "",
    start_date: `${startYear}-04-01`,
    end_date: `${endYear}-03-31`,
    is_active: false,
  };
}

export default function FinancialYearForm({
  initialValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
}: BaseEntityFormProps<FinancialYearPayload>) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<FinancialYearPayload>({
    resolver: zodResolver(schema),
    defaultValues: defaultFinancialYearValues(),
  });
  const watchedName = useWatch({ control, name: "name" });

  useEffect(() => {
    const defaults = defaultFinancialYearValues();
    const derivedDates = initialValues?.name ? deriveDatesFromFinancialYearName(initialValues.name) : null;
    reset({
      name: initialValues?.name ?? "",
      start_date: derivedDates?.start_date ?? initialValues?.start_date ?? defaults.start_date,
      end_date: derivedDates?.end_date ?? initialValues?.end_date ?? defaults.end_date,
      is_active: initialValues?.is_active ?? false,
    });
  }, [initialValues, reset]);

  useEffect(() => {
    const derivedDates = deriveDatesFromFinancialYearName(watchedName ?? "");
    if (!derivedDates) {
      return;
    }

    setValue("start_date", derivedDates.start_date, { shouldDirty: true, shouldValidate: true });
    setValue("end_date", derivedDates.end_date, { shouldDirty: true, shouldValidate: true });
  }, [setValue, watchedName]);

  return (
    <form
      className="grid gap-5 md:grid-cols-2"
      onSubmit={handleSubmit(async (values) => {
        const derivedDates = deriveDatesFromFinancialYearName(values.name);
        await onSubmit(derivedDates ? { ...values, ...derivedDates } : values);
      })}
    >
      <Input label="Name" placeholder="2026/27" error={errors.name?.message} {...register("name")} />
      <div className="md:col-span-2 grid gap-5 md:grid-cols-2">
        <Input label="Start date" type="date" readOnly error={errors.start_date?.message} {...register("start_date")} />
        <Input label="End date" type="date" readOnly error={errors.end_date?.message} {...register("end_date")} />
      </div>
      <div className="md:col-span-2">
        <Checkbox label="Mark this financial year as active" {...register("is_active")} />
      </div>
      {submitError ? (
        <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {getErrorMessage(submitError, submitError)}
        </div>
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
