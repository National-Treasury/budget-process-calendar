import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useForgotPassword } from "../../features/auth/useLogin";
import { getErrorMessage } from "../../lib/utils";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
});

type ForgotPasswordValues = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const mutation = useForgotPassword();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    await mutation.mutateAsync(values);
  });

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <section className="panel p-8 sm:p-10">
          <p className="text-sm uppercase tracking-[0.28em] text-slate-500">Password reset</p>
          <h1 className="mt-4 text-4xl font-semibold text-slate-950">Forgot password</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Enter your email address and we will send a temporary password.
          </p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit}>
            <Input label="Email" type="email" placeholder="name@example.gov.za" error={errors.email?.message} {...register("email")} />

            {mutation.isSuccess ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                If this account exists, a temporary password has been emailed.
              </div>
            ) : null}

            {mutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getErrorMessage(mutation.error, "Unable to send password reset email.")}
              </div>
            ) : null}

            <Button type="submit" className="w-full justify-center" disabled={mutation.isPending}>
              {mutation.isPending ? "Sending..." : "Send temporary password"}
            </Button>

            <Link className="block text-center text-sm font-medium text-treasury-700 hover:text-treasury-800" to="/login">
              Back to sign in
            </Link>
          </form>
        </section>
      </div>
    </div>
  );
}
