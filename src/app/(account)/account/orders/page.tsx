"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import type { Order } from "@/types/order";

export default function OrdersPage() {
  const { user, loading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      queueMicrotask(() => setStatus("ready"));
      return;
    }
    let active = true;
    void (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/orders?limit=25", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { orders?: Order[] };
        if (active) {
          setOrders(response.ok && Array.isArray(result.orders) ? result.orders : []);
          setStatus(response.ok ? "ready" : "error");
        }
      } catch {
        if (active) setStatus("error");
      }
    })();
    return () => { active = false; };
  }, [loading, user]);

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
        Customer Account
      </p>
      <h1 className="mt-2 text-3xl font-bold text-forest">My Orders</h1>
      {status === "loading" ? <p className="mt-7 text-sm text-muted" role="status">Loading your orders...</p> : null}
      {status === "error" ? <p className="mt-7 rounded-xl border border-sage-light bg-cream px-6 py-10 text-sm text-[var(--brand-danger)]" role="alert">Unable to load your orders.</p> : null}
      {status === "ready" && orders.length === 0 ? <div className="mt-7 rounded-xl border border-sage-light bg-cream px-6 py-10 text-center">
        <p className="text-sm leading-7 text-muted">
          You have no orders yet.
          <br />
          Once you place an order, it will appear here.
        </p>
        <div className="mt-4 flex justify-center gap-4">
          <Link
            href="/shop"
            className="inline-block rounded-full bg-gold px-4 py-2 text-center text-sm font-semibold text-black transition-all hover:bg-gold/90"
          >
            Shop Now
          </Link>
          <Link
            href="/account"
            className="inline-block rounded-full border border-gold px-4 py-2 text-center text-sm font-semibold text-gold transition-all hover:bg-gold/10"
          >
            View Account
          </Link>
        </div>
      </div> : null}
        {status === "ready" && orders.length > 0 ? <div className="mt-7 grid gap-3">
          {orders.map((order) => <article key={order.id} className="rounded-xl border border-sage-light bg-white p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-bold text-forest">#{order.orderNumber}</p><p className="mt-1 text-xs text-muted">{order.createdAt ? new Date(order.createdAt).toLocaleString("en-PK") : ""}</p></div>
              <div className="grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-muted">Status</p><p className="font-semibold capitalize">{order.status}</p></div><div><p className="text-xs text-muted">Total</p><p className="font-bold text-forest">PKR {order.total.toLocaleString("en-PK")}</p></div></div>
              <Link href={`/account/orders/${order.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">View Order</Link>
            </div>
          </article>)}
        </div> : null}
    </div>
  );
}
