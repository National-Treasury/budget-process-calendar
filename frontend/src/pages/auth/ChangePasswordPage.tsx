import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useChangePassword } from "../../features/auth/useLogin";
import { getStoredUser } from "../../lib/auth";
import { getErrorMessage } from "../../lib/utils";

const schema = z
  .object({
    current_password: z.string().optional().default(""),
    new_password: z.string().min(8, "Use at least 8 characters."),
    confirm_password: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });

type ChangePasswordValues = z.infer<typeof schema>;

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const mutation = useChangePassword();
  const requiresCurrentPassword = !user?.must_change_password;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    await mutation.mutateAsync({
      current_password: values.current_password,
      new_password: values.new_password,
    });
    navigate("/", { replace: true });
  });

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <section className="panel p-8 sm:p-10">
          <p className="text-sm uppercase tracking-[0.28em] text-slate-500">Password</p>
          <h1 className="mt-4 text-4xl font-semibold text-slate-950">Change password</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Create a new password before continuing to the workspace.
          </p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit}>
            {requiresCurrentPassword ? (
              <Input
                label="Current password"
                type="password"
                error={errors.current_password?.message}
                {...register("current_password")}
              />
            ) : null}
            <Input label="New password" type="password" error={errors.new_password?.message} {...register("new_password")} />
            <Input
              label="Confirm password"
              type="password"
              error={errors.confirm_password?.message}
              {...register("confirm_password")}
            />

            {mutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getErrorMessage(mutation.error, "Unable to change password.")}
              </div>
            ) : null}

            <Button type="submit" className="w-full justify-center" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : "Save password"}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
