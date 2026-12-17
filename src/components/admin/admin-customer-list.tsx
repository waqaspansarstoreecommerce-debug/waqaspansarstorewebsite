"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  createdAt: string;
  accountStatus: "active" | "disabled" | "missing-auth-record";
}

export function AdminCustomerList() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  async function getToken() {
    const user = firebaseAuth.currentUser;
    if (!user) throw new Error("Administrator authentication is required.");
    return user.getIdToken();
  }

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = await getToken();
        const params = new URLSearchParams({ search, status, limit: "25" });
        const response = await fetch(`/api/admin/customers?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { customers?: Customer[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load customers.");
        if (active) {
          setCustomers(result.customers || []);
          setCursor(result.nextCursor || null);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load customers.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [search, status]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const token = await getToken();
      const params = new URLSearchParams({ search, status, limit: "25", cursor });
      const response = await fetch(`/api/admin/customers?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = await response.json() as { customers?: Customer[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more customers.");
      setCustomers((current) => [...current, ...(result.customers || [])]);
      setCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more customers.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <header>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Operations</p>
        <h1 className="mt-2 text-3xl font-bold text-forest">Customers</h1>
      </header>

      <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-[minmax(0,1fr)_220px]">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or phone" className="h-11 rounded-lg border border-sage px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Account States</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
          <option value="missing-auth-record">Missing Auth Record</option>
        </select>
      </div>

      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading customers...</p> : null}
      {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      {!loading && !error && customers.length === 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
          <h2 className="text-xl font-bold text-forest">No customers found</h2>
          <p className="mt-2 text-sm text-muted">No registered customer records match the current search and filters.</p>
        </section>
      ) : null}

      {!loading && customers.length > 0 ? (
        <div className="mt-6 grid gap-3">
          {customers.map((customer) => (
            <article key={customer.id} className="rounded-xl border border-sage-light bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold text-forest">{customer.fullName || "Name unavailable"}</p>
                  <p className="mt-1 text-sm text-muted">{customer.email || "Email unavailable"}</p>
                  {customer.phone ? <p className="text-xs text-muted">{customer.phone}</p> : null}
                </div>
                <div className="grid grid-cols-2 gap-6 text-sm">
                  <div><p className="text-xs text-muted">Registered</p><p className="font-semibold">{customer.createdAt ? new Date(customer.createdAt).toLocaleDateString("en-PK") : "Unavailable"}</p></div>
                  <div><p className="text-xs text-muted">Account</p><p className="font-semibold capitalize">{customer.accountStatus.replace("-", " ")}</p></div>
                </div>
                <Link href={`/admin/customers/${customer.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">View Customer</Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {!loading && cursor ? (
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">
            {loadingMore ? "Loading..." : "Load More"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
