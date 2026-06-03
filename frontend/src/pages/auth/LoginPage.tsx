import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { getLoginErrorMessage, useLogin } from "../../features/auth/useLogin";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/";

  const onSubmit = handleSubmit(async (values) => {
    const session = await loginMutation.mutateAsync(values);
    navigate(session.user.must_change_password ? "/change-password" : from, { replace: true });
  });

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-[420px]">
        <section className="panel overflow-hidden">
          <div className="border-b border-treasury-100 bg-[#f7f4ea] px-7 py-5">
            <div className="rounded-xl border border-[#c9971a]/35 bg-[#f7f4ea] p-3 shadow-inner">
              <img src="/treasury-logo-compact.png" alt="National Treasury" className="h-24 w-full object-contain" />
            </div>
          </div>
          <div className="p-7 sm:p-8">
          <p className="text-sm font-semibold text-treasury-gold">Sign in</p>
          <h2 className="mt-2 text-3xl font-semibold text-treasury-950">Welcome back</h2>
          <p className="mt-3 text-sm leading-6 text-treasury-700">
            Use your platform account to continue managing the national budget calendar.
          </p>

          <form className="mt-7 space-y-5" onSubmit={onSubmit}>
            <Input label="Email" type="email" placeholder="name@example.gov.za" error={errors.email?.message} {...register("email")} />
            <Input label="Password" type="password" placeholder="Enter your password" error={errors.password?.message} {...register("password")} />

            {loginMutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getLoginErrorMessage(loginMutation.error)}
              </div>
            ) : null}

            <Button type="submit" className="w-full justify-center" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? "Signing in..." : "Login"}
            </Button>

            <Link className="block text-center text-sm font-medium text-treasury-700 hover:text-treasury-900" to="/forgot-password">
              Forgot password?
            </Link>

            <Link className="block text-center text-sm font-medium text-treasury-700 hover:text-treasury-900" to="/register">
              Create an account
            </Link>
          </form>
          </div>
        </section>
      </div>
    </div>
  );
}
