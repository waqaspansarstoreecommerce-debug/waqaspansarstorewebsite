"use client";

import { useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { CustomerCancellationRequest } from "@/types/cancellation";

interface OrderActionsProps {
  orderId: string;
  cancellationAllowed?: boolean;
  reorderAvailable?: boolean;
  onCancellationSubmitted?: (request: CustomerCancellationRequest) => void;
}

export function OrderActions({
  orderId,
  cancellationAllowed = false,
  reorderAvailable = false,
  onCancellationSubmitted,
}: Readonly<OrderActionsProps>) {
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "success">("idle");
  const [message, setMessage] = useState("");

  async function getIdToken() {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error("Please sign in to continue.");
    return user.getIdToken();
  }

  async function handleCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      const token = await getIdToken();
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason }),
      });

      const result = await response.json() as {
        success?: boolean;
        error?: string;
        requestId?: string;
        status?: "pending";
        requestedAt?: string;
        reason?: string;
      };

      if (!response.ok) {
        setStatus("error");
        setMessage(result.error ?? "Cancellation could not be submitted.");
        return;
      }

      setStatus("success");
      setMessage("Cancellation request submitted.");
      setShowCancelForm(false);
      if (result.requestId && result.status === "pending" && result.requestedAt) {
        onCancellationSubmitted?.({
          requestId: result.requestId,
          status: "pending",
          requestedAt: result.requestedAt,
          reviewedAt: null,
          rejectionReason: null,
          reason: result.reason || reason.trim(),
          history: [],
        });
      }
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Cancellation could not be submitted.");
    }
  }

  async function handleReorder() {
    setStatus("loading");
    setMessage("");

    try {
      const token = await getIdToken();
      const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/reorder`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });

      const result = await response.json() as { success?: boolean; error?: string };

      if (!response.ok) {
        setStatus("error");
        setMessage(result.error ?? "Reorder could not be prepared.");
        return;
      }

      setStatus("success");
      setMessage("Reorder prepared. Review the cart before checkout.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Reorder could not be prepared.");
    }
  }

  return (
    <div className="grid gap-3">
      {reorderAvailable ? (
        <button
          type="button"
          onClick={() => void handleReorder()}
          disabled={status === "loading"}
          className="h-11 rounded-lg bg-forest px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "loading" ? "Preparing..." : "Reorder"}
        </button>
      ) : (
        <button type="button" disabled className="h-11 rounded-lg border border-sage px-5 text-sm font-bold text-muted disabled:cursor-not-allowed disabled:opacity-60">
          Reorder unavailable
        </button>
      )}

      {cancellationAllowed ? (
        <>
          {!showCancelForm ? (
            <button
              type="button"
              onClick={() => setShowCancelForm(true)}
              className="h-11 rounded-lg border border-[var(--brand-danger)] px-5 text-sm font-bold text-[var(--brand-danger)]"
            >
              Cancel Order
            </button>
          ) : (
            <form onSubmit={handleCancellation} className="grid gap-3 rounded-xl border border-sage-light bg-cream p-4">
              <p className="text-sm font-semibold text-charcoal">Cancel this order request</p>
              <label htmlFor="cancellation-reason" className="text-xs font-semibold text-muted">Cancellation reason <span>(required)</span></label>
              <textarea
                id="cancellation-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                minLength={3}
                maxLength={500}
                className="min-h-24 w-full rounded-lg border border-sage bg-white px-3 py-2 text-sm"
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="submit" disabled={status === "loading"} className="h-10 rounded-lg bg-[var(--brand-danger)] px-4 text-sm font-bold text-white disabled:opacity-60">
                  Submit Cancellation Request
                </button>
                <button type="button" onClick={() => setShowCancelForm(false)} className="h-10 rounded-lg border border-sage px-4 text-sm font-bold text-forest">
                  Keep Order
                </button>
              </div>
            </form>
          )}
        </>
      ) : (
        <button type="button" disabled className="h-11 rounded-lg border border-sage px-5 text-sm font-bold text-muted disabled:cursor-not-allowed disabled:opacity-60">
          Cancellation unavailable
        </button>
      )}

      {message ? <p role="status" aria-live="polite" className={`text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>{message}</p> : null}
    </div>
  );
}
