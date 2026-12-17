import Image from "next/image";
import Link from "next/link";
import type { Promotion } from "@/types/promotion";

export function PromotionalBanner({ promotion }: Readonly<{ promotion: Promotion }>) {
  return (
    <section className="relative mt-16 overflow-hidden rounded-[1.75rem] bg-forest px-5 py-10 text-white sm:px-8 sm:mt-20 lg:grid lg:grid-cols-[1fr_0.9fr] lg:items-center lg:px-12 lg:py-12" aria-labelledby="promotion-title">
      <div className="absolute -left-20 top-[-8rem] h-64 w-64 rounded-full border border-gold/25" aria-hidden="true" />
      <div className="absolute bottom-[-7rem] left-[38%] h-52 w-52 rounded-full bg-sage/10" aria-hidden="true" />

      <div className="relative max-w-xl text-center lg:text-left">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-gold-light">
          Natural Selection
        </p>
        <h2 id="promotion-title" className="text-balance text-3xl font-bold leading-tight sm:text-4xl">
          {promotion.title}
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base leading-7 text-white/80 sm:text-lg lg:mx-0">
          {promotion.description}
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
          <Link href={promotion.primaryCtaHref} className="inline-flex h-12 items-center justify-center rounded-lg bg-gold px-7 text-sm font-bold text-forest-dark transition-colors hover:bg-gold-light">
            {promotion.primaryCtaText}
          </Link>
          {promotion.secondaryCtaText && promotion.secondaryCtaHref ? (
            <Link href={promotion.secondaryCtaHref} className="inline-flex h-12 items-center justify-center rounded-lg border border-white/50 bg-white/5 px-7 text-sm font-bold text-white transition-colors hover:bg-white hover:text-forest">
              {promotion.secondaryCtaText}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="relative mt-9 lg:mt-0">
        <div className="absolute -right-3 -top-3 h-full w-full rounded-[1.25rem] border border-gold/40" aria-hidden="true" />
        <div className="relative aspect-[16/11] overflow-hidden rounded-[1.25rem] bg-cream shadow-[var(--shadow-lg)]">
          <Image
            src={promotion.image}
            alt={promotion.imageAlt}
            fill
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="object-cover"
          />
        </div>
      </div>
    </section>
  );
}
