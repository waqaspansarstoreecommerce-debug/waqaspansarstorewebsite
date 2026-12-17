"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";

export function AdminProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sort, setSort] = useState("updated-desc");
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProducts() {
      setLoading(true);
      setError("");

      try {
        const user = firebaseAuth.currentUser;
        if (!user) {
          if (active) {
            setError("Sign in with an authorized administrator account.");
            setLoading(false);
          }
          return;
        }

        const token = await user.getIdToken();
        const [sortField, sortDirection] = sort.split("-");
        const params = new URLSearchParams({
          search,
          status: statusFilter,
          categoryId: categoryFilter,
          sort: sortField,
          direction: sortDirection,
          limit: "25",
        });
        const [response, categoryResponse] = await Promise.all([
          fetch(`/api/admin/products?${params.toString()}`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }),
          fetch("/api/admin/categories", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }),
        ]);
        const result = await response.json() as { products?: Product[]; nextCursor?: string | null; error?: string };
        const categoryResult = await categoryResponse.json() as { categories?: Category[] };

        if (!response.ok) throw new Error(result.error || "Unable to load products.");
        if (active) {
          setProducts(result.products || []);
          setNextCursor(result.nextCursor || null);
          if (categoryResponse.ok) setCategories(categoryResult.categories || []);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load products.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProducts();
    return () => {
      active = false;
    };
  }, [search, statusFilter, categoryFilter, sort]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Sign in with an authorized administrator account.");
      const token = await user.getIdToken();
      const [sortField, sortDirection] = sort.split("-");
      const params = new URLSearchParams({ search, status: statusFilter, categoryId: categoryFilter, sort: sortField, direction: sortDirection, limit: "25", cursor: nextCursor });
      const response = await fetch(`/api/admin/products?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result = await response.json() as { products?: Product[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more products.");
      setProducts((current) => {
        const ids = new Set(current.map((product) => product.id));
        return [...current, ...(result.products || []).filter((product) => !ids.has(product.id))];
      });
      setNextCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more products.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p>
          <h1 className="mt-2 text-3xl font-bold text-forest">Products</h1>
        </div>
        <Link href="/admin/products/create" className="inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Add Product</Link>
      </header>

      <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-3">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or SKU" className="h-11 rounded-lg border border-sage px-3 text-sm" />
        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="updated-desc">Recently Updated</option>
          <option value="name-asc">Name A-Z</option>
          <option value="name-desc">Name Z-A</option>
          <option value="price-asc">Price Low to High</option>
          <option value="price-desc">Price High to Low</option>
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading products...</p> : null}
      {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      {!loading && !error && products.length === 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
          <h2 className="text-xl font-bold text-forest">No products found</h2>
          <p className="mt-2 text-sm text-muted">No real product records match the current filters.</p>
        </section>
      ) : null}

      {!loading && products.length > 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <article key={product.id} className="rounded-xl border border-sage-light bg-white p-5">
              <p className="text-lg font-bold text-forest">{product.name}</p>
              <p className="mt-1 text-xs text-muted">SKU: {product.sku || "Not set"}</p>
              <p className="mt-2 text-sm text-muted">Status: {product.status || "draft"}</p>
              <p className="mt-1 text-sm text-muted">Stock: {product.stockQuantity ?? "Unavailable"}</p>
              {product.price !== undefined ? <p className="mt-2 font-bold text-charcoal">PKR {product.price.toLocaleString("en-PK")}</p> : <p className="mt-2 text-sm text-muted">Price unavailable</p>}
              <Link href={`/admin/products/${product.id}`} className="mt-4 inline-flex h-10 items-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">Edit Product</Link>
            </article>
          ))}
        </div>
      ) : null}

      {!loading && nextCursor ? <div className="mt-6 flex justify-center"><button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-lg border border-forest px-5 text-sm font-bold text-forest disabled:opacity-50">{loadingMore ? "Loading..." : "Load More"}</button></div> : null}
    </div>
  );
}
