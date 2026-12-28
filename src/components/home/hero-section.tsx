import Image from "next/image";
import Link from "next/link";

export function HomeHero() {
  return (
    <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-cream px-5 py-10 sm:px-8 sm:py-14 lg:px-14 lg:py-16" aria-labelledby="homepage-hero-title">
      <div className="absolute -left-24 -top-24 h-64 w-64 rounded-full border border-gold/25" aria-hidden="true" />
      <div className="absolute -right-16 bottom-[-7rem] h-72 w-72 rounded-full bg-sage-light/60" aria-hidden="true" />

      <div className="relative grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-12">
        <div className="max-w-xl text-center lg:text-left">
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.22em] text-gold">
            WAQAS PANSAR STORE
          </p>
          <h1 id="homepage-hero-title" className="text-balance text-4xl font-bold leading-[1.08] tracking-tight text-forest sm:text-5xl lg:text-6xl">
            Discover the Natural Goodness of Herbal Products
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-muted sm:text-lg lg:mx-0">
            Explore carefully selected herbal ingredients and natural products from WAQAS PANSAR STORE.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link href="/shop" className="inline-flex h-12 items-center justify-center rounded-lg bg-forest px-7 text-sm font-bold text-white transition-colors hover:bg-forest-dark">
              Shop Now
            </Link>
            <Link href="/categories" className="inline-flex h-12 items-center justify-center rounded-lg border border-forest bg-white px-7 text-sm font-bold text-forest transition-colors hover:bg-sage-light">
              Explore Categories
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[620px]">
          <div className="absolute left-3 top-5 h-full w-full rounded-[1.5rem] border border-gold/40" aria-hidden="true" />
          <div className="relative aspect-[960/760] overflow-hidden rounded-[1.5rem] bg-white shadow-[var(--shadow-lg)]">
            <Image
              src="https://res.cloudinary.com/dydq149pq/image/upload/v1798495195/waqas-pansar-store/site/hero.jpg"
              alt="Natural herbal ingredients, dried botanicals and seeds"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 52vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
