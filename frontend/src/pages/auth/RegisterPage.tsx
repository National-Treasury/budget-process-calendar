import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useRegister } from "../../features/auth/useLogin";
import { getErrorMessage } from "../../lib/utils";

const schema = z.object({
  first_name: z.string().min(1, "First name is required."),
  last_name: z.string().optional(),
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

type RegisterValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegister();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const result = await registerMutation.mutateAsync(values);
    navigate(`/verify-email?email=${encodeURIComponent(result.email)}`, { replace: true });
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
          <p className="text-sm font-semibold text-treasury-gold">Create account</p>
          <h2 className="mt-2 text-3xl font-semibold text-treasury-950">Register</h2>
          <p className="mt-3 text-sm leading-6 text-treasury-700">
            Create a verified account to access Notification Center and manage your notification preferences.
          </p>

          <form className="mt-7 space-y-5" onSubmit={onSubmit}>
            <Input label="First name" error={errors.first_name?.message} {...register("first_name")} />
            <Input label="Last name" error={errors.last_name?.message} {...register("last_name")} />
            <Input label="Email" type="email" placeholder="name@example.gov.za" error={errors.email?.message} {...register("email")} />
            <Input label="Password" type="password" placeholder="Create a password" error={errors.password?.message} {...register("password")} />

            {registerMutation.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {getErrorMessage(registerMutation.error, "Unable to create your account.")}
              </div>
            ) : null}

            <Button type="submit" className="w-full justify-center" disabled={registerMutation.isPending}>
              {registerMutation.isPending ? "Creating account..." : "Create account"}
            </Button>

            <Link className="block text-center text-sm font-medium text-treasury-700 hover:text-treasury-800" to="/login">
              Back to sign in
            </Link>
          </form>
          </div>
        </section>
      </div>
    </div>
  );
}
