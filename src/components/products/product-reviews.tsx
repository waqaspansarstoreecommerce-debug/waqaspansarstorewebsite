import { reviewService } from "@/services/review.service";
import type { ProductReview } from "@/types/review";
import { ReviewSummary } from "./review-summary";
import { ReviewForm } from "./review-form";

export async function ProductReviews({ productId }: Readonly<{ productId: string }>) {
  let reviews: ProductReview[] = [];

  let stats: { average: number | null; count: number; distribution: Record<number, number> } = {
    average: null,
    count: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  };

  try {
    [reviews, stats] = await Promise.all([
      reviewService.listApproved({ productId, limit: 20 }),
      reviewService.getApprovedStats({ productId }),
    ]);
  } catch {
    reviews = [];
  }

  return (
    <section className="mt-16 border-t border-sage-light pt-10" aria-labelledby="customer-reviews-title">
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Customer Feedback</p>
        <h2 id="customer-reviews-title" className="mt-2 text-3xl font-bold tracking-tight text-forest">Customer Reviews</h2>
      </header>

      <div className="mt-7 grid gap-6 lg:grid-cols-[0.38fr_0.62fr]">
        <div>
          <ReviewSummary reviews={reviews} stats={stats} />

          {reviews.length > 0 ? (
            <div className="mt-6 grid gap-4">
              {reviews.map((review) => (
                <article key={review.reviewId} className="rounded-xl border border-sage-light bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-charcoal">{review.displayName}</h3>
                    <time className="text-xs text-muted" dateTime={review.createdAt}>{review.createdAt}</time>
                  </div>
                  {review.title ? <p className="mt-3 font-semibold text-forest">{review.title}</p> : null}
                  <p className="mt-2 text-sm leading-7 text-muted">{review.comment}</p>
                  {review.isVerifiedPurchase ? <p className="mt-3 text-xs font-semibold text-forest">Verified purchase</p> : null}
                  <p className="mt-3 text-sm text-gold" aria-label={`${review.rating} out of 5 stars`}>
                    <span aria-hidden="true">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-xl border border-sage-light bg-cream px-5 py-8 text-sm leading-7 text-muted">
              Customer reviews will appear here as verified and approved experiences are available.
            </p>
          )}
        </div>

        <ReviewForm productId={productId} />
      </div>
    </section>
  );
}
