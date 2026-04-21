import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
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
    formState: { errors },
  } = useForm<FinancialYearPayload>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      start_date: "",
      end_date: "",
      is_active: false,
    },
  });

  useEffect(() => {
    reset({
      name: initialValues?.name ?? "",
      start_date: initialValues?.start_date ?? "",
      end_date: initialValues?.end_date ?? "",
      is_active: initialValues?.is_active ?? false,
    });
  }, [initialValues, reset]);

  return (
    <form className="grid gap-5 md:grid-cols-2" onSubmit={handleSubmit(async (values) => onSubmit(values))}>
      <Input label="Name" placeholder="2026/27" error={errors.name?.message} {...register("name")} />
      <div className="md:col-span-2 grid gap-5 md:grid-cols-2">
        <Input label="Start date" type="date" error={errors.start_date?.message} {...register("start_date")} />
        <Input label="End date" type="date" error={errors.end_date?.message} {...register("end_date")} />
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
