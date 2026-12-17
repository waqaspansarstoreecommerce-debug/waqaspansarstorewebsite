"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { MediaCategory, MediaResourceType } from "@/types/media";
import { confirmMediaAssetDeletion } from "@/lib/media-confirmation";

interface MediaAsset { id: string; publicId: string; filename: string | null; secureUrl: string; resourceType: MediaResourceType; format: string | null; width: number | null; height: number | null; bytes: number | null; altText: string | null; uploadedAt: string }

export function AdminMediaLibrary() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [search, setSearch] = useState("");
  const [resourceType, setResourceType] = useState("all");
  const [sort, setSort] = useState("upload-date");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState<MediaCategory>("products");
  const [selected, setSelected] = useState<MediaAsset | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }

  const load = useCallback(async (reset = true, cursorValue: string | null = null) => {
    const token = await getToken();
    const params = new URLSearchParams({ search, type: resourceType, sort, limit: "25", ...(reset ? {} : cursorValue ? { cursor: cursorValue } : {}) });
    const response = await fetch(`/api/admin/media/assets?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const result = await response.json() as { assets?: MediaAsset[]; nextCursor?: string | null; error?: string };
    if (!response.ok) throw new Error(result.error || "Unable to load media assets.");
    if (reset) setAssets(result.assets || []); else setAssets((current) => [...current, ...(result.assets || [])]);
    setCursor(result.nextCursor || null);
  }, [search, resourceType, sort]);

  useEffect(() => {
    let active = true;
    void (async () => { try { await load(true); } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Unable to load media assets."); } finally { if (active) setLoading(false); } })();
    return () => { active = false; };
  }, [load]);

  async function loadMore() { if (!cursor || loadingMore) return; setLoadingMore(true); setError(""); try { await load(false, cursor); } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to load more media assets."); } finally { setLoadingMore(false); } }

  async function uploadFile(file: File) {
    setUploading(true); setUploadProgress(0); setError(""); setMessage("");
    try {
      const token = await getToken();
      const resourceTypeValue: MediaResourceType = file.type.startsWith("video/") ? "video" : "image";
      const authorizationResponse = await fetch("/api/admin/media", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ category, resourceType: resourceTypeValue, mimeType: file.type, sizeBytes: file.size }) });
      const authorization = await authorizationResponse.json() as { success?: boolean; upload?: { timestamp: number; signature: string; folder: string; cloudName: string; apiKey: string }; error?: string };
      if (!authorizationResponse.ok || !authorization.upload) throw new Error(authorization.error || "Unable to authorize upload.");

      const form = new FormData();
      form.append("file", file);
      form.append("api_key", authorization.upload.apiKey);
      form.append("timestamp", String(authorization.upload.timestamp));
      form.append("signature", authorization.upload.signature);
      form.append("folder", authorization.upload.folder);

      const uploadUrl = `https://api.cloudinary.com/v1_1/${authorization.upload.cloudName}/${resourceTypeValue}/upload`;
      const xhr = new XMLHttpRequest();
      const uploaded = await new Promise<{ public_id: string; secure_url: string; format?: string; width?: number; height?: number; bytes?: number }>((resolve, reject) => {
        xhr.open("POST", uploadUrl);
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) setUploadProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        };
        xhr.onload = () => { try { const body = JSON.parse(xhr.responseText) as { public_id?: string; secure_url?: string; format?: string; width?: number; height?: number; bytes?: number; error?: { message?: string } }; if (xhr.status >= 200 && xhr.status < 300 && body.public_id && body.secure_url) resolve(body as { public_id: string; secure_url: string }); else reject(new Error(body.error?.message || "Cloudinary upload failed.")); } catch { reject(new Error("Cloudinary upload failed.")); } };
        xhr.onerror = () => reject(new Error("Cloudinary upload failed."));
        xhr.send(form);
      });

      const confirmResponse = await fetch("/api/admin/media/assets", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ publicId: uploaded.public_id, filename: file.name, secureUrl: uploaded.secure_url, resourceType: resourceTypeValue, format: uploaded.format, width: uploaded.width, height: uploaded.height, bytes: uploaded.bytes ?? file.size, altText: null }) });
      const confirmed = await confirmResponse.json() as { success?: boolean; error?: string };
      if (!confirmResponse.ok || !confirmed.success) throw new Error(confirmed.error || "Upload completed but metadata could not be saved.");
      setUploadProgress(100);
      setMessage("Media uploaded and metadata saved successfully."); await load(true);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to upload media."); } finally { setUploading(false); }
  }

  async function saveAltText(asset: MediaAsset) { const altText = window.prompt("Alt text", asset.altText || ""); if (altText === null) return; try { const token = await getToken(); const response = await fetch(`/api/admin/media/assets/${asset.id}`, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ altText }) }); const result = await response.json() as { success?: boolean; error?: string }; if (!response.ok || !result.success) throw new Error(result.error || "Unable to update alt text."); setMessage("Alt text updated."); await load(true); } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to update alt text."); } }

  async function deleteAsset(asset: MediaAsset) {
    try {
      await confirmMediaAssetDeletion(
        asset.filename || asset.publicId,
        (message) => window.confirm(message),
        async () => {
          const token = await getToken();
          const response = await fetch(`/api/admin/media/assets/${asset.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
          const result = await response.json() as { success?: boolean; error?: string; references?: Array<{ collection: string; recordId: string }> };
          if (!response.ok || !result.success) {
            if (result.references?.length) throw new Error(`${result.error || "Media asset is referenced."} Used by: ${result.references.map((reference) => `${reference.collection}/${reference.recordId}`).join(", ")}.`);
            throw new Error(result.error || "Unable to delete media asset.");
          }
          setMessage("Media asset deleted.");
          setSelected(null);
          await load(true);
        },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to delete media asset.");
    }
  }

  async function copy(value: string) { try { await navigator.clipboard.writeText(value); setCopyMessage("Copied."); } catch { setCopyMessage("Copy failed."); } }

  return <div>
    <header><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Assets</p><h1 className="mt-2 text-3xl font-bold text-forest">Media Library</h1></header>
    <section className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-[minmax(0,1fr)_150px_150px_150px_auto]">
      <input value={search} onChange={(event) => { setLoading(true); setError(""); setSearch(event.target.value); }} placeholder="Search filename or public ID" className="h-11 rounded-lg border border-sage px-3 text-sm" /><select value={resourceType} onChange={(event) => { setLoading(true); setError(""); setResourceType(event.target.value); }} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="all">All Types</option><option value="image">Images</option><option value="video">Videos</option></select><select value={sort} onChange={(event) => { setLoading(true); setError(""); setSort(event.target.value); }} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="upload-date">Upload Date</option><option value="filename">Filename</option></select><select value={category} onChange={(event) => setCategory(event.target.value as MediaCategory)} className="h-11 rounded-lg border border-sage px-3 text-sm"><option value="products">Products</option><option value="product-galleries">Product Galleries</option><option value="categories">Categories</option><option value="product-videos">Product Videos</option><option value="brand-banners">Brand Banners</option><option value="promotions">Promotions</option></select><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setView("grid")} className={`h-11 rounded-lg border text-sm font-bold ${view === "grid" ? "border-forest bg-forest text-white" : "border-sage text-forest"}`}>Grid</button><button type="button" onClick={() => setView("list")} className={`h-11 rounded-lg border text-sm font-bold ${view === "list" ? "border-forest bg-forest text-white" : "border-sage text-forest"}`}>List</button></div>
    </section>
    <section className="mt-4 flex items-center justify-between rounded-xl border border-sage-light bg-white p-4"><div><p className="text-sm font-bold text-forest">Upload Media</p><p className="mt-1 text-xs text-muted">Maximum 10 MB for images and 100 MB for videos.</p>{uploading ? <p className="mt-2 text-xs font-bold text-forest">Uploading: {uploadProgress}%</p> : null}</div><label className="inline-flex h-11 cursor-pointer items-center rounded-lg bg-forest px-4 text-sm font-bold text-white">{uploading ? "Uploading..." : "Choose File"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime" disabled={uploading} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadFile(file); event.target.value = ""; }} /></label></section>
    {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}{error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}{copyMessage ? <p className="mt-2 text-xs text-muted" role="status">{copyMessage}</p> : null}
    {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading media assets...</p> : assets.length === 0 ? <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No media assets found</h2><p className="mt-2 text-sm text-muted">No uploaded media metadata is available.</p></section> : view === "grid" ? <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{assets.map((asset) => <article key={asset.id} className="overflow-hidden rounded-xl border border-sage-light bg-white"><button type="button" onClick={() => setSelected(asset)} className="block w-full text-left">{asset.resourceType === "image" ? <div className="relative aspect-square bg-cream"><Image src={asset.secureUrl} alt={asset.altText || asset.filename || "Media asset"} fill sizes="(max-width: 640px) 100vw, 25vw" className="object-cover" /></div> : <video src={asset.secureUrl} className="aspect-square w-full object-cover" controls preload="metadata" />}<div className="p-4"><p className="truncate text-sm font-bold text-forest">{asset.filename || asset.publicId}</p><p className="mt-1 text-xs text-muted">{asset.resourceType} - {asset.format || "format unavailable"}</p></div></button></article>)}</div> : <div className="mt-6 grid gap-2">{assets.map((asset) => <article key={asset.id} className="flex items-center justify-between gap-4 rounded-xl border border-sage-light bg-white p-4"><button type="button" onClick={() => setSelected(asset)} className="min-w-0 text-left"><p className="truncate text-sm font-bold text-forest">{asset.filename || asset.publicId}</p><p className="mt-1 text-xs text-muted">{asset.resourceType} - {asset.width && asset.height ? `${asset.width}x${asset.height}` : "dimensions unavailable"}</p></button><button type="button" onClick={() => setSelected(asset)} className="h-10 rounded-lg border border-forest px-3 text-sm font-bold text-forest">Details</button></article>)}</div>}
    {!loading && cursor ? <div className="mt-5 flex justify-center"><button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingMore ? "Loading..." : "Load More"}</button></div> : null}

    {selected ? <div className="fixed inset-0 z-50 grid place-items-center bg-forest-dark/60 p-4" role="dialog" aria-modal="true"><section className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-xl bg-white p-5"><div className="flex items-start justify-between gap-4"><div><p className="text-xs text-muted">Media Asset</p><h2 className="mt-1 text-xl font-bold text-forest">{selected.filename || selected.publicId}</h2></div><button type="button" onClick={() => setSelected(null)} className="h-10 rounded-lg border border-sage px-3 text-sm font-bold text-forest">Close</button></div>{selected.resourceType === "image" ? <div className="relative mt-4 aspect-video overflow-hidden rounded-lg bg-cream"><Image src={selected.secureUrl} alt={selected.altText || selected.filename || "Media asset"} fill sizes="640px" className="object-contain" /></div> : <video src={selected.secureUrl} className="mt-4 aspect-video w-full rounded-lg bg-cream" controls />}<dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs text-muted">Public ID</dt><dd className="break-all">{selected.publicId}</dd></div><div><dt className="text-xs text-muted">Secure URL</dt><dd className="break-all">{selected.secureUrl}</dd></div><div><dt className="text-xs text-muted">Type</dt><dd>{selected.resourceType} - {selected.format || "format unavailable"}</dd></div><div><dt className="text-xs text-muted">Dimensions</dt><dd>{selected.width && selected.height ? `${selected.width}x${selected.height}` : "Unavailable"}</dd></div><div><dt className="text-xs text-muted">File Size</dt><dd>{selected.bytes !== null ? `${(selected.bytes / 1024 / 1024).toFixed(2)} MB` : "Unavailable"}</dd></div><div><dt className="text-xs text-muted">Uploaded</dt><dd>{selected.uploadedAt ? new Date(selected.uploadedAt).toLocaleString("en-PK") : "Unavailable"}</dd></div></dl><div className="mt-5 grid gap-2 sm:grid-cols-2"><button type="button" onClick={() => void copy(selected.secureUrl)} className="h-10 rounded-lg border border-forest text-sm font-bold text-forest">Copy Secure URL</button><button type="button" onClick={() => void copy(selected.publicId)} className="h-10 rounded-lg border border-forest text-sm font-bold text-forest">Copy Public ID</button><button type="button" onClick={() => void saveAltText(selected)} className="h-10 rounded-lg border border-sage text-sm font-bold text-forest">Edit Alt Text</button><button type="button" onClick={() => void deleteAsset(selected)} className="h-10 rounded-lg border border-[var(--brand-danger)] text-sm font-bold text-[var(--brand-danger)]">Delete Media</button></div></section></div> : null}
  </div>;
}
