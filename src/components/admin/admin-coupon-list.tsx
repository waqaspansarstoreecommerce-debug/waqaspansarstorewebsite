"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface Coupon { id: string; code: string; discountType: "percentage" | "fixed"; discountValue: number; status: string; expiryDate: string; redeemedCount: number }

export function AdminCouponList() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [discountType, setDiscountType] = useState("all");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  async function token() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try {
        const idToken = await token();
        const params = new URLSearchParams({ search, status, discountType, limit: "25" });
        const response = await fetch(`/api/admin/coupons?${params.toString()}`, { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" });
        const result = await response.json() as { coupons?: Coupon[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load coupons.");
        if (active) { setCoupons(result.coupons || []); setCursor(result.nextCursor || null); }
      } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Unable to load coupons."); } finally { if (active) setLoading(false); }
    }
    void load(); return () => { active = false; };
  }, [search, status, discountType]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true); setError("");
    try {
      const idToken = await token(); const params = new URLSearchParams({ search, status, discountType, limit: "25", cursor });
      const response = await fetch(`/api/admin/coupons?${params.toString()}`, { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" });
      const result = await response.json() as { coupons?: Coupon[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more coupons.");
      setCoupons((current) => [...current, ...(result.coupons || [])]); setCursor(result.nextCursor || null);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load more coupons."); } finally { setLoadingMore(false); }
  }

  return <div>
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Promotions</p><h1 className="mt-2 text-3xl font-bold text-forest">Coupons</h1></div><Link href="/admin/coupons/create" className="inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Create Coupon</Link></header>
    <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-3"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search coupon code" className="h-11 rounded-lg border border-sage px-3 text-sm" /><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="all">All Statuses</option><option value="draft">Draft</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select><select value={discountType} onChange={(event) => setDiscountType(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="all">All Discount Types</option><option value="percentage">Percentage</option><option value="fixed">Fixed Amount</option></select></div>
    {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading coupons...</p> : null}{error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    {!loading && !error && coupons.length === 0 ? <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No coupons found</h2><p className="mt-2 text-sm text-muted">No actual coupon records match the current filters.</p></section> : null}
    {!loading && coupons.length > 0 ? <div className="mt-6 grid gap-3">{coupons.map((coupon) => <article key={coupon.id} className="rounded-xl border border-sage-light bg-white p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-forest">{coupon.code}</p><p className="mt-1 text-sm text-muted">{coupon.discountType === "percentage" ? `${coupon.discountValue}%` : `PKR ${coupon.discountValue.toLocaleString("en-PK")}`}</p></div><div className="grid grid-cols-3 gap-5 text-sm"><div><p className="text-xs text-muted">Status</p><p className="font-semibold capitalize">{coupon.status}</p></div><div><p className="text-xs text-muted">Redemptions</p><p className="font-semibold">{coupon.redeemedCount}</p></div><div><p className="text-xs text-muted">Expiry</p><p className="font-semibold">{coupon.expiryDate ? new Date(coupon.expiryDate).toLocaleDateString("en-PK") : "Unavailable"}</p></div></div><Link href={`/admin/coupons/${coupon.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">View Coupon</Link></div></article>)}</div> : null}
    {!loading && cursor ? <div className="mt-5 flex justify-center"><button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingMore ? "Loading..." : "Load More"}</button></div> : null}
  </div>;
}
