import type { ProductReview } from "@/types/review";

export function ReviewSummary({ reviews, stats }: Readonly<{ reviews: ProductReview[]; stats?: { average: number | null; count: number; distribution: Record<number, number> } }>) {
  if (!stats && reviews.length === 0) {
    return (
      <p className="text-sm text-muted" role="status">
        No approved customer reviews are available yet.
      </p>
    );
  }

  if (stats && stats.count === 0) {
    return (
      <p className="text-sm text-muted" role="status">
        No approved customer reviews are available yet.
      </p>
    );
  }

  const average = stats?.average ?? (reviews.length > 0
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : null);
  const count = stats?.count ?? reviews.length;

  if (average === null) {
    return (
      <p className="text-sm text-muted" role="status">
        No approved customer reviews are available yet.
      </p>
    );
  }
  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: stats?.distribution?.[rating] ?? reviews.filter((review) => review.rating === rating).length,
  }));

  return (
    <div className="grid gap-5 sm:grid-cols-[180px_1fr] sm:items-center">
      <div className="text-center sm:text-left">
        <p className="text-4xl font-bold text-forest">{average.toFixed(1)}</p>
        <p className="mt-1 text-sm text-gold" aria-label={`${average.toFixed(1)} out of 5 average rating`}>
          {"★".repeat(Math.round(average))}{"☆".repeat(5 - Math.round(average))}
        </p>
        <p className="mt-1 text-xs text-muted">{count} approved {count === 1 ? "review" : "reviews"}</p>
      </div>

      <div className="grid gap-2">
        {distribution.map((item) => (
          <div key={item.rating} className="grid grid-cols-[36px_1fr_28px] items-center gap-2 text-xs text-muted">
            <span>{item.rating} star</span>
            <div className="h-2 overflow-hidden rounded-full bg-sage-light">
              <div className="h-full rounded-full bg-gold" style={{ width: `${count ? (item.count / count) * 100 : 0}%` }} />
            </div>
            <span>{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
