"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface Subscriber { id: string; email: string; subscribedAt: string; status: "subscribed" | "unsubscribed"; consent: { accepted: boolean | null; text: string | null; acceptedAt: string } | null }
interface HistoryEntry { status: string | null; timestamp: string; updatedBy: string | null }

export function AdminNewsletterDetail({ subscriberId }: { subscriberId: string }) {
  const [subscriber, setSubscriber] = useState<Subscriber | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/newsletter/${subscriberId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json() as { subscriber?: Subscriber; statusHistory?: HistoryEntry[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load subscriber.");
      setSubscriber(result.subscriber || null); setHistory(result.statusHistory || []);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load subscriber."); } finally { setLoading(false); }
  }, [subscriberId]);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function updateStatus(nextStatus: "subscribed" | "unsubscribed") {
    if (!subscriber || busy) return;
    if (!window.confirm(`Change this subscriber to ${nextStatus}?`)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/newsletter/${subscriberId}`, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }) });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Unable to update subscriber.");
      setMessage(result.message || "Subscriber updated."); await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update subscriber."); } finally { setBusy(false); }
  }

  if (loading) return <p className="text-sm text-muted" role="status">Loading subscriber...</p>;
  if (error && !subscriber) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!subscriber) return <p className="text-sm text-muted">Subscriber unavailable.</p>;

  return <div>
    <Link href="/admin/newsletter" className="text-sm font-bold text-forest">&larr; Back to Newsletter</Link>
    <header className="mt-4"><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Subscriber #{subscriber.id}</p><h1 className="mt-2 break-all text-3xl font-bold text-forest">{subscriber.email || "Subscriber"}</h1></header>
    {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}
    {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    <div className="mt-6 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="grid content-start gap-5">
        <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Subscription</h2><dl className="mt-3 space-y-3 text-sm"><div><dt className="text-xs text-muted">Email</dt><dd className="break-all font-semibold">{subscriber.email || "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Subscribed</dt><dd>{subscriber.subscribedAt ? new Date(subscriber.subscribedAt).toLocaleString("en-PK") : "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Status</dt><dd className="font-semibold capitalize">{subscriber.status}</dd></div></dl></section>
        <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Consent</h2>{subscriber.consent ? <dl className="mt-3 space-y-3 text-sm"><div><dt className="text-xs text-muted">Accepted</dt><dd>{subscriber.consent.accepted === null ? "Unavailable" : subscriber.consent.accepted ? "Yes" : "No"}</dd></div><div><dt className="text-xs text-muted">Accepted At</dt><dd>{subscriber.consent.acceptedAt ? new Date(subscriber.consent.acceptedAt).toLocaleString("en-PK") : "Unavailable"}</dd></div>{subscriber.consent.text ? <div><dt className="text-xs text-muted">Consent Text</dt><dd className="mt-1 leading-6">{subscriber.consent.text}</dd></div> : null}</dl> : <p className="mt-3 text-sm text-muted">No consent information was saved.</p>}</section>
        {subscriber.status === "subscribed" ? <button type="button" disabled={busy} onClick={() => void updateStatus("unsubscribed")} className="h-10 rounded-lg border border-[var(--brand-danger)] text-sm font-bold text-[var(--brand-danger)] disabled:opacity-50">Unsubscribe</button> : <button type="button" disabled={busy} onClick={() => void updateStatus("subscribed")} className="h-10 rounded-lg bg-forest text-sm font-bold text-white disabled:opacity-50">Restore Subscription</button>}
      </aside>
      <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Subscription History</h2>{history.length === 0 ? <p className="mt-3 text-sm text-muted">No administrative status history is available.</p> : <ol className="mt-4 space-y-3">{[...history].reverse().map((entry, index) => <li key={`${entry.timestamp}-${index}`} className="border-l-2 border-gold pl-3 text-sm"><p className="font-bold capitalize">{entry.status || "Status unavailable"}</p>{entry.timestamp ? <p className="text-xs text-muted">{new Date(entry.timestamp).toLocaleString("en-PK")}</p> : null}{entry.updatedBy ? <p className="mt-1 break-all text-xs text-muted">Admin: {entry.updatedBy}</p> : null}</li>)}</ol>}</section>
    </div>
  </div>;
}
