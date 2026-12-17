import Image from "next/image";
import type { ProductReview } from "@/types/review";

export function TestimonialCard({ review }: Readonly<{ review: ProductReview }>) {
  const rating = Math.max(1, Math.min(5, Math.round(review.rating)));

  return (
    <article className="rounded-xl border border-sage-light bg-white p-6 shadow-[var(--shadow-sm)] transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)]">
      <header className="flex items-center gap-3">
        {review.customerPhotoUrl ? (
          <Image
            src={review.customerPhotoUrl}
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-12 w-12 place-items-center rounded-full bg-sage-light text-sm font-bold text-forest" aria-hidden="true">
            {review.displayName.charAt(0).toUpperCase()}
          </span>
        )}
        <div>
          <h3 className="font-bold text-charcoal">{review.displayName}</h3>
          {review.isVerifiedPurchase ? (
            <p className="mt-0.5 text-xs font-semibold text-forest">Verified purchase</p>
          ) : null}
        </div>
      </header>

      <p className="mt-5 text-sm leading-7 text-muted">“{review.comment}”</p>

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-sage-light pt-4">
        <p className="text-sm text-gold" aria-label={`${rating} out of 5 stars`}>
          <span aria-hidden="true">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>
        </p>
        <time className="text-xs text-muted" dateTime={review.createdAt}>{review.createdAt}</time>
      </footer>
    </article>
  );
}
