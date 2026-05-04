import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { UserCreatePayload } from "../../features/users/api";
import { getStoredUser } from "../../lib/auth";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import Input from "../ui/Input";
import Select from "../ui/Select";
import type { BaseEntityFormProps } from "./types";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  first_name: z.string().optional().default(""),
  last_name: z.string().optional().default(""),
  role: z.enum(["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN", "EDITOR", "VIEWER"]),
  assigned_process_owner: z.coerce.number().int().nullable().optional().default(null),
  assigned_process_types: z.array(z.coerce.number().int().positive()).default([]),
});

interface UserFormProps extends BaseEntityFormProps<UserCreatePayload> {
  submitLabel?: string;
  processOwnerOptions: SelectOption[];
  processTypeOptions: SelectOption[];
}

export default function UserForm({
  initialValues,
  isSubmitting,
  submitError,
  submitLabel = "Add user",
  onCancel,
  onSubmit,
  processOwnerOptions,
  processTypeOptions,
}: UserFormProps) {
  const currentUser = getStoredUser();
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const isProcessAdmin = currentUser?.role === "PROCESS_ADMIN";

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<UserCreatePayload>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      first_name: "",
      last_name: "",
      role: "VIEWER",
      assigned_process_owner: null,
      assigned_process_types: [],
    },
  });

  useEffect(() => {
    reset({
      email: initialValues?.email ?? "",
      first_name: initialValues?.first_name ?? "",
      last_name: initialValues?.last_name ?? "",
      role: initialValues?.role ?? "VIEWER",
      assigned_process_owner: initialValues?.assigned_process_owner ?? null,
      assigned_process_types: initialValues?.assigned_process_types ?? [],
    });
  }, [initialValues, reset]);

  const selectedRole = watch("role");
  const showProcessOwner = isSuperAdmin && (selectedRole === "PROCESS_ADMIN" || selectedRole === "EDITOR" || selectedRole === "VIEWER");
  const showProcessTypes = isSuperAdmin && selectedRole === "PROCESS_ADMIN";

  return (
    <form className="grid gap-5 md:grid-cols-2" onSubmit={handleSubmit(async (values) => onSubmit(values))}>
      <Input label="First Name" error={errors.first_name?.message} {...register("first_name")} />
      <Input label="Last Name" error={errors.last_name?.message} {...register("last_name")} />
      <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
      <Select
        label="Role"
        error={errors.role?.message}
        options={[
          { label: "Viewer", value: "VIEWER" },
          { label: "Editor", value: "EDITOR" },
          { label: "Process Admin", value: "PROCESS_ADMIN" },
          { label: "Calendar Admin", value: "CALENDAR_ADMIN" },
          { label: "Super Admin", value: "SUPER_ADMIN" },
        ].filter((opt) => {
          if (isProcessAdmin) {
            return ["EDITOR", "VIEWER"].includes(opt.value);
          }
          return true;
        })}
        {...register("role")}
      />
      {showProcessOwner && (
        <div className="md:col-span-2">
          <Select
            label="Assigned Process Owner"
            placeholder="Choose a process owner"
            options={processOwnerOptions}
            error={errors.assigned_process_owner?.message as string}
            {...register("assigned_process_owner")}
          />
        </div>
      )}
      {showProcessTypes && (
        <div className="md:col-span-2">
          <Controller
            control={control}
            name="assigned_process_types"
            render={({ field }) => (
              <FormField label="Assigned Process Type" error={errors.assigned_process_types?.message as string}>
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
      )}
      {submitError ? (
        <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{submitError}</div>
      ) : null}
      <div className="md:col-span-2 flex justify-end gap-3">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
