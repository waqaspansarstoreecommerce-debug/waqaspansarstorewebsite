import Image from "next/image";

export function AboutHero() {
  return (
    <section className="relative overflow-hidden rounded-[1.75rem] bg-cream px-5 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-16" aria-labelledby="about-title">
      <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full border border-gold/25" aria-hidden="true" />
      <div className="relative grid items-center gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        <div>
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-gold">Our Store</p>
          <h1 id="about-title" className="text-balance text-4xl font-bold leading-tight tracking-tight text-forest sm:text-5xl">
            About WAQAS PANSAR STORE
          </h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-muted sm:text-lg">
            Welcome to WAQAS PANSAR STORE, your destination for herbal products and natural ingredients. We aim to make exploring and shopping for herbal products simple and convenient.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -right-3 -top-3 h-full w-full rounded-[1.25rem] border border-gold/40" aria-hidden="true" />
          <div className="relative aspect-[16/11] overflow-hidden rounded-[1.25rem] bg-white shadow-[var(--shadow-lg)]">
            <Image
              src="https://res.cloudinary.com/dydq149pq/image/upload/v1798495195/waqas-pansar-store/site/hero.jpg"
              alt="Natural botanical ingredients and herbal selections"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
