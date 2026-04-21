import type { ReactNode } from "react";

interface FormFieldProps {
  label?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export default function FormField({ label, error, hint, children }: FormFieldProps) {
  return (
    <label className="block">
      {label ? <span className="field-label">{label}</span> : null}
      {children}
      {error ? <span className="mt-2 block text-sm text-rose-600">{error}</span> : null}
      {!error && hint ? <span className="mt-2 block text-sm text-slate-500">{hint}</span> : null}
    </label>
  );
}
