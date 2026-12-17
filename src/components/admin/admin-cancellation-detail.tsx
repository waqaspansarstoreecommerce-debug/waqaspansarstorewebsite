"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth-context";
import type { AdminCancellationRequest } from "@/types/cancellation";

interface AdminCancellationDetailProps {
  requestId: string;
}

interface AssociatedOrder {
  id: string;
  orderNumber: string;
  status: string;
  total: number | null;
  paymentStatus: string;
}

export function AdminCancellationDetail({ requestId }: Readonly<AdminCancellationDetailProps>) {
  const { user, loading: authLoading } = useAuth();
  const [request, setRequest] = useState<AdminCancellationRequest | null>(null);
  const [order, setOrder] = useState<AssociatedOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError("");
    if (!user) {
      setRequest(null);
      setOrder(null);
      setError("Administrator authentication is required.");
      setLoading(false);
      return;
    }

    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/cancellations/${encodeURIComponent(requestId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as {
        request?: AdminCancellationRequest;
        order?: AssociatedOrder | null;
        error?: string;
      };
      if (sequence !== requestSequence.current) return;
      if (!response.ok || !result.request) throw new Error(result.error || "Unable to load cancellation request.");
      setRequest(result.request);
      setOrder(result.order || null);
    } catch (caught) {
      if (sequence === requestSequence.current) {
        setError(caught instanceof Error ? caught.message : "Unable to load cancellation request.");
      }
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [requestId, user]);

  useEffect(() => {
    if (authLoading) return;
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, load]);

  async function review(action: "approve" | "reject") {
    if (busy || !request) return;
    const reason = rejectionReason.trim();
    if (action === "reject" && (reason.length < 3 || reason.length > 500)) {
      setError("Enter a rejection reason between 3 and 500 characters.");
      return;
    }
    const prompt = action === "approve"
      ? "Approve this cancellation and restore any inventory deducted for the order?"
      : "Reject this cancellation request?";
    if (!window.confirm(prompt)) return;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!user) throw new Error("Administrator authentication is required.");
      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/cancellations/${encodeURIComponent(requestId)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(action === "reject" ? { reason } : {}) }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Unable to process the cancellation request.");
      setMessage(result.message || "Cancellation request processed.");
      setRejectionReason("");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to process the cancellation request.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-sm text-muted" role="status">Loading cancellation request...</p>;
  if (error && !request) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!request) return <p className="text-sm text-muted">Cancellation request unavailable.</p>;

  return (
    <section>
      <Link href="/admin/cancellations" className="text-sm font-bold text-forest">&larr; Back to Cancellation Requests</Link>
      <header className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Request {request.requestId}</p>
          <h1 className="mt-2 text-3xl font-bold text-forest">Cancellation Details</h1>
        </div>
        <span className="w-fit rounded-full border border-sage-light bg-white px-4 py-2 text-sm font-bold capitalize text-forest">{request.status}</span>
      </header>

      {message ? <p className="mt-5 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}
      {error ? <p className="mt-5 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-sage-light bg-white p-5">
          <h2 className="text-lg font-bold text-forest">Request</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-xs text-muted">Reason</dt><dd className="mt-1">{request.reason || "No reason recorded."}</dd></div>
            <div><dt className="text-xs text-muted">Submitted</dt><dd className="mt-1">{request.requestedAt ? new Date(request.requestedAt).toLocaleString("en-PK") : "Unavailable"}</dd></div>
            <div><dt className="text-xs text-muted">Order status</dt><dd className="mt-1 capitalize">{request.orderStatus}</dd></div>
            {request.rejectionReason ? <div><dt className="text-xs text-muted">Rejection reason</dt><dd className="mt-1 text-[var(--brand-danger)]">{request.rejectionReason}</dd></div> : null}
          </dl>
          {order ? (
            <Link href={`/admin/orders/${encodeURIComponent(order.id)}`} className="mt-5 inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">
              View order #{order.orderNumber}
            </Link>
          ) : <p className="mt-5 text-sm text-[var(--brand-danger)]">The associated order is unavailable.</p>}
        </section>

        <section className="rounded-xl border border-sage-light bg-white p-5">
          <h2 className="text-lg font-bold text-forest">Customer</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div><dt className="text-xs text-muted">Name</dt><dd className="mt-1">{request.customer.name || "Unavailable"}</dd></div>
            <div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 break-all">{request.customer.email || "Unavailable"}</dd></div>
            <div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1">{request.customer.phone || "Unavailable"}</dd></div>
            {order ? <div><dt className="text-xs text-muted">Order payment</dt><dd className="mt-1 capitalize">{order.paymentStatus}</dd></div> : null}
          </dl>
        </section>
      </div>

      <section className="mt-5 rounded-xl border border-sage-light bg-white p-5">
        <h2 className="text-lg font-bold text-forest">Request History</h2>
        {request.history.length === 0 ? <p className="mt-3 text-sm text-muted">No request history is available.</p> : (
          <ol className="mt-4 grid gap-4">
            {request.history.map((entry, index) => (
              <li key={`${entry.action}-${entry.at}-${index}`} className="border-l-2 border-gold pl-4">
                <p className="text-sm font-bold capitalize text-forest">{entry.action} · {entry.actorType}</p>
                <p className="text-xs text-muted">{entry.at ? new Date(entry.at).toLocaleString("en-PK") : "Time unavailable"}</p>
                {entry.reason ? <p className="mt-1 text-sm">{entry.reason}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      {request.status === "pending" ? (
        <section className="mt-5 rounded-xl border border-sage-light bg-white p-5">
          <h2 className="text-lg font-bold text-forest">Review Request</h2>
          <div className="mt-4 grid gap-3 sm:max-w-xl">
            <label htmlFor="cancellation-rejection-reason" className="text-sm font-semibold text-charcoal">Rejection reason (required to reject)</label>
            <textarea
              id="cancellation-rejection-reason"
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              minLength={3}
              maxLength={500}
              className="min-h-24 rounded-lg border border-sage px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => void review("approve")} disabled={busy} className="h-10 rounded-lg bg-forest px-4 text-sm font-bold text-white disabled:opacity-50">
                {busy ? "Processing..." : "Approve cancellation"}
              </button>
              <button type="button" onClick={() => void review("reject")} disabled={busy || rejectionReason.trim().length < 3} className="h-10 rounded-lg border border-sage px-4 text-sm font-bold text-forest disabled:opacity-50">
                Reject request
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </section>
  );
}
