import { WHY_CHOOSE_US } from "@/constants/trust";
import { TrustCard } from "./trust-card";

export function WhyChooseUs() {
  return (
    <section className="relative mt-16 overflow-hidden rounded-[1.5rem] bg-cream px-5 py-12 sm:px-8 sm:mt-20 lg:px-12" aria-labelledby="why-choose-us-title">
      <div className="absolute right-[-5rem] top-[-5rem] h-48 w-48 rounded-full border border-gold/20" aria-hidden="true" />
      <div className="absolute bottom-[-4rem] left-[-4rem] h-40 w-40 rounded-full bg-sage-light/50" aria-hidden="true" />

      <header className="relative mx-auto max-w-2xl text-center">
        <div className="mb-3 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
          <span className="h-px w-10 bg-gold/60" />
          <span className="text-xl">❧</span>
          <span className="h-px w-10 bg-gold/60" />
        </div>
        <h2 id="why-choose-us-title" className="text-balance text-3xl font-bold tracking-tight text-forest sm:text-4xl">
          Why Choose WAQAS PANSAR STORE?
        </h2>
        <p className="mt-3 text-base leading-7 text-muted">
          Your destination for exploring herbal ingredients and natural products.
        </p>
      </header>

      <div className="relative mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {WHY_CHOOSE_US.map((item) => (
          <TrustCard key={item.title} item={item} />
        ))}
      </div>
    </section>
  );
}
