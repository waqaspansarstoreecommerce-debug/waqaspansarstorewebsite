import { NewsletterForm } from "./newsletter-form";

export function NewsletterSection() {
  return (
    <section className="relative mt-16 overflow-hidden rounded-[1.5rem] bg-forest px-5 py-12 text-center text-white sm:px-8 sm:mt-20 lg:px-12" aria-labelledby="newsletter-title">
      <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full border border-gold/25" aria-hidden="true" />
      <div className="absolute -bottom-20 right-[-3rem] h-52 w-52 rounded-full bg-sage/10" aria-hidden="true" />

      <div className="relative mx-auto max-w-3xl">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-gold-light">Newsletter</p>
        <h2 id="newsletter-title" className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
          Stay Connected With Nature
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-white/80">
          Subscribe to receive updates about our latest herbal products, new arrivals and special offers.
        </p>
        <NewsletterForm />
      </div>
    </section>
  );
}
