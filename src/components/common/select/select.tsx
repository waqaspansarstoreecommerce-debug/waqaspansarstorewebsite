import type { SelectHTMLAttributes } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export function Select({ label, error, id, className = "", children, ...props }: SelectProps) {
  return (
    <div className="grid gap-1.5">
      {label ? <label htmlFor={id} className="text-sm font-semibold text-charcoal">{label}</label> : null}
      <select
        id={id}
        aria-invalid={Boolean(error)}
        className={`h-11 w-full rounded-lg border border-sage bg-white px-3 text-charcoal ${error ? "border-brand-danger" : ""} ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? <p className="text-sm text-[var(--brand-danger)]">{error}</p> : null}
    </div>
  );
}
