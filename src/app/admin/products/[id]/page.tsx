"use client";

import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { AdminProductForm } from "@/components/admin/admin-product-form";
import type { Product } from "@/types/product";

export default function EditProductPage({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const [productId, setProductId] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const resolved = await params;
        if (!active) return;
        setProductId(resolved.id);

        const user = firebaseAuth.currentUser;
        if (!user) throw new Error("Administrator authentication is required.");

        const token = await user.getIdToken();
        const response = await fetch(`/api/admin/products/${encodeURIComponent(resolved.id)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { product?: Product; error?: string };

        if (!response.ok) throw new Error(result.error || "Unable to load product.");
        if (active) setProduct(result.product || null);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load product.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, [params]);

  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p>
      <h1 className="mt-2 mb-6 text-3xl font-bold text-forest">Edit Product</h1>
      {loading ? <p className="text-sm text-muted" role="status">Loading product...</p> : null}
      {error ? <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {!loading && !error && product ? <AdminProductForm product={product} productId={productId} /> : null}
    </div>
  );
}
