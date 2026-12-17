"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface AdminReview {
  id: string;
  productId: string;
  productName: string | null;
  customerName: string | null;
  rating: number | null;
  title: string;
  comment: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
}

export function AdminReviewList() {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [rating, setRating] = useState("all");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  async function getToken() {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error("Administrator authentication is required.");
    return user.getIdToken();
  }

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = await getToken();
        const params = new URLSearchParams({ search, status, rating, limit: "25" });
        const response = await fetch(`/api/admin/reviews?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { reviews?: AdminReview[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load reviews.");
        if (active) {
          setReviews(result.reviews || []);
          setCursor(result.nextCursor || null);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load reviews.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [search, status, rating]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const token = await getToken();
      const params = new URLSearchParams({ search, status, rating, limit: "25", cursor });
      const response = await fetch(`/api/admin/reviews?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { reviews?: AdminReview[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more reviews.");
      setReviews((current) => [...current, ...(result.reviews || [])]);
      setCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more reviews.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Operations</p>
        <h1 className="mt-2 text-3xl font-bold text-forest">Reviews</h1>
      </header>

      <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-[minmax(0,1fr)_180px_150px]">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product, customer or review" className="h-11 rounded-lg border border-sage px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Moderation</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <select value={rating} onChange={(event) => setRating(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Ratings</option>
          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} Stars</option>)}
        </select>
      </div>

      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading reviews...</p> : null}
      {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      {!loading && !error && reviews.length === 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
          <h2 className="text-xl font-bold text-forest">No reviews found</h2>
          <p className="mt-2 text-sm text-muted">No actual review records match the current search and filters.</p>
        </section>
      ) : null}

      {!loading && reviews.length > 0 ? (
        <div className="mt-6 grid gap-3">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-xl border border-sage-light bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs text-muted">Review #{review.id}</p>
                  <p className="mt-1 font-bold text-forest">{review.productName || "Product unavailable"}</p>
                  <p className="mt-1 text-sm text-muted">{review.customerName || "Customer unavailable"}</p>
                  {review.title ? <p className="mt-2 font-semibold text-charcoal">{review.title}</p> : null}
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted">{review.comment || "Review text unavailable"}</p>
                </div>
                <div className="grid min-w-40 grid-cols-2 gap-4 text-sm">
                  <div><p className="text-xs text-muted">Rating</p><p className="font-bold text-gold">{review.rating !== null ? `${review.rating}/5` : "Unavailable"}</p></div>
                  <div><p className="text-xs text-muted">Status</p><p className="font-semibold capitalize">{review.status}</p></div>
                  <div className="col-span-2"><p className="text-xs text-muted">Submitted</p><p className="font-semibold">{review.createdAt ? new Date(review.createdAt).toLocaleString("en-PK") : "Unavailable"}</p></div>
                </div>
                <Link href={`/admin/reviews/${review.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">Review Details</Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {!loading && cursor ? (
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">
            {loadingMore ? "Loading..." : "Load More"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
