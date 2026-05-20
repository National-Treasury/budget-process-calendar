import { forwardRef } from "react";
import type { InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";
import FormField from "./FormField";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, error, ...props },
  ref,
) {
  return (
    <FormField label={label} error={error}>
      <input
        ref={ref}
        className={cn(
          "w-full rounded-lg border border-treasury-200 bg-white px-4 py-3 text-treasury-950 outline-none transition placeholder:text-slate-400 focus:border-treasury-600 focus:ring-2 focus:ring-treasury-100",
          error ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100" : "",
          className,
        )}
        {...props}
      />
    </FormField>
  );
});

export default Input;
