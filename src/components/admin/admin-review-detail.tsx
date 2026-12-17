"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface Review {
  id: string;
  productId: string;
  productName: string | null;
  userId: string | null;
  customerName: string | null;
  rating: number | null;
  title: string;
  comment: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  isVerifiedPurchase: boolean | null;
}

interface ModerationEntry {
  status: string | null;
  timestamp: string;
  updatedBy: string | null;
}

export function AdminReviewDetail({ reviewId }: { reviewId: string }) {
  const [review, setReview] = useState<Review | null>(null);
  const [history, setHistory] = useState<ModerationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function getToken() {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error("Administrator authentication is required.");
    return user.getIdToken();
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/reviews/${reviewId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { review?: Review; moderationHistory?: ModerationEntry[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load review.");
      setReview(result.review || null);
      setHistory(result.moderationHistory || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load review.");
    } finally {
      setLoading(false);
    }
  }, [reviewId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function moderate(status: "approved" | "rejected") {
    if (!review || busy) return;
    if (!window.confirm(`Confirm changing this review to ${status}?`)) return;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/reviews/${reviewId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Unable to moderate review.");
      setMessage(result.message || "Review moderated.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to moderate review.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-sm text-muted" role="status">Loading review...</p>;
  if (error && !review) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!review) return <p className="text-sm text-muted">Review unavailable.</p>;

  const canApprove = review.status === "pending";
  const canReject = review.status === "pending" || review.status === "approved";

  return (
    <div>
      <Link href="/admin/reviews" className="text-sm font-bold text-forest">&larr; Back to Reviews</Link>
      <header className="mt-4">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Review #{review.id}</p>
        <h1 className="mt-2 text-3xl font-bold text-forest">Review Details</h1>
      </header>

      {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}
      {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-xl border border-sage-light bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs text-muted">Product</p>
              <p className="mt-1 text-lg font-bold text-forest">{review.productName || "Product unavailable"}</p>
            </div>
            <p className="rounded-lg border border-sage-light px-3 py-2 text-sm font-bold capitalize">{review.status}</p>
          </div>

          <div className="mt-5 border-t border-sage-light pt-5">
            {review.title ? <h2 className="text-xl font-bold text-charcoal">{review.title}</h2> : null}
            <p className="mt-3 text-base leading-7 text-muted">{review.comment || "Review text unavailable"}</p>
            <p className="mt-4 text-lg font-bold text-gold">{review.rating !== null ? `${review.rating}/5` : "Rating unavailable"}</p>
            {review.isVerifiedPurchase ? <p className="mt-2 text-xs font-bold text-forest">Verified purchase</p> : null}
          </div>
        </section>

        <aside className="grid content-start gap-5">
          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Customer</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-xs text-muted">Name</dt><dd className="font-semibold">{review.customerName || "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">Customer ID</dt><dd className="break-all">{review.userId || "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">Submitted</dt><dd>{review.createdAt ? new Date(review.createdAt).toLocaleString("en-PK") : "Unavailable"}</dd></div>
            </dl>
          </section>

          {(canApprove || canReject) ? (
            <section className="rounded-xl border border-sage-light bg-white p-5">
              <h2 className="text-lg font-bold text-forest">Moderation</h2>
              <div className="mt-3 grid gap-2">
                {canApprove ? <button type="button" disabled={busy} onClick={() => void moderate("approved")} className="h-10 rounded-lg bg-forest text-sm font-bold text-white disabled:opacity-50">Approve Review</button> : null}
                {canReject ? <button type="button" disabled={busy} onClick={() => void moderate("rejected")} className="h-10 rounded-lg border border-[var(--brand-danger)] text-sm font-bold text-[var(--brand-danger)] disabled:opacity-50">Reject Review</button> : null}
              </div>
            </section>
          ) : null}

          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Moderation History</h2>
            {history.length === 0 ? <p className="mt-3 text-sm text-muted">No moderation history is available.</p> : (
              <ol className="mt-3 space-y-3">
                {[...history].reverse().map((entry, index) => (
                  <li key={`${entry.timestamp}-${index}`} className="border-l-2 border-gold pl-3 text-sm">
                    <p className="font-bold capitalize">{entry.status || "Status unavailable"}</p>
                    {entry.timestamp ? <p className="text-xs text-muted">{new Date(entry.timestamp).toLocaleString("en-PK")}</p> : null}
                    {entry.updatedBy ? <p className="mt-1 break-all text-xs text-muted">Admin: {entry.updatedBy}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
