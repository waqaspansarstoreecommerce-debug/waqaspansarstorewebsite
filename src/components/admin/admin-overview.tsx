"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/auth-context";
import type { AdminDashboardData } from "@/types/admin-dashboard";

interface DashboardResponse {
  success?: boolean;
  dashboard?: AdminDashboardData;
  error?: string;
}

function formatDate(value: string | null): string {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString("en-PK");
}

function formatLabel(value: string): string {
  return value.replace(/[-_]/g, " ");
}

export function AdminOverview() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        if (!user) throw new Error("Administrator authentication is required.");
        const token = await user.getIdToken();
        const response = await fetch("/api/admin/dashboard", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as DashboardResponse;

        if (!response.ok || !result.success || !result.dashboard) {
          throw new Error(result.error || "Unable to load dashboard data.");
        }

        if (active) setDashboard(result.dashboard);
      } catch (caught) {
        if (active) {
          setDashboard(null);
          setError(caught instanceof Error ? caught.message : "Unable to load dashboard data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();
    return () => {
      active = false;
    };
  }, [retryCount, user]);

  return (
    <div>
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Overview</p>
        <h1 className="mt-2 text-3xl font-bold text-forest">Admin Dashboard</h1>
      </header>

      {loading ? (
        <p className="mt-7 rounded-xl border border-sage-light bg-white p-6 text-sm text-muted" role="status">
          Loading dashboard data...
        </p>
      ) : null}

      {!loading && error ? (
        <section className="mt-7 rounded-xl border border-sage-light bg-white p-6" role="alert">
          <h2 className="text-xl font-bold text-forest">Dashboard data unavailable</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-5 h-10 rounded-lg bg-forest px-4 text-sm font-bold text-white"
          >
            Retry
          </button>
        </section>
      ) : null}

      {!loading && dashboard ? (
        <>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[
              { label: "Total Products", value: dashboard.totalProducts },
              { label: "Total Orders", value: dashboard.totalOrders },
              { label: "Total Customers", value: dashboard.totalCustomers },
              { label: "Pending Orders", value: dashboard.pendingOrders },
              { label: "Low-stock Products", value: dashboard.lowStockProductCount },
            ].map((card) => (
              <article key={card.label} className="rounded-xl border border-sage-light bg-white p-5 shadow-[var(--shadow-sm)]">
                <p className="text-xs font-bold uppercase leading-5 text-muted">{card.label}</p>
                <p className="mt-4 text-2xl font-bold text-forest">{card.value.toLocaleString("en-PK")}</p>
              </article>
            ))}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <section className="rounded-xl border border-sage-light bg-white p-6">
              <h2 className="text-xl font-bold text-forest">Low-stock Products</h2>
              {dashboard.lowStockProducts.length === 0 ? (
                <p className="mt-4 text-sm text-muted">No products are currently low on stock.</p>
              ) : (
                <ul className="mt-4 divide-y divide-sage-light">
                  {dashboard.lowStockProducts.map((product) => (
                    <li key={product.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                      <div>
                        <p className="font-semibold text-forest">{product.name}</p>
                        {product.sku ? <p className="text-xs text-muted">SKU: {product.sku}</p> : null}
                      </div>
                      <p className="text-sm font-semibold text-charcoal">
                        {product.stockQuantity} left (threshold {product.lowStockThreshold})
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-sage-light bg-white p-6">
              <h2 className="text-xl font-bold text-forest">Recent Orders</h2>
              {dashboard.recentOrders.length === 0 ? (
                <p className="mt-4 text-sm text-muted">No actual orders have been recorded.</p>
              ) : (
                <ul className="mt-4 divide-y divide-sage-light">
                  {dashboard.recentOrders.map((order) => (
                    <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                      <div>
                        <Link href={`/admin/orders/${encodeURIComponent(order.id)}`} className="font-semibold text-forest underline">
                          #{order.orderNumber}
                        </Link>
                        <p className="mt-1 text-xs capitalize text-muted">
                          {formatLabel(order.status)} · Payment {formatLabel(order.paymentStatus)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-charcoal">
                          {order.total === null ? "Total unavailable" : `PKR ${order.total.toLocaleString("en-PK")}`}
                        </p>
                        <p className="text-xs text-muted">{formatDate(order.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-sage-light bg-white p-6 xl:col-span-2">
              <h2 className="text-xl font-bold text-forest">Recent Activity</h2>
              {dashboard.recentActivity.length === 0 ? (
                <p className="mt-4 text-sm text-muted">No inventory activity has been recorded.</p>
              ) : (
                <ul className="mt-4 divide-y divide-sage-light">
                  {dashboard.recentActivity.map((activity) => (
                    <li key={activity.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                      <div>
                        <p className="font-semibold capitalize text-forest">{formatLabel(activity.type)}</p>
                        <p className="mt-1 text-sm text-muted">
                          {activity.reason || activity.productName || "Inventory activity"}
                        </p>
                      </div>
                      <div className="text-right text-xs text-muted">
                        {activity.quantityDifference !== null ? <p>Quantity change: {activity.quantityDifference}</p> : null}
                        <p>{formatDate(activity.timestamp)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
