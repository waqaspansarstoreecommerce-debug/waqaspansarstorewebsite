"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import type { Order } from "@/types/order";
import type { CustomerCancellationRequest } from "@/types/cancellation";
import { OrderActions } from "@/components/account/order-actions";
export default function OrderDetailPage({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = use(params);
  const { user, loading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [cancellations, setCancellations] = useState<CustomerCancellationRequest[]>([]);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      queueMicrotask(() => {
        setChecked(true);
        setError("Please sign in to view this order.");
      });
      return;
    }
    let active = true;
    void (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { order?: Order; cancellations?: CustomerCancellationRequest[]; error?: string };
        if (!active) return;
        if (!response.ok || !result.order) {
          setError(result.error || "Order unavailable.");
          setChecked(true);
          return;
        }
        setOrder(result.order);
        setCancellations(Array.isArray(result.cancellations) ? result.cancellations : []);
        setChecked(true);
      } catch {
        if (active) {
          setError("Unable to load this order.");
          setChecked(true);
        }
      }
    })();
    return () => { active = false; };
  }, [loading, user, id]);

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
        Customer Account
      </p>
      <h1 className="mt-2 text-3xl font-bold text-forest">Order Details</h1>
      {!checked ? <p className="mt-7 text-sm text-muted" role="status">Loading order...</p> : null}
      {checked && error ? <div className="mt-7 rounded-xl border border-sage-light bg-cream px-6 py-10 text-center"><p className="text-sm leading-7 text-[var(--brand-danger)]">{error}</p></div> : null}
      {order ? <div className="mt-7 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-sage-light bg-white p-5">
          <p className="text-xs text-muted">Order Number</p><p className="font-bold text-forest">#{order.orderNumber}</p>
          <p className="mt-4 text-xs text-muted">Status</p><p className="font-semibold capitalize">{order.status}</p>
          <p className="mt-4 text-xs text-muted">Payment</p><p className="font-semibold">Cash on Delivery — {order.paymentStatus}</p>
          <p className="mt-4 text-xs text-muted">Total</p><p className="text-xl font-bold text-forest">PKR {order.total.toLocaleString("en-PK")}</p>
        </section>
        <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="font-bold text-forest">Items</h2><div className="mt-3 divide-y divide-sage-light">{order.lines.map((line) => <div key={`${line.productId}-${line.productSlug}`} className="flex justify-between gap-3 py-3 text-sm"><span>{line.name} × {line.quantity}</span><strong>PKR {line.subtotal.toLocaleString("en-PK")}</strong></div>)}</div></section>
      </div> : null}
      {order ? (
        <Link
          href={`/account/orders/${id}/tracking`}
          className="mt-4 inline-block rounded-full bg-gold px-4 py-2 text-center text-sm font-semibold text-forest transition-all hover:bg-gold/90"
        >
          Track your order
        </Link>
      ) : null}
      {cancellations.length > 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white p-5">
          <h2 className="font-bold text-forest">Cancellation Request History</h2>
          <div className="mt-3 grid gap-3">
            {cancellations.map((cancellation) => (
              <article key={cancellation.requestId} className="rounded-lg border border-sage-light bg-cream p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-forest">Request {cancellation.status}</p>
                  <p className="text-xs text-muted">
                    {cancellation.requestedAt ? new Date(cancellation.requestedAt).toLocaleString("en-PK") : ""}
                  </p>
                </div>
                <p className="mt-2 text-sm text-charcoal">{cancellation.reason}</p>
                {cancellation.rejectionReason ? (
                  <p className="mt-2 text-sm text-[var(--brand-danger)]">Admin response: {cancellation.rejectionReason}</p>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}
      <div className="mt-8">
        <OrderActions
          orderId={id}
          cancellationAllowed={
            Boolean(order && ["pending", "confirmed", "processing"].includes(order.status)) &&
            !cancellations.some((cancellation) => cancellation.status === "pending")
          }
          onCancellationSubmitted={(cancellation) => setCancellations((current) => [cancellation, ...current])}
          reorderAvailable={false}
        />
      </div>
    </div>
  );
}
