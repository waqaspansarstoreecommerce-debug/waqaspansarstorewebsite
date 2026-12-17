"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface ContactMessage { id: string; fullName: string | null; email: string | null; phone: string | null; subject: string | null; message: string; submittedAt: string; status: "new" | "read" | "replied" | "archived" }

export function AdminMessageList() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError("");
      try {
        const token = await getToken(); const params = new URLSearchParams({ search, status, limit: "25" });
        const response = await fetch(`/api/admin/messages?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const result = await response.json() as { messages?: ContactMessage[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load contact messages.");
        if (active) { setMessages(result.messages || []); setCursor(result.nextCursor || null); }
      } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Unable to load contact messages."); } finally { if (active) setLoading(false); }
    }
    void load(); return () => { active = false; };
  }, [search, status]);

  async function loadMore() {
    if (!cursor || loadingMore) return; setLoadingMore(true); setError("");
    try {
      const token = await getToken(); const params = new URLSearchParams({ search, status, limit: "25", cursor });
      const response = await fetch(`/api/admin/messages?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json() as { messages?: ContactMessage[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more messages.");
      setMessages((current) => [...current, ...(result.messages || [])]); setCursor(result.nextCursor || null);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load more messages."); } finally { setLoadingMore(false); }
  }

  return <div>
    <header><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Operations</p><h1 className="mt-2 text-3xl font-bold text-forest">Contact Messages</h1></header>
    <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-[minmax(0,1fr)_180px]"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, subject or message" className="h-11 rounded-lg border border-sage px-3 text-sm" /><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="all">All Message States</option><option value="new">New</option><option value="read">Read</option><option value="replied">Replied</option><option value="archived">Archived</option></select></div>
    {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading messages...</p> : null}
    {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    {!loading && !error && messages.length === 0 ? <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No messages found</h2><p className="mt-2 text-sm text-muted">No actual contact submissions match the current search and filters.</p></section> : null}
    {!loading && messages.length > 0 ? <div className="mt-6 grid gap-3">{messages.map((message) => <article key={message.id} className="rounded-xl border border-sage-light bg-white p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="text-xs text-muted">Message #{message.id}</p><p className="mt-1 font-bold text-forest">{message.subject || "Subject unavailable"}</p><p className="mt-1 text-sm text-muted">{message.fullName || "Sender unavailable"} - {message.email || "Email unavailable"}</p><p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{message.message || "Message text unavailable"}</p></div><div className="grid min-w-40 grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-muted">Submitted</p><p className="font-semibold">{message.submittedAt ? new Date(message.submittedAt).toLocaleString("en-PK") : "Unavailable"}</p></div><div><p className="text-xs text-muted">Status</p><p className="font-semibold capitalize">{message.status}</p></div></div><Link href={`/admin/messages/${message.id}`} className="inline-flex h-10 items-center justify-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">View Message</Link></div></article>)}</div> : null}
    {!loading && cursor ? <div className="mt-5 flex justify-center"><button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingMore ? "Loading..." : "Load More"}</button></div> : null}
  </div>;
}
