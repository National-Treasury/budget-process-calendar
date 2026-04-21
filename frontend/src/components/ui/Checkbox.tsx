import { forwardRef } from "react";
import type { InputHTMLAttributes } from "react";
import FormField from "./FormField";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  hint?: string;
  error?: string;
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, hint, error, ...props },
  ref,
) {
  return (
    <FormField error={error} hint={hint}>
      <span className="flex min-h-11 items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
        <input ref={ref} type="checkbox" className="h-4 w-4 rounded border-slate-300" {...props} />
        <span>{label}</span>
      </span>
    </FormField>
  );
});

export default Checkbox;
