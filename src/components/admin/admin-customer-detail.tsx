"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  whatsapp: string | null;
  createdAt: string;
  role: string | null;
  accountStatus: "active" | "disabled" | "missing-auth-record";
  accountStatusUpdatedAt: string;
  accountStatusUpdatedBy: string | null;
}

interface Address {
  province?: unknown;
  city?: unknown;
  area?: unknown;
  streetAddress?: unknown;
  buildingNumber?: unknown;
  deliveryInstructions?: unknown;
}

interface OrderSummary {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  total: number | null;
  currency: "PKR";
}

export function AdminCustomerDetail({ customerId }: { customerId: string }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orderSummary, setOrderSummary] = useState<{ orderCount: number; orderTotal: number | null } | null>(null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);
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
      const [detailResponse, ordersResponse] = await Promise.all([
        fetch(`/api/admin/customers/${customerId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
        fetch(`/api/admin/customers/${customerId}/orders?limit=25`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
      ]);
      const detail = await detailResponse.json() as { customer?: Customer; addresses?: Address[]; orderSummary?: { orderCount: number; orderTotal: number | null }; error?: string };
      const orderResult = await ordersResponse.json() as { orders?: OrderSummary[]; nextCursor?: string | null; error?: string };

      if (!detailResponse.ok) throw new Error(detail.error || "Unable to load customer.");
      if (!ordersResponse.ok) throw new Error(orderResult.error || "Unable to load customer orders.");

      setCustomer(detail.customer || null);
      setAddresses(detail.addresses || []);
      setOrderSummary(detail.orderSummary || null);
      setOrders(orderResult.orders || []);
      setCursor(orderResult.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load customer.");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function loadMoreOrders() {
    if (!cursor || loadingOrders) return;
    setLoadingOrders(true);
    setError("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/customers/${customerId}/orders?limit=25&cursor=${encodeURIComponent(cursor)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { orders?: OrderSummary[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more orders.");
      setOrders((current) => [...current, ...(result.orders || [])]);
      setCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more orders.");
    } finally {
      setLoadingOrders(false);
    }
  }

  async function updateStatus(status: "active" | "disabled") {
    if (!customer || busy) return;
    if (!window.confirm(`Change this customer account to ${status}?`)) return;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/customers/${customerId}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Unable to update customer account.");
      setMessage(result.message || "Customer account updated.");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update customer account.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-sm text-muted" role="status">Loading customer...</p>;
  if (error && !customer) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!customer) return <p className="text-sm text-muted">Customer unavailable.</p>;

  return (
    <div>
      <Link href="/admin/customers" className="text-sm font-bold text-forest">&larr; Back to Customers</Link>
      <header className="mt-4">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Customer #{customer.id}</p>
        <h1 className="mt-2 text-3xl font-bold text-forest">{customer.fullName || "Customer"}</h1>
      </header>

      {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}
      {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="grid content-start gap-5">
          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Customer Information</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div><dt className="text-xs text-muted">Name</dt><dd className="font-semibold">{customer.fullName || "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">Email</dt><dd>{customer.email || "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">Phone</dt><dd>{customer.phone || "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">WhatsApp</dt><dd>{customer.whatsapp || "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">Registered</dt><dd>{customer.createdAt ? new Date(customer.createdAt).toLocaleString("en-PK") : "Unavailable"}</dd></div>
              <div><dt className="text-xs text-muted">Account State</dt><dd className="font-semibold capitalize">{customer.accountStatus.replace("-", " ")}</dd></div>
            </dl>
          </section>

          {customer.accountStatus !== "missing-auth-record" ? (
            <section className="rounded-xl border border-sage-light bg-white p-5">
              <h2 className="text-lg font-bold text-forest">Account Status</h2>
              {customer.accountStatus === "active" ? (
                <button type="button" disabled={busy} onClick={() => void updateStatus("disabled")} className="mt-3 h-10 w-full rounded-lg border border-[var(--brand-danger)] text-sm font-bold text-[var(--brand-danger)] disabled:opacity-50">Disable Account</button>
              ) : (
                <button type="button" disabled={busy} onClick={() => void updateStatus("active")} className="mt-3 h-10 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:opacity-50">Enable Account</button>
              )}
            </section>
          ) : null}

          <section className="rounded-xl border border-sage-light bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Saved Addresses</h2>
            {addresses.length === 0 ? <p className="mt-3 text-sm text-muted">No saved delivery addresses were found.</p> : (
              <div className="mt-3 space-y-3">
                {addresses.map((address, index) => (
                  <address key={index} className="block border-b border-sage-light pb-3 text-sm not-italic">
                    {[address.buildingNumber, address.streetAddress, address.area, address.city, address.province].filter((value) => typeof value === "string").join(", ")}
                    {typeof address.deliveryInstructions === "string" ? <span className="mt-1 block text-xs text-muted">Instructions: {address.deliveryInstructions}</span> : null}
                  </address>
                ))}
              </div>
            )}
          </section>
        </aside>

        <section className="rounded-xl border border-sage-light bg-white p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-lg font-bold text-forest">Order History</h2>
            {orderSummary ? (
              <div className="text-right text-sm"><p className="font-bold">{orderSummary.orderCount} real orders</p><p className="text-muted">{orderSummary.orderTotal !== null ? `PKR ${orderSummary.orderTotal.toLocaleString("en-PK")} total` : "Total unavailable"}</p></div>
            ) : null}
          </div>

          {orders.length === 0 ? <p className="mt-5 text-sm text-muted">No real orders are saved for this customer.</p> : (
            <div className="mt-4 divide-y divide-sage-light">
              {orders.map((order) => (
                <article key={order.id} className="grid gap-3 py-4 sm:grid-cols-[1fr_120px_100px_auto] sm:items-center">
                  <div><p className="font-bold text-forest">#{order.orderNumber}</p><p className="text-xs text-muted">{order.createdAt ? new Date(order.createdAt).toLocaleString("en-PK") : "Date unavailable"}</p></div>
                  <p className="font-bold">{order.total !== null ? `PKR ${order.total.toLocaleString("en-PK")}` : "Unavailable"}</p>
                  <p className="text-sm capitalize">{order.status}</p>
                  <Link href={`/admin/orders/${order.id}`} className="text-sm font-bold text-forest">View Order</Link>
                </article>
              ))}
            </div>
          )}

          {cursor ? <div className="mt-5 flex justify-center"><button type="button" disabled={loadingOrders} onClick={() => void loadMoreOrders()} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingOrders ? "Loading..." : "Load More"}</button></div> : null}
        </section>
      </div>
    </div>
  );
}
