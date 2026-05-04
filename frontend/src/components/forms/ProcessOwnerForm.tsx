import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { ProcessOwnerPayload } from "../../features/process-owners/api";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import FormField from "../ui/FormField";
import Input from "../ui/Input";
import type { BaseEntityFormProps } from "./types";

const schema = z.object({
  name: z.string().min(2, "Name is required."),
  email: z.union([z.string().email("Enter a valid email address."), z.literal("")]),
  cd: z.string().optional().default(""),
  division: z.string().optional().default(""),
  process_types: z.array(z.coerce.number().int().positive()).default([]),
  is_active: z.boolean().default(true),
  responsible_users: z.array(z.coerce.number().int().positive()).default([]),
});

interface ProcessOwnerFormProps extends BaseEntityFormProps<ProcessOwnerPayload> {
  processTypeOptions: SelectOption[];
  responsibleUserOptions: SelectOption[];
}

export default function ProcessOwnerForm({
  initialValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
  processTypeOptions,
  responsibleUserOptions,
}: ProcessOwnerFormProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProcessOwnerPayload>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      cd: "",
      division: "",
      process_types: [],
      is_active: true,
      responsible_users: [],
    },
  });

  useEffect(() => {
    reset({
      name: initialValues?.name ?? "",
      email: initialValues?.email ?? "",
      cd: initialValues?.cd ?? "",
      division: initialValues?.division ?? "",
      process_types: initialValues?.process_types ?? [],
      is_active: initialValues?.is_active ?? true,
      responsible_users: initialValues?.responsible_users ?? [],
    });
  }, [initialValues, reset]);

  return (
    <form className="grid gap-5 md:grid-cols-2" onSubmit={handleSubmit(async (values) => onSubmit(values))}>
      <Input label="Name" error={errors.name?.message} {...register("name")} />
      <Input label="Email" error={errors.email?.message} {...register("email")} />
      <Input label="CD" error={errors.cd?.message} {...register("cd")} />
      <Input label="Division" error={errors.division?.message} {...register("division")} />
      <div className="md:col-span-2">
        <Controller
          control={control}
          name="process_types"
          render={({ field }) => (
            <FormField label="Process Type" error={errors.process_types?.message}>
              <select
                multiple
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
                value={(field.value ?? []).map((value) => String(value))}
                onChange={(event) => {
                  const selectedIds = Array.from(event.target.selectedOptions).map((option) => Number(option.value));
                  field.onChange(selectedIds);
                }}
              >
                {processTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        />
      </div>
      <div className="md:col-span-2">
        <Controller
          control={control}
          name="responsible_users"
          render={({ field }) => (
            <FormField label="Responsible users" error={errors.responsible_users?.message} hint="Select one or more users responsible for this process owner.">
              <select
                multiple
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-200"
                value={(field.value ?? []).map((value) => String(value))}
                onChange={(event) => {
                  const selectedIds = Array.from(event.target.selectedOptions).map((option) => Number(option.value));
                  field.onChange(selectedIds);
                }}
              >
                {responsibleUserOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        />
      </div>
      <div className="md:col-span-2">
        <Checkbox label="Available for event ownership" {...register("is_active")} />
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
