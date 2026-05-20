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
import Select from "../ui/Select";
import type { BaseEntityFormProps } from "./types";

const schema = z.object({
  name: z.string().min(2, "Name is required."),
  cd: z.string().optional().default(""),
  division: z.string().optional().default(""),
  process_types: z.array(z.coerce.number().int().positive()).default([]),
  is_active: z.boolean().default(true),
});

interface ProcessOwnerFormProps extends BaseEntityFormProps<ProcessOwnerPayload> {
  userOptions: SelectOption[];
  processTypeOptions: SelectOption[];
  usersLoading?: boolean;
}

export default function ProcessOwnerForm({
  initialValues,
  onSubmit,
  onCancel,
  isSubmitting,
  submitError,
  userOptions,
  processTypeOptions,
  usersLoading = false,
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
      cd: "",
      division: "",
      process_types: [],
      is_active: true,
    },
  });

  useEffect(() => {
    reset({
      name: initialValues?.name ?? "",
      cd: initialValues?.cd ?? "",
      division: initialValues?.division ?? "",
      process_types: initialValues?.process_types ?? [],
      is_active: initialValues?.is_active ?? true,
    });
  }, [initialValues, reset]);

  return (
    <form className="grid gap-5 md:grid-cols-2" onSubmit={handleSubmit(async (values) => onSubmit(values))}>
      <Select
        label="Name"
        placeholder={usersLoading ? "Loading users..." : "Choose a user"}
        options={userOptions}
        error={errors.name?.message}
        disabled={usersLoading || userOptions.length === 0}
        {...register("name")}
      />
      <Input label="CD" error={errors.cd?.message} {...register("cd")} />
      <Input label="Division" error={errors.division?.message} {...register("division")} />
      <div className="md:col-span-2">
        <Controller
          control={control}
          name="process_types"
          render={({ field }) => (
            <FormField label="Process Types" error={errors.process_types?.message as string}>
              <select
                multiple
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-treasury-500 focus:ring-2 focus:ring-treasury-200"
                value={(field.value ?? []).map((value) => String(value))}
                onChange={(event) => {
                  const selectedIds = Array.from(event.target.selectedOptions).map((option) => Number(option.value));
                  field.onChange(selectedIds);
                }}
              >
                {processTypeOptions.map((option) => (
                  <option key={option.key ?? option.value} value={option.value}>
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
