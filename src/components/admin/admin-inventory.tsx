"use client";

import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

interface InventoryItem {
  id: string;
  name: string;
  sku: string | null;
  categoryId: string | null;
  stockQuantity: number | null;
  inventoryTracked: boolean;
  lowStockThreshold: number | null;
  allowBackorders: boolean;
  stockStatus: "in-stock" | "low-stock" | "out-of-stock" | "not-tracked";
  inventoryLastUpdatedAt: string;
}

export function AdminInventory() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("name");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<InventoryItem | null>(null);
  const [action, setAction] = useState<"increase" | "decrease" | "set">("increase");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }

  const load = useCallback(async (reset = true, cursorValue: string | null = null) => {
    const token = await getToken();
    const params = new URLSearchParams({ search, category, status, sort, limit: "25", ...(reset ? {} : cursorValue ? { cursor: cursorValue } : {}) });
    const response = await fetch(`/api/admin/inventory?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const result = await response.json() as { inventory?: InventoryItem[]; nextCursor?: string | null; error?: string };
    if (!response.ok) throw new Error(result.error || "Unable to load inventory.");
    if (reset) setItems(result.inventory || []); else setItems((current) => [...current, ...(result.inventory || [])]);
    setCursor(result.nextCursor || null);
  }, [search, category, status, sort]);

  useEffect(() => {
    let active = true;
    void (async () => { try { await load(true); } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Unable to load inventory."); } finally { if (active) setLoading(false); } })();
    return () => { active = false; };
  }, [load]);

  async function loadMore() { if (!cursor || loadingMore) return; setLoadingMore(true); setError(""); try { await load(false, cursor); } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load more inventory."); } finally { setLoadingMore(false); } }

  async function openAdjustment(item: InventoryItem) {
    setSelected(item); setQuantity(""); setReason(""); setError(""); setMessage("");
  }

  async function submitAdjustment() {
    if (!selected) return;
    const numeric = Number(quantity);
    if (!Number.isInteger(numeric) || numeric < 0) { setError("Quantity must be a non-negative whole number."); return; }
    if (!reason.trim() || reason.trim().length < 3) { setError("A reason of at least 3 characters is required."); return; }
    if (!window.confirm(`Confirm ${action} stock adjustment for ${selected.name}?`)) return;

    setBusy(true); setError(""); setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/inventory/${selected.id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action, quantity: numeric, reason: reason.trim() }),
      });
      const result = await response.json() as { success?: boolean; error?: string; message?: string };
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to update stock.");
      setMessage(result.message || "Stock updated."); setSelected(null); await load(true);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update stock."); } finally { setBusy(false); }
  }

  async function updateSettings(item: InventoryItem, changes: { lowStockThreshold?: number; inventoryTracked?: boolean; allowBackorders?: boolean }) {
    setBusy(true); setError(""); setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/admin/inventory/${item.id}`, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ ...changes, reason: "Inventory configuration update" }) });
      const result = await response.json() as { success?: boolean; error?: string; message?: string };
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to update inventory settings.");
      setMessage(result.message || "Inventory settings updated."); await load(true);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update inventory settings."); } finally { setBusy(false); }
  }

  return <div>
    <header><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Operations</p><h1 className="mt-2 text-3xl font-bold text-forest">Inventory</h1></header>
    <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-4"><input value={search} onChange={(event) => { setLoading(true); setError(""); setSearch(event.target.value); }} placeholder="Search name, SKU or product ID" className="h-11 rounded-lg border border-sage px-3 text-sm" /><select value={status} onChange={(event) => { setLoading(true); setError(""); setStatus(event.target.value); }} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="all">All Stock States</option><option value="in-stock">In Stock</option><option value="low-stock">Low Stock</option><option value="out-of-stock">Out of Stock</option><option value="not-tracked">Not Tracked</option></select><input value={category === "all" ? "" : category} onChange={(event) => { setLoading(true); setError(""); setCategory(event.target.value.trim() || "all"); }} placeholder="Category ID" className="h-11 rounded-lg border border-sage px-3 text-sm" /><select value={sort} onChange={(event) => { setLoading(true); setError(""); setSort(event.target.value); }} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="name">Product Name</option><option value="quantity">Stock Quantity</option><option value="updated">Last Updated</option></select></div>
    {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}{error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading inventory...</p> : items.length === 0 ? <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No inventory records found</h2><p className="mt-2 text-sm text-muted">No actual product inventory matches the current filters.</p></section> : <div className="mt-6 grid gap-3">{items.map((item) => <article key={item.id} className="rounded-xl border border-sage-light bg-white p-5"><div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_120px_130px_150px_auto] md:items-center"><div><p className="font-bold text-forest">{item.name || "Product name unavailable"}</p><p className="mt-1 text-xs text-muted">SKU: {item.sku || "Unavailable"}</p><p className="mt-1 text-xs text-muted">Product ID: {item.id}</p></div><div><p className="text-xs text-muted">Quantity</p><p className="font-bold">{item.inventoryTracked ? item.stockQuantity?.toString() ?? "Unavailable" : "Not tracked"}</p></div><div><p className="text-xs text-muted">Stock State</p><p className="font-semibold capitalize">{item.stockStatus.replace("-", " ")}</p></div><div><p className="text-xs text-muted">Low Threshold</p><p className="font-semibold">{item.lowStockThreshold !== null ? item.lowStockThreshold : "Unavailable"}</p></div><div className="grid gap-2"><button type="button" onClick={() => void openAdjustment(item)} className="h-9 rounded-lg border border-forest px-3 text-xs font-bold text-forest">Adjust Stock</button><button type="button" disabled={busy} onClick={() => void updateSettings(item, { inventoryTracked: !item.inventoryTracked })} className="h-9 rounded-lg border border-sage px-3 text-xs font-bold text-forest disabled:opacity-50">{item.inventoryTracked ? "Disable Tracking" : "Enable Tracking"}</button></div></div></article>)}</div>}
    {!loading && cursor ? <div className="mt-5 flex justify-center"><button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingMore ? "Loading..." : "Load More"}</button></div> : null}

    {selected ? <div className="fixed inset-0 z-[70] grid place-items-center bg-forest-dark/60 p-4" role="dialog" aria-modal="true"><section className="w-full max-w-md rounded-xl bg-white p-5"><h2 className="text-xl font-bold text-forest">Adjust Stock</h2><p className="mt-1 text-sm text-muted">{selected.name}</p><div className="mt-4 grid gap-3"><label className="text-sm font-semibold">Action<select value={action} onChange={(event) => setAction(event.target.value as typeof action)} className="mt-2 h-11 w-full rounded-lg border border-sage px-3 text-sm"><option value="increase">Increase</option><option value="decrease">Decrease</option><option value="set">Set Exact Quantity</option></select></label><label className="text-sm font-semibold">Quantity<input type="number" min="0" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-sage px-3 text-sm" /></label><label className="text-sm font-semibold">Adjustment Reason<textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} className="mt-2 min-h-20 w-full rounded-lg border border-sage px-3 py-2 text-sm" /></label></div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setSelected(null)} className="h-10 rounded-lg border border-sage px-4 text-sm font-bold text-forest">Cancel</button><button type="button" disabled={busy} onClick={() => void submitAdjustment()} className="h-10 rounded-lg bg-forest px-4 text-sm font-bold text-white disabled:opacity-50">Confirm Adjustment</button></div></section></div> : null}
  </div>;
}
