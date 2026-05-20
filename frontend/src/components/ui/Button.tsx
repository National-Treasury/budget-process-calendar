import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const variantClasses: Record<Variant, string> = {
  primary: "bg-[#8C1603] text-white shadow-sm shadow-[#8C1603]/15 hover:bg-[#6f1102]",
  secondary: "bg-[#8C1603] text-white shadow-sm shadow-[#8C1603]/15 hover:bg-[#6f1102]",
  ghost: "border border-[#bed6b4] bg-white text-[#102917] hover:bg-[#f2f7f0]",
  danger: "bg-rose-600 text-white hover:bg-rose-700",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
});

export default Button;
