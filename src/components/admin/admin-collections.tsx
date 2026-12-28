"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { AdminMediaPicker, type MediaSelection } from "@/components/admin/admin-media-picker";
import type { Product } from "@/types/product";

interface CollectionRecord { id: string; name: string; slug: string; description?: string; image?: string; imageAssetId?: string | null; imageAltText?: string; productIds: string[]; displayOrder: number; status: "active" | "inactive"; seoTitle?: string; seoDescription?: string }

export function AdminCollections() {
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<CollectionRecord | null>(null);
  const [creating, setCreating] = useState(false);

  async function token() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }
  const load = useCallback(async () => {
    const idToken = await token();
    const params = new URLSearchParams({ search, status, limit: "50" });
    const [collectionsResponse, productsResponse] = await Promise.all([
      fetch(`/api/admin/collections?${params}`, { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" }),
      fetch("/api/admin/products?limit=100&status=all&sort=name&direction=asc", { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" }),
    ]);
    const collectionResult = await collectionsResponse.json() as { collections?: CollectionRecord[]; error?: string };
    const productResult = await productsResponse.json() as { products?: Product[]; error?: string };
    if (!collectionsResponse.ok) throw new Error(collectionResult.error || "Unable to load collections.");
    if (!productsResponse.ok) throw new Error(productResult.error || "Unable to load products for collection assignment.");
    return {
      collections: collectionResult.collections || [],
      products: productResult.products || [],
    };
  }, [search, status]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await load();
        if (active) {
          setCollections(result.collections);
          setProducts(result.products);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load collections.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [load]);

  return <div>
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p><h1 className="mt-2 text-3xl font-bold text-forest">Collections</h1></div><button type="button" onClick={() => { setEditing(null); setCreating(true); }} className="h-11 rounded-lg bg-forest px-5 text-sm font-bold text-white">Create Collection</button></header>
    <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-2"><input value={search} onChange={(event) => { setLoading(true); setError(""); setSearch(event.target.value); }} placeholder="Search collection name or slug" className="h-11 rounded-lg border border-sage px-3 text-sm" /><select value={status} onChange={(event) => { setLoading(true); setError(""); setStatus(event.target.value); }} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="all">All Statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
    {error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading collections...</p> : collections.length === 0 ? <section className="mt-6 rounded-xl border border-sage-light bg-white p-10 text-center"><h2 className="text-xl font-bold text-forest">No collections found</h2><p className="mt-2 text-sm text-muted">Only saved Firestore collection records are shown.</p></section> : <div className="mt-6 grid gap-3">{collections.map((collection) => <article key={collection.id} className="flex flex-col gap-4 rounded-xl border border-sage-light bg-white p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-forest">{collection.name}</p><p className="mt-1 text-xs text-muted">/{collection.slug} · {collection.productIds.length} assigned products · {collection.status}</p></div><button type="button" onClick={() => { setCreating(false); setEditing(collection); }} className="h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">Edit</button></article>)}</div>}
    {(creating || editing) ? <CollectionForm collection={editing} products={products} onCancel={() => { setCreating(false); setEditing(null); }} onSaved={() => { setCreating(false); setEditing(null); setLoading(true); void load().then((result) => { setCollections(result.collections); setProducts(result.products); }).catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to reload collections.")).finally(() => setLoading(false)); }} /> : null}
  </div>;
}

function CollectionForm({ collection, products, onCancel, onSaved }: { collection: CollectionRecord | null; products: Product[]; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(collection?.name || "");
  const [slug, setSlug] = useState(collection?.slug || "");
  const [description, setDescription] = useState(collection?.description || "");
  const [image, setImage] = useState<MediaSelection | null>(null);
  const [imageUrl, setImageUrl] = useState(collection?.image || "");
  const [imageAltText, setImageAltText] = useState(collection?.imageAltText || "");
  const [displayOrder, setDisplayOrder] = useState(String(collection?.displayOrder ?? 0));
  const [status, setStatus] = useState<"active" | "inactive">(collection?.status || "inactive");
  const [seoTitle, setSeoTitle] = useState(collection?.seoTitle || "");
  const [seoDescription, setSeoDescription] = useState(collection?.seoDescription || "");
  const [productIds, setProductIds] = useState<string[]>(collection?.productIds || []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = "h-11 w-full rounded-lg border border-sage px-3 text-sm";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required.");
      const idToken = await user.getIdToken();
      const payload = { name, slug, description, image: image?.secureUrl || imageUrl, imageAssetId: image?.assetId || collection?.imageAssetId || null, imageAltText, displayOrder: Number(displayOrder), status, seoTitle, seoDescription, productIds };
      const response = await fetch(collection ? `/api/admin/collections/${collection.id}` : "/api/admin/collections", { method: collection ? "PUT" : "POST", headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { success?: boolean; error?: string; fields?: Record<string, string[]> };
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to save collection.");
      onSaved();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save collection."); } finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-[60] grid place-items-center bg-forest-dark/60 p-4"><form onSubmit={submit} className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-xl bg-white p-5"><header className="flex items-center justify-between"><h2 className="text-xl font-bold text-forest">{collection ? "Edit Collection" : "Create Collection"}</h2><button type="button" onClick={onCancel} className="h-9 rounded-lg border border-sage px-3 text-sm">Close</button></header><div className="mt-4 grid gap-4 md:grid-cols-2"><label className="text-sm font-semibold">Name<input required value={name} onChange={(event) => setName(event.target.value)} className={`${input} mt-2`} /></label><label className="text-sm font-semibold">Slug<input required disabled={Boolean(collection)} value={slug} onChange={(event) => setSlug(event.target.value)} className={`${input} mt-2`} /></label><label className="text-sm font-semibold md:col-span-2">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} className="mt-2 min-h-24 w-full rounded-lg border border-sage p-3 text-sm" /></label><div><p className="text-sm font-semibold">Collection Image</p>{image ? <div className="mt-2 flex items-center gap-3"><img src={image.secureUrl} alt={imageAltText || image.filename || "Collection image"} className="h-16 w-16 rounded-lg object-cover" /><button type="button" onClick={() => setImage(null)} className="text-xs font-bold text-[var(--brand-danger)]">Remove selection</button></div> : imageUrl ? <p className="mt-2 truncate text-xs text-muted">Existing image saved</p> : <p className="mt-2 text-xs text-muted">No image selected</p>}<button type="button" onClick={() => setPickerOpen(true)} className="mt-2 h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">Choose Image</button><label className="mt-3 block text-sm font-semibold">Collection Image URL<input value={imageUrl} onChange={(event) => { setImageUrl(event.target.value); setImage(null); }} placeholder="https://www.waqaspansar.store/category-images/hair-and-beauty.jpg" className={`${input} mt-2`} /></label></div><label className="text-sm font-semibold">Image Alt Text<input value={imageAltText} onChange={(event) => setImageAltText(event.target.value)} className={`${input} mt-2`} /></label><label className="text-sm font-semibold">Display Order<input type="number" min="0" step="1" value={displayOrder} onChange={(event) => setDisplayOrder(event.target.value)} className={`${input} mt-2`} /></label><label className="text-sm font-semibold">Status<select value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className={`${input} mt-2`}><option value="inactive">Inactive</option><option value="active">Active</option></select></label><label className="text-sm font-semibold">SEO Title<input value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} className={`${input} mt-2`} /></label><label className="text-sm font-semibold">SEO Description<input value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} className={`${input} mt-2`} /></label></div><section className="mt-5"><h3 className="text-sm font-bold text-forest">Assign Products</h3><div className="mt-2 grid max-h-48 gap-2 overflow-auto rounded-lg border border-sage-light p-3 sm:grid-cols-2">{products.map((product) => <label key={product.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={productIds.includes(product.id)} onChange={(event) => setProductIds((current) => event.target.checked ? [...current, product.id] : current.filter((id) => id !== product.id))} />{product.name} <span className="text-xs text-muted">({product.status})</span></label>)}</div></section>{error ? <p className="mt-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onCancel} className="h-10 rounded-lg border border-sage px-4 text-sm font-bold">Cancel</button><button type="submit" disabled={busy} className="h-10 rounded-lg bg-forest px-5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving..." : "Save Collection"}</button></div><AdminMediaPicker open={pickerOpen} title="Select Collection Image" resourceType="image" onClose={() => setPickerOpen(false)} onSelect={(asset) => { setImage(asset); setImageUrl(asset.secureUrl); }} /></form></div>;
}
