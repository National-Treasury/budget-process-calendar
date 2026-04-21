import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { getLoginErrorMessage, useLogin, useWindowsLogin } from "../../features/auth/useLogin";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const loginMutation = useLogin();
  const windowsLoginMutation = useWindowsLogin();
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
  const windowsMode = searchParams.get("mode") === "windows";

  const onSubmit = handleSubmit(async (values) => {
    await loginMutation.mutateAsync(values);
    navigate(from, { replace: true });
  });

  async function onWindowsSignIn() {
    await windowsLoginMutation.mutateAsync();
    navigate(from, { replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="grid w-full max-w-6xl gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="panel hidden overflow-hidden p-10 lg:block">
          <p className="text-sm uppercase tracking-[0.28em] text-orange-700">National Budget Process</p>
          <h1 className="mt-5 text-5xl font-semibold leading-tight text-slate-950">
            One workspace for every budget milestone that matters.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-slate-600">
            Track financial years, assign process owners, plan around public holidays, and keep key events visible from
            drafting through completion.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {[
              "JWT-secured admin workspace",
              "Master data management",
              "Holiday-aware scheduling",
              "Sprint 1 event operations",
            ].map((item) => (
              <div key={item} className="rounded-3xl border border-orange-100 bg-orange-50/70 p-5 text-sm font-medium text-slate-800">
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="panel p-8 sm:p-10">
          <p className="text-sm uppercase tracking-[0.28em] text-slate-500">Sign in</p>
          <h2 className="mt-4 text-4xl font-semibold text-slate-950">Welcome back</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Use your platform account to continue managing the national budget calendar.
          </p>

          <form className="mt-8 space-y-5" onSubmit={onSubmit}>
            {windowsMode ? (
              <div className="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">
                Windows sign-in is enabled for this invitation. You must be connected to the organization network.
              </div>
            ) : null}

            <Input label="Email" type="email" placeholder="name@example.gov.za" error={errors.email?.message} {...register("email")} />
            <Input label="Password" type="password" placeholder="Enter your password" error={errors.password?.message} {...register("password")} />

            {loginMutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getLoginErrorMessage(loginMutation.error)}
              </div>
            ) : null}

            <Button type="submit" className="w-full justify-center" disabled={loginMutation.isPending || windowsLoginMutation.isPending}>
              {loginMutation.isPending ? "Signing in..." : "Continue to workspace"}
            </Button>

            <div className="relative pt-2">
              <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-slate-200" />
              <p className="relative mx-auto w-fit bg-white px-3 text-xs font-medium uppercase tracking-[0.2em] text-slate-400">or</p>
            </div>

            {windowsLoginMutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getLoginErrorMessage(windowsLoginMutation.error)}
              </div>
            ) : null}

            <Button
              variant="secondary"
              onClick={() => void onWindowsSignIn()}
              className="w-full justify-center"
              disabled={windowsLoginMutation.isPending || loginMutation.isPending}
            >
              {windowsLoginMutation.isPending ? "Signing in with SSO..." : "Sign in with SSO"}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
