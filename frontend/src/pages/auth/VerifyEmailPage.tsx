import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useResendVerificationCode, useVerifyEmailCode } from "../../features/auth/useLogin";
import { getErrorMessage } from "../../lib/utils";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  code: z.string().length(6, "Enter the 6-digit code."),
});

type VerifyValues = z.infer<typeof schema>;

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const verifyMutation = useVerifyEmailCode();
  const resendMutation = useResendVerificationCode();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<VerifyValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: searchParams.get("email") ?? "",
      code: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const session = await verifyMutation.mutateAsync(values);
    navigate(session.user.must_change_password ? "/change-password" : "/notifications", { replace: true });
  });

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <section className="panel p-8 sm:p-10">
          <p className="text-sm uppercase tracking-[0.28em] text-slate-500">Verify email</p>
          <h1 className="mt-4 text-4xl font-semibold text-slate-950">Check your inbox</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Enter the 6-digit verification code that was sent to your email address to finish registration.
          </p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit}>
            <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
            <Input label="Verification code" inputMode="numeric" maxLength={6} error={errors.code?.message} {...register("code")} />

            {verifyMutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getErrorMessage(verifyMutation.error, "Unable to verify your email.")}
              </div>
            ) : null}

            {resendMutation.isSuccess ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                A new verification code has been sent.
              </div>
            ) : null}

            <Button type="submit" className="w-full justify-center" disabled={verifyMutation.isPending}>
              {verifyMutation.isPending ? "Verifying..." : "Verify and continue"}
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-center"
              disabled={resendMutation.isPending}
              onClick={() => void resendMutation.mutateAsync({ email: getValues("email") })}
            >
              {resendMutation.isPending ? "Resending..." : "Resend code"}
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
