export function LoadingSpinner({ label = "Loading" }: Readonly<{ label?: string }>) {
  return (
    <span className="inline-flex items-center gap-2" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-forest border-t-transparent" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
