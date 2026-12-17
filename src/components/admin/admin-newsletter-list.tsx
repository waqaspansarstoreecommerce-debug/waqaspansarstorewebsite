"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface Subscriber {
  id: string;
  email: string;
  subscribedAt: string;
  status: "subscribed" | "unsubscribed";
}

export function AdminNewsletterList() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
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
        const response = await fetch(`/api/admin/newsletter?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const result = await response.json() as { subscribers?: Subscriber[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load subscribers.");
        if (active) {
          setSubscribers(result.subscribers || []);
          setCursor(result.nextCursor || null);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load subscribers.");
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
      const response = await fetch(`/api/admin/newsletter?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json() as { subscribers?: Subscriber[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more subscribers.");
      setSubscribers((current) => [...current, ...(result.subscribers || [])]);
      setCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more subscribers.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <header><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Operations</p><h1 className="mt-2 text-3xl font-bold text-forest">Newsletter Subscribers</h1></header>
      <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-[minmax(0,1fr)_220px]">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search email address" className="h-11 rounded-lg border border-sage px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Subscription States</option><option value="subscribed">Subscribed</option><option value="unsubscribed">Unsubscribed</option>
        </select>
      </div>
      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading subscribers...</p> : null}
      {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {!loading && !error && subscribers.length === 0 ? <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No subscribers found</h2><p className="mt-2 text-sm text-muted">No actual subscriber records match the current search and filters.</p></section> : null}
      {!loading && subscribers.length > 0 ? (
        <div className="mt-6 grid gap-3">{subscribers.map((subscriber) => (
          <article key={subscriber.id} className="rounded-xl border border-sage-light bg-white p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-bold text-forest">{subscriber.email || "Email unavailable"}</p><p className="mt-1 text-xs text-muted">Subscriber #{subscriber.id}</p></div>
              <div className="grid grid-cols-2 gap-6 text-sm"><div><p className="text-xs text-muted">Subscription Date</p><p className="font-semibold">{subscriber.subscribedAt ? new Date(subscriber.subscribedAt).toLocaleString("en-PK") : "Unavailable"}</p></div><div><p className="text-xs text-muted">Status</p><p className="font-semibold capitalize">{subscriber.status}</p></div></div>
              <Link href={`/admin/newsletter/${subscriber.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">View Subscriber</Link>
            </div>
          </article>
        ))}</div>
      ) : null}
      {!loading && cursor ? <div className="mt-5 flex justify-center"><button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingMore ? "Loading..." : "Load More"}</button></div> : null}
    </div>
  );
}
