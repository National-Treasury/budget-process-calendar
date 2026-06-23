import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { UserCreatePayload } from "../../features/users/api";
import { getStoredUser } from "../../lib/auth";
import type { SelectOption } from "../../types";
import Button from "../ui/Button";
import Checkbox from "../ui/Checkbox";
import FormField from "../ui/FormField";
import Input from "../ui/Input";
import Select from "../ui/Select";
import type { BaseEntityFormProps } from "./types";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  first_name: z.string().optional().default(""),
  last_name: z.string().optional().default(""),
  role: z.enum(["SUPER_ADMIN", "CALENDAR_ADMIN", "PROCESS_ADMIN", "EDITOR", "VIEWER"]),
  assigned_process_types: z.array(z.coerce.number().int().positive()).default([]),
  show_external_contact: z.boolean().default(false),
  show_technical_contact: z.boolean().default(false),
});

interface UserFormProps extends BaseEntityFormProps<UserCreatePayload> {
  submitLabel?: string;
  processTypeOptions: SelectOption[];
}

export default function UserForm({
  initialValues,
  isSubmitting,
  submitError,
  submitLabel = "Add user",
  onCancel,
  onSubmit,
  processTypeOptions,
}: UserFormProps) {
  const currentUser = getStoredUser();
  const isProcessAdmin = currentUser?.role === "PROCESS_ADMIN";

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserCreatePayload>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      first_name: "",
      last_name: "",
      role: "VIEWER",
      assigned_process_types: [],
      show_external_contact: false,
      show_technical_contact: false,
    },
  });

  useEffect(() => {
    reset({
      email: initialValues?.email ?? "",
      first_name: initialValues?.first_name ?? "",
      last_name: initialValues?.last_name ?? "",
      role: initialValues?.role ?? "VIEWER",
      assigned_process_types: initialValues?.assigned_process_types ?? [],
      show_external_contact: initialValues?.show_external_contact ?? false,
      show_technical_contact: initialValues?.show_technical_contact ?? false,
    });
  }, [initialValues, reset]);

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
      <div className="md:col-span-2">
        <Checkbox
          label="Show external contact"
          hint="When enabled, this user appears in the public contact details."
          {...register("show_external_contact")}
        />
      </div>
      <div className="md:col-span-2">
        <Checkbox
          label="Technical queries"
          hint="When enabled, this user appears under the Technical queries contact section."
          {...register("show_technical_contact")}
        />
      </div>
      <div className="md:col-span-2">
        <Controller
          control={control}
          name="assigned_process_types"
          render={({ field }) => (
            <FormField label="Process Types" error={errors.assigned_process_types?.message as string}>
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
