import { TESTIMONIALS_CONTENT } from "@/constants/reviews";
import { reviewService } from "@/services/review.service";
import { TestimonialCard } from "./testimonial-card";

export async function TestimonialsSection() {
  let reviews: Awaited<ReturnType<typeof reviewService.listApproved>> = [];

  try {
    reviews = await reviewService.listApproved({ limit: 20 });
  } catch (error) {
    console.error("Testimonials unavailable", error);
  }

  return (
    <section className="mt-16 sm:mt-20" aria-labelledby="testimonials-title">
      <header className="mx-auto max-w-2xl text-center">
        <div className="mb-3 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
          <span className="h-px w-10 bg-gold/60" />
          <span className="text-xl">❧</span>
          <span className="h-px w-10 bg-gold/60" />
        </div>
        <h2 id="testimonials-title" className="text-balance text-3xl font-bold tracking-tight text-forest sm:text-4xl">
          {TESTIMONIALS_CONTENT.heading}
        </h2>
        <p className="mt-3 text-base leading-7 text-muted">
          {TESTIMONIALS_CONTENT.description}
        </p>
      </header>

      {reviews.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review) => (
            <TestimonialCard key={review.reviewId} review={review} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-xl border border-sage-light bg-cream px-6 py-10 text-center" role="status">
          <p className="mx-auto max-w-xl text-base leading-7 text-muted">
            {TESTIMONIALS_CONTENT.emptyMessage}
          </p>
        </div>
      )}
    </section>
  );
}
