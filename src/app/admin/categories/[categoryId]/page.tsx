"use client";

import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { AdminCategoryForm } from "@/components/admin/admin-category-form";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";

export default function EditCategoryPage({ params }: Readonly<{ params: Promise<{ categoryId: string }> }>) {
  const [categoryId, setCategoryId] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const resolved = await params;
        setCategoryId(resolved.categoryId);

        const user = firebaseAuth.currentUser;
        if (!user) throw new Error("Administrator authentication is required.");

        const token = await user.getIdToken();
        const response = await fetch(`/api/admin/categories/${encodeURIComponent(resolved.categoryId)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { category?: Category; products?: Product[]; error?: string };

        if (!response.ok) throw new Error(result.error || "Unable to load category.");
        if (active) {
          setCategory(result.category || null);
          setProducts(result.products || []);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load category.");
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
      <h1 className="mt-2 mb-6 text-3xl font-bold text-forest">Edit Category</h1>
      {loading ? <p className="text-sm text-muted" role="status">Loading category...</p> : null}
      {error ? <p className="rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {!loading && !error && category ? <AdminCategoryForm category={category} categoryId={categoryId} products={products} /> : null}
    </div>
  );
}
