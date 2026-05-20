import { forwardRef } from "react";
import type { SelectHTMLAttributes } from "react";
import { cn } from "../../lib/utils";
import FormField from "./FormField";

interface SelectOption {
  key?: string | number;
  label: string;
  value: string | number;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, label, error, options, placeholder, ...props },
  ref,
) {
  return (
    <FormField label={label} error={error}>
      <select
        ref={ref}
        className={cn(
          "w-full rounded-lg border border-treasury-200 bg-white px-4 py-3 text-treasury-950 outline-none transition focus:border-treasury-600 focus:ring-2 focus:ring-treasury-100",
          error ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100" : "",
          className,
        )}
        {...props}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.key ?? option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  );
});

export default Select;
