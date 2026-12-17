export function Skeleton({ className = "" }: Readonly<{ className?: string }>) {
  return <div className={`animate-pulse rounded-lg bg-sage-light ${className}`} aria-hidden="true" />;
}
