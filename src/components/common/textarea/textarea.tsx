import type { TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, id, className = "", ...props }: TextareaProps) {
  return (
    <div className="grid gap-1.5">
      {label ? <label htmlFor={id} className="text-sm font-semibold text-charcoal">{label}</label> : null}
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        className={`min-h-28 w-full resize-y rounded-lg border border-sage bg-white px-3 py-2.5 text-charcoal placeholder:text-muted ${error ? "border-[var(--brand-danger)]" : ""} ${className}`}
        {...props}
      />
      {error ? <p className="text-sm text-[var(--brand-danger)]">{error}</p> : null}
    </div>
  );
}
