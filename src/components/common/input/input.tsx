import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, id, className = "", ...props }: InputProps) {
  return (
    <div className="grid gap-1.5">
      {label ? <label htmlFor={id} className="text-sm font-semibold text-charcoal">{label}</label> : null}
      <input
        id={id}
        aria-invalid={Boolean(error)}
        className={`h-11 w-full rounded-lg border border-sage bg-white px-3 text-charcoal placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60 ${error ? "border-brand-danger" : ""} ${className}`}
        {...props}
      />
      {error ? <p className="text-sm text-[var(--brand-danger)]">{error}</p> : null}
    </div>
  );
}
