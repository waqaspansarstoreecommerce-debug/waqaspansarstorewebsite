"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";

export interface MediaSelection {
  assetId: string;
  publicId: string;
  secureUrl: string;
  resourceType: "image" | "video";
  filename: string | null;
  format: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  altText: string | null;
}

interface AdminMediaPickerProps {
  open: boolean;
  resourceType?: "image" | "video";
  title?: string;
  onClose: () => void;
  onSelect: (asset: MediaSelection) => void;
}

export function AdminMediaPicker({ open, resourceType = "image", title = "Select Media", onClose, onSelect }: Readonly<AdminMediaPickerProps>) {
  const [assets, setAssets] = useState<MediaSelection[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const user = firebaseAuth.currentUser;
        if (!user) throw new Error("Administrator authentication is required.");
        const token = await user.getIdToken();
        const params = new URLSearchParams({ search, type: resourceType, sort: "upload-date", limit: "25" });
        const response = await fetch(`/api/admin/media/assets?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { assets?: MediaSelection[]; nextCursor?: string | null; error?: string };
        if (!response.ok) throw new Error(result.error || "Unable to load media assets.");
        if (active) {
          setAssets(result.assets || []);
          setCursor(result.nextCursor || null);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load media assets.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [open, resourceType, search]);

  async function loadMore() {
    if (!cursor) return;
    setLoading(true);
    setError("");
    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");
      const token = await user.getIdToken();
      const params = new URLSearchParams({ search, type: resourceType, sort: "upload-date", limit: "25", cursor });
      const response = await fetch(`/api/admin/media/assets?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json() as { assets?: MediaSelection[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more media assets.");
      setAssets((current) => [...current, ...(result.assets || [])]);
      setCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more media assets.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-forest-dark/60 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <section className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-xl bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">Media Library</p>
            <h2 className="mt-1 text-xl font-bold text-forest">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-sage px-3 text-sm font-bold text-forest">Close</button>
        </div>

        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search filename or public ID" className="mt-5 h-11 w-full rounded-lg border border-sage px-3 text-sm" />

        {loading ? <p className="mt-5 text-sm text-muted" role="status">Loading media assets...</p> : null}
        {error ? <p className="mt-5 rounded-lg border border-sage-light p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

        {!loading && !error && assets.length === 0 ? (
          <p className="mt-5 rounded-xl border border-sage-light px-5 py-10 text-center text-sm text-muted">No matching media assets found.</p>
        ) : null}

        {!loading && assets.length > 0 ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => (
              <button key={asset.assetId} type="button" onClick={() => { onSelect(asset); onClose(); }} className="overflow-hidden rounded-xl border border-sage-light text-left hover:border-gold">
                {asset.resourceType === "image" ? (
                  <div className="relative aspect-video bg-cream"><Image src={asset.secureUrl} alt={asset.altText || asset.filename || "Media asset"} fill sizes="(max-width: 1024px) 50vw, 33vw" className="object-cover" /></div>
                ) : (
                  <video src={asset.secureUrl} className="aspect-video w-full object-cover" muted preload="metadata" />
                )}
                <div className="p-3"><p className="truncate text-sm font-bold text-forest">{asset.filename || asset.publicId}</p><p className="mt-1 text-xs text-muted">{asset.resourceType} - {asset.format || "format unavailable"}</p></div>
              </button>
            ))}
          </div>
        ) : null}

        {!loading && cursor ? <div className="mt-5 flex justify-center"><button type="button" onClick={() => void loadMore()} className="h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">Load More</button></div> : null}
      </section>
    </div>
  );
}
