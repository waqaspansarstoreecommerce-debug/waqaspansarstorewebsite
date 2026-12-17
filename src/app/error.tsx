"use client";

export default function GlobalError({ reset }: Readonly<{ error: Error & { digest?: string }; reset: () => void }>) {
  return (
    <main className="flex min-h-[50vh] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <button type="button" onClick={reset} className="mt-4 rounded-md bg-emerald-700 px-4 py-2 text-white">
        Try again
      </button>
    </main>
  );
}
