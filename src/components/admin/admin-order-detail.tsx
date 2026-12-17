"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface OrderDetail {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerId: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  lines: Array<{ name?: string; productSlug?: string; quantity?: number; unitPrice?: number; subtotal?: number }>;
  deliveryAddress: Record<string, unknown> | null;
  deliveryCharge: number | null;
  subtotal: number | null;
  discount: number | null;
  total: number | null;
  currency: "PKR";
}

interface TrackingEvent {
  id: string;
  status: string;
  description: string;
  timestamp: string;
}

interface CancellationRequest {
  id: string;
  status: string;
  reason: string | null;
  requestedAt: string;
}

const transitions: Record<string, string[]> = {
  pending: ["confirmed", "processing", "cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["out-for-delivery", "cancelled"],
  "out-for-delivery": ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
  failed: [],
};

export function AdminOrderDetail({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [tracking, setTracking] = useState<TrackingEvent[]>([]);
  const [cancellations, setCancellations] = useState<CancellationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [trackingDescription, setTrackingDescription] = useState("");
  const [cashNote, setCashNote] = useState("");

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
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { order?: OrderDetail; tracking?: TrackingEvent[]; cancellations?: CancellationRequest[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load order.");
      setOrder(result.order || null);
      setTracking(result.tracking || []);
      setCancellations(result.cancellations || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load order.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function updateStatus(nextStatus: string) {
    if (!order || busy) return;
    if (!window.confirm(`Change this order to ${nextStatus}?`)) return;

    setBusy(true);
    setMessage("");
    setError("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, trackingDescription: trackingDescription || undefined }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Unable to update order.");
      setMessage(result.message || "Order status updated.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update order.");
    } finally {
      setBusy(false);
    }
  }

  async function collectCODPayment() {
      if (!order || busy || order.paymentStatus === "paid" || order.status === "cancelled") return;
      if (!window.confirm(`Confirm that PKR ${(order.total ?? 0).toLocaleString("en-PK")} COD cash was received?`)) return;
      setBusy(true);
      setMessage("");
      setError("");
      try {
        const token = await getToken();
        const response = await fetch(`/api/admin/orders/${orderId}/payment`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ received: true, note: cashNote.trim() }),
        });
        const result = await response.json() as { error?: string; message?: string };
        if (!response.ok) throw new Error(result.error || "Unable to record COD cash.");
        setMessage(result.message || "COD payment recorded.");
        await load();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Unable to record COD cash.");
      } finally {
        setBusy(false);
      }
  }

  if (loading) return <p className="text-sm text-muted" role="status">Loading order...</p>;
  if (error && !order) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!order) return <p className="text-sm text-muted">Order unavailable.</p>;

  const pendingCancellation = cancellations.find((request) => request.status === "pending");
  const options = transitions[order.status] || [];

  return (
    <div>
      <Link href="/admin/orders" className="text-sm font-bold text-forest">&larr; Back to Orders</Link>
      <header className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Order #{order.orderNumber}</p>
          <h1 className="mt-2 text-3xl font-bold text-forest">Order Details</h1>
        </div>
        <p className="rounded-lg border border-sage-light bg-white px-3 py-2 text-sm font-bold capitalize">{order.status}</p>
      </header>

      {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}
      {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Items</h2>
            <div className="mt-4 divide-y divide-sage-light">
              {order.lines.map((line, index) => (
                <div key={`${line.productSlug || index}-${index}`} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div><p className="font-bold text-forest">{line.name || "Unnamed product"}</p><p className="text-muted">Quantity: {line.quantity ?? 0}</p></div>
                  <p className="font-bold">PKR {(line.subtotal ?? 0).toLocaleString("en-PK")}</p>
                </div>
              ))}
              {order.lines.length === 0 ? <p className="py-4 text-sm text-muted">No saved line items.</p> : null}
            </div>
            <div className="mt-4 border-t border-sage-light pt-4 text-sm">
              {order.subtotal !== null ? <div className="flex justify-between"><span>Subtotal</span><strong>PKR {order.subtotal.toLocaleString("en-PK")}</strong></div> : null}
              {order.discount !== null && order.discount > 0 ? <div className="mt-2 flex justify-between text-forest"><span>Discount</span><strong>-PKR {order.discount.toLocaleString("en-PK")}</strong></div> : null}
              {order.deliveryCharge !== null ? <div className="flex justify-between"><span>Delivery</span><strong>PKR {order.deliveryCharge.toLocaleString("en-PK")}</strong></div> : null}
              <div className="mt-2 flex justify-between text-base"><span className="font-bold">Total</span><strong className="text-forest">{order.total !== null ? `PKR ${order.total.toLocaleString("en-PK")}` : "Unavailable"}</strong></div>
            </div>
          </section>

          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Tracking</h2>
            {tracking.length === 0 ? <p className="mt-3 text-sm text-muted">No tracking events have been recorded.</p> : (
              <ol className="mt-4 space-y-4">
                {tracking.map((event) => (
                  <li key={event.id} className="border-l-2 border-gold pl-4">
                    <p className="text-sm font-bold capitalize text-forest">{event.status}</p>
                    <p className="mt-1 text-sm">{event.description}</p>
                    {event.timestamp ? <p className="mt-1 text-xs text-muted">{new Date(event.timestamp).toLocaleString("en-PK")}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-5">
          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Customer</h2>
            <dl className="mt-3 space-y-2 text-sm"><div><dt className="text-xs text-muted">Name</dt><dd className="font-semibold">{order.customerName || "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Email</dt><dd>{order.customerEmail || "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Phone</dt><dd>{order.customerPhone || "Unavailable"}</dd></div></dl>
            {order.deliveryAddress ? <div className="mt-4 border-t border-sage-light pt-4 text-sm"><p className="text-xs text-muted">Delivery Address</p><p className="mt-1">{Object.values(order.deliveryAddress).filter((value) => typeof value === "string").join(", ")}</p></div> : null}
          </section>

          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Payment</h2>
            <dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between"><dt className="text-muted">Status</dt><dd className="font-semibold capitalize">{order.paymentStatus.replace("-", " ")}</dd></div>{order.paymentMethod ? <div className="flex justify-between"><dt className="text-muted">Method</dt><dd className="font-semibold">{order.paymentMethod}</dd></div> : null}</dl>
            {order.paymentMethod === "cod" && order.paymentStatus !== "paid" && order.status !== "cancelled" ? (
              <div className="mt-4 grid gap-2">
                <label className="text-xs font-semibold text-muted" htmlFor="cash-collection-note">Cash Collection Note</label>
                <textarea id="cash-collection-note" value={cashNote} onChange={(event) => setCashNote(event.target.value)} maxLength={500} className="min-h-20 rounded-lg border border-sage px-3 py-2 text-sm" />
                <button type="button" disabled={busy} onClick={() => void collectCODPayment()} className="h-10 rounded-lg bg-forest text-sm font-bold text-white disabled:opacity-50">Confirm Cash Received</button>
              </div>
            ) : null}
          </section>

          {options.length > 0 ? <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Update Status</h2><label className="mt-3 block text-xs font-semibold text-muted" htmlFor="tracking-description">Tracking Note</label><input id="tracking-description" value={trackingDescription} onChange={(event) => setTrackingDescription(event.target.value)} maxLength={500} className="mt-1 h-10 w-full rounded-lg border border-sage px-3 text-sm" /><div className="mt-3 grid gap-2">{options.map((status) => <button key={status} type="button" disabled={busy} onClick={() => void updateStatus(status)} className="h-10 rounded-lg border border-forest text-sm font-bold capitalize text-forest disabled:opacity-50">Mark {status.replace("-", " ")}</button>)}</div></section> : null}

          {pendingCancellation ? (
            <section className="rounded-xl border border-sage-light bg-white p-5">
              <h2 className="text-lg font-bold text-forest">Cancellation Request</h2>
              <p className="mt-2 text-sm">{pendingCancellation.reason || "No reason provided."}</p>
              {pendingCancellation.requestedAt ? <p className="mt-1 text-xs text-muted">Requested {new Date(pendingCancellation.requestedAt).toLocaleString("en-PK")}</p> : null}
              <Link
                href={`/admin/cancellations/${encodeURIComponent(pendingCancellation.id)}`}
                className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-forest px-4 text-sm font-bold text-white"
              >
                Review request
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
