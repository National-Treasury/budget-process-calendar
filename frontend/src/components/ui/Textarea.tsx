import { forwardRef } from "react";
import type { TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/utils";
import FormField from "./FormField";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, label, error, hint, ...props },
  ref,
) {
  return (
    <FormField label={label} error={error} hint={hint}>
      <textarea
        ref={ref}
        className={cn(
          "min-h-28 w-full rounded-lg border border-treasury-200 bg-white px-4 py-3 text-treasury-950 outline-none transition focus:border-treasury-600 focus:ring-2 focus:ring-treasury-100",
          error ? "border-rose-300 focus:border-rose-500 focus:ring-rose-100" : "",
          className,
        )}
        {...props}
      />
    </FormField>
  );
});

export default Textarea;
