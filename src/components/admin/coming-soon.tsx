export function ComingSoon({ title }: Readonly<{ title: string }>) {
  return (
    <section className="rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Admin Section</p>
      <h1 className="mt-3 text-3xl font-bold text-forest">{title}</h1>
      <p className="mt-4 text-sm text-muted">This management feature is coming soon. No sample records or management actions are enabled.</p>
    </section>
  );
}
