"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface AdminOrderListItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  createdAt: string;
  total: number | null;
  currency: "PKR";
  status: string;
  paymentStatus: string;
  itemCount: number | null;
}

export function AdminOrderList() {
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const user = firebaseAuth.currentUser;
        if (!user) throw new Error("Administrator authentication is required.");
        const token = await user.getIdToken();

        const params = new URLSearchParams({
          search,
          status: statusFilter,
          paymentStatus: paymentFilter,
          limit: "25",
        });

        const response = await fetch(`/api/admin/orders?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { orders?: AdminOrderListItem[]; nextCursor?: string | null; error?: string };

        if (!response.ok) throw new Error(result.error || "Unable to load orders.");
        if (active) {
          setOrders(result.orders || []);
          setNextCursor(result.nextCursor || null);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load orders.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [search, statusFilter, paymentFilter]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;

    setLoadingMore(true);
    setError("");

    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");
      const token = await user.getIdToken();
      const params = new URLSearchParams({
        search,
        status: statusFilter,
        paymentStatus: paymentFilter,
        limit: "25",
        cursor: nextCursor,
      });

      const response = await fetch(`/api/admin/orders?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { orders?: AdminOrderListItem[]; nextCursor?: string | null; error?: string };

      if (!response.ok) throw new Error(result.error || "Unable to load more orders.");
      setOrders((current) => [...current, ...(result.orders || [])]);
      setNextCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more orders.");
    } finally {
      setLoadingMore(false);
    }
  }

  const rows = useMemo(() => orders, [orders]);

  return (
    <div>
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Operations</p>
        <h1 className="mt-2 text-3xl font-bold text-forest">Orders</h1>
      </header>

      <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-3">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order or customer" className="h-11 rounded-lg border border-sage px-3 text-sm" />
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Order Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="out-for-delivery">Out for Delivery</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Payment Statuses</option>
          <option value="not-configured">Not Configured</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading orders...</p> : null}
      {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      {!loading && !error && rows.length === 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
          <h2 className="text-xl font-bold text-forest">No orders found</h2>
          <p className="mt-2 text-sm text-muted">No actual order records match the current filters.</p>
        </section>
      ) : null}

      {!loading && rows.length > 0 ? (
        <div className="mt-6 grid gap-3">
          {rows.map((order) => (
            <article key={order.id} className="rounded-xl border border-sage-light bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold text-forest">#{order.orderNumber}</p>
                  <p className="mt-1 text-sm text-muted">{order.customerName || "Customer name unavailable"}</p>
                  {order.customerEmail ? <p className="text-xs text-muted">{order.customerEmail}</p> : null}
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <div><p className="text-xs text-muted">Date</p><p className="font-semibold">{order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-PK") : "Unavailable"}</p></div>
                  <div><p className="text-xs text-muted">Status</p><p className="font-semibold capitalize">{order.status}</p></div>
                  <div><p className="text-xs text-muted">Payment</p><p className="font-semibold capitalize">{order.paymentStatus.replace("-", " ")}</p></div>
                  <div><p className="text-xs text-muted">Total</p><p className="font-bold text-forest">{order.total !== null ? `PKR ${order.total.toLocaleString("en-PK")}` : "Unavailable"}</p></div>
                </div>
                <Link href={`/admin/orders/${order.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">View Details</Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {!loading && nextCursor ? (
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">
            {loadingMore ? "Loading..." : "Load More"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
