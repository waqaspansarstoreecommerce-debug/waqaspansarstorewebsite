export default function Loading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <span className="sr-only">Loading...</span>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-700 border-t-transparent" />
    </div>
  );
}
