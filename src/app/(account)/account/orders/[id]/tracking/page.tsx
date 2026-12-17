"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { OrderTrackingTimeline } from "@/components/account/order-tracking-timeline";
import type { OrderStatus, OrderTrackingEvent } from "@/types/order";

interface TrackingPageProps {
  params: Promise<{ id: string }>;
}

export default function OrderTrackingPage({ params }: TrackingPageProps) {
  const { id } = use(params);
  const { user, loading } = useAuth();
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [events, setEvents] = useState<OrderTrackingEvent[]>([]);
  const [error, setError] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      queueMicrotask(() => {
        setError("Please sign in to track this order.");
        setChecked(true);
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
        const result = await response.json() as { order?: { status: OrderStatus }; tracking?: OrderTrackingEvent[]; error?: string };
        if (!active) return;
        if (!response.ok) {
          setError(result.error || "Unable to load tracking.");
          setChecked(true);
          return;
        }
        setStatus(result.order?.status || null);
        setEvents(result.tracking || []);
        setChecked(true);
      } catch {
        if (active) {
          setError("Unable to load tracking.");
          setChecked(true);
        }
      }
    })();
    return () => { active = false; };
  }, [loading, user, id]);

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Customer Account</p>
      <h1 className="mt-2 text-3xl font-bold text-forest">Track Order</h1>
      <p className="mt-3 text-sm text-muted">Order reference: {id}</p>

      {!checked ? <p className="mt-7 text-sm text-muted" role="status">Loading tracking...</p> : null}
      {error ? <p className="mt-7 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      <div className="mt-7">
        {checked && !error ? <OrderTrackingTimeline currentStatus={status} events={events} /> : null}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href={`/account/orders/${id}`} className="inline-flex h-11 items-center justify-center rounded-lg border border-forest px-5 text-sm font-bold text-forest">View Order Details</Link>
        <Link href="/account/orders" className="inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Back to Orders</Link>
      </div>
    </div>
  );
}
