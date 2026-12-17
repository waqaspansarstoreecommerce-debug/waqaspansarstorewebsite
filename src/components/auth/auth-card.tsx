import type { ReactNode } from "react";

export function AuthCard({ title, description, children }: Readonly<{ title: string; description: string; children: ReactNode }>) {
  return (
    <main className="mx-auto min-h-[70vh] w-full max-w-md px-4 py-10 sm:py-16">
      <section className="rounded-xl border border-sage-light bg-white p-6 shadow-[var(--shadow-sm)] sm:p-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">WAQAS PANSAR STORE</p>
        <h1 className="text-3xl font-bold text-forest">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  );
}
