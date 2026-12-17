"use client";

import { useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

export function ReviewForm({ productId }: Readonly<{ productId: string }>) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    const user = firebaseAuth.currentUser;

    if (!user) {
      setStatus("error");
      setMessage("Please sign in before submitting a review.");
      return;
    }

    const token = await user.getIdToken();

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, rating, title, comment }),
      });

      const result = await response.json() as { success?: boolean; message?: string; error?: string };

      if (!response.ok) {
        setStatus("error");
        setMessage(result.error ?? "Unable to submit your review.");
        return;
      }

      setStatus("success");
      setMessage(result.message ?? "Review submitted.");
      setRating(0);
      setTitle("");
      setComment("");
    } catch {
      setStatus("error");
      setMessage("Unable to submit your review. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-sage-light bg-white p-5">
      <h3 className="text-lg font-bold text-forest">Write a Review</h3>
      <p className="mt-2 text-xs leading-5 text-muted">Review submission requires sign in. Submitted reviews await moderation.</p>

      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-semibold text-charcoal">Rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              aria-pressed={rating === value}
              className={`grid h-10 w-10 place-items-center rounded-lg text-xl ${rating >= value ? "text-gold" : "text-sage"}`}
            >
              ★
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-4">
        <div>
          <label htmlFor="review-title" className="mb-2 block text-sm font-semibold text-charcoal">Review title</label>
          <input id="review-title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={120} className="h-11 w-full rounded-lg border border-sage px-3 text-sm" placeholder="Summarize your review" />
        </div>

        <div>
          <label htmlFor="review-comment" className="mb-2 block text-sm font-semibold text-charcoal">Review description</label>
          <textarea id="review-comment" value={comment} onChange={(event) => setComment(event.target.value)} required minLength={10} maxLength={2000} className="min-h-28 w-full resize-y rounded-lg border border-sage px-3 py-2.5 text-sm" placeholder="Share your experience" />
        </div>
      </div>

      <button type="submit" disabled={status === "loading"} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {status === "loading" ? "Submitting..." : "Submit Review"}
      </button>

      <p role="status" aria-live="polite" className={`mt-4 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>
        {message}
      </p>
    </form>
  );
}
