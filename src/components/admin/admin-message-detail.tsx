"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface ContactMessage { id: string; fullName: string | null; email: string | null; phone: string | null; subject: string | null; message: string; submittedAt: string; status: "new" | "read" | "replied" | "archived" }
interface HistoryEntry { status: string | null; timestamp: string; updatedBy: string | null }

export function AdminMessageDetail({ messageId }: { messageId: string }) {
  const [message, setMessage] = useState<ContactMessage | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/messages/${messageId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json() as { message?: ContactMessage; statusHistory?: HistoryEntry[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load contact message.");
      setMessage(result.message || null); setHistory(result.statusHistory || []);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load contact message."); } finally { setLoading(false); }
  }, [messageId]);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function updateStatus(status: "new" | "read" | "replied" | "archived") {
    if (!message || busy) return;
    if (!window.confirm(`Change this message status to ${status}?`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/messages/${messageId}`, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Unable to update message status.");
      setNotice(result.message || "Message status updated."); await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update message status."); } finally { setBusy(false); }
  }

  if (loading) return <p className="text-sm text-muted" role="status">Loading message...</p>;
  if (error && !message) return <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p>;
  if (!message) return <p className="text-sm text-muted">Message unavailable.</p>;

  const options: Record<string, Array<"new" | "read" | "replied" | "archived">> = {
    new: ["read", "archived"],
    read: ["replied", "archived"],
    replied: ["archived"],
    archived: [],
  };

  return <div>
    <Link href="/admin/messages" className="text-sm font-bold text-forest">&larr; Back to Messages</Link>
    <header className="mt-4"><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Message #{message.id}</p><h1 className="mt-2 text-3xl font-bold text-forest">{message.subject || "Contact Message"}</h1></header>
    {notice ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{notice}</p> : null}
    {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="rounded-xl border border-sage-light bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><p className="text-sm text-muted">Submitted {message.submittedAt ? new Date(message.submittedAt).toLocaleString("en-PK") : "date unavailable"}</p><p className="rounded-lg border border-sage-light px-3 py-2 text-sm font-bold capitalize">{message.status}</p></div>
        <h2 className="mt-6 text-lg font-bold text-forest">Original Message</h2><p className="mt-3 whitespace-pre-wrap text-base leading-7 text-muted">{message.message || "Message text unavailable"}</p>
      </section>
      <aside className="grid content-start gap-5">
        <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Sender</h2><dl className="mt-3 space-y-3 text-sm"><div><dt className="text-xs text-muted">Name</dt><dd className="font-semibold">{message.fullName || "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Email</dt><dd>{message.email || "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Phone</dt><dd>{message.phone || "Unavailable"}</dd></div></dl></section>
        {options[message.status].length > 0 ? <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Update Status</h2><div className="mt-3 grid gap-2">{options[message.status].map((status) => <button key={status} type="button" disabled={busy} onClick={() => void updateStatus(status)} className="h-10 rounded-lg border border-forest text-sm font-bold capitalize text-forest disabled:opacity-50">Mark {status}</button>)}</div></section> : null}
        <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Status History</h2>{history.length === 0 ? <p className="mt-3 text-sm text-muted">No status history is available.</p> : <ol className="mt-3 space-y-3">{[...history].reverse().map((entry, index) => <li key={`${entry.timestamp}-${index}`} className="border-l-2 border-gold pl-3 text-sm"><p className="font-bold capitalize">{entry.status || "Status unavailable"}</p>{entry.timestamp ? <p className="text-xs text-muted">{new Date(entry.timestamp).toLocaleString("en-PK")}</p> : null}{entry.updatedBy ? <p className="mt-1 break-all text-xs text-muted">Admin: {entry.updatedBy}</p> : null}</li>)}</ol>}</section>
      </aside>
    </div>
  </div>;
}
