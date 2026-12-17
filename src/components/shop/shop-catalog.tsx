"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";
import { ProductCard } from "@/components/products/product-card";
import { ProductGrid } from "@/components/products/product-grid";

type SortOption = "default" | "name-asc" | "name-desc" | "price-asc" | "price-desc";

const PAGE_SIZE = 8;

export function ShopCatalog({ initialProducts = [], initialCategories = [], initialNextCursor = null, initialSearch = "", initialError = "" }: Readonly<{ initialProducts?: Product[]; initialCategories?: Category[]; initialNextCursor?: string | null; initialSearch?: string; initialError?: string }>) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [categorySlug, setCategorySlug] = useState("all");
  const [sortOption, setSortOption] = useState<SortOption>("default");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(initialError);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      async function loadFirstPage() {
        setLoading(true);
        setError("");
        try {
          const params = new URLSearchParams({ search: searchQuery, categoryId: categorySlug, sort: sortOption, limit: String(PAGE_SIZE) });
          const response = await fetch(`/api/catalog/products?${params.toString()}`, { cache: "no-store" });
          const result = await response.json() as { products?: Product[]; nextCursor?: string | null; error?: string };
          if (!response.ok) throw new Error(result.error || "Unable to load products.");
          if (active) {
            setProducts(result.products || []);
            setNextCursor(result.nextCursor || null);
            setError("");
          }
        } catch (caught) {
          if (active) setError(caught instanceof Error ? caught.message : "Unable to load products.");
        } finally {
          if (active) setLoading(false);
        }
      }
      void loadFirstPage();
    }, searchQuery ? 300 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [searchQuery, categorySlug, sortOption]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const params = new URLSearchParams({ search: searchQuery, categoryId: categorySlug, sort: sortOption, limit: String(PAGE_SIZE), cursor: nextCursor });
      const response = await fetch(`/api/catalog/products?${params.toString()}`, { cache: "no-store" });
      const result = await response.json() as { products?: Product[]; nextCursor?: string | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load more products.");
      setProducts((current) => {
        const existingIds = new Set(current.map((product) => product.id));
        return [...current, ...(result.products || []).filter((product) => !existingIds.has(product.id))];
      });
      setNextCursor(result.nextCursor || null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more products.");
    } finally {
      setLoadingMore(false);
    }
  }

  const filteredProducts = products;

  function clearFilters() {
    setSearchQuery("");
    setCategorySlug("all");
    setSortOption("default");
  }

  const visibleProducts = filteredProducts;

  return (
    <div>
      <div className="mb-6 grid gap-3 rounded-xl border border-sage-light bg-cream p-4 lg:grid-cols-[1fr_220px_220px_auto] lg:items-end">
        <div>
          <label htmlFor="shop-search" className="mb-2 block text-sm font-semibold text-charcoal">Search products</label>
          <div className="flex gap-2">
            <input
              id="shop-search"
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
              }}
              placeholder="Search by product name"
              className="h-11 min-w-0 flex-1 rounded-lg border border-sage bg-white px-4 text-sm"
            />
            {searchQuery ? (
              <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear product search" className="h-11 rounded-lg border border-sage px-3 text-sm font-bold text-forest">
                Clear
              </button>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="shop-category" className="mb-2 block text-sm font-semibold text-charcoal">Category</label>
          <select
            id="shop-category"
            value={categorySlug}
            onChange={(event) => {
              setCategorySlug(event.target.value);
            }}
            className="h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm"
          >
            <option value="all">All Products</option>
            {initialCategories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="shop-sort" className="mb-2 block text-sm font-semibold text-charcoal">Sort by</label>
          <select
            id="shop-sort"
            value={sortOption}
            onChange={(event) => {
              setSortOption(event.target.value as SortOption);
            }}
            className="h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm"
          >
            <option value="default">Default</option>
            <option value="name-asc">Name A–Z</option>
            <option value="name-desc">Name Z–A</option>
            <option value="price-asc">Price Low to High</option>
            <option value="price-desc">Price High to Low</option>
          </select>
        </div>

        <button type="button" onClick={clearFilters} className="h-11 rounded-lg border border-forest px-4 text-sm font-bold text-forest">
          Clear Filters
        </button>
      </div>

      {loading ? <p className="mb-4 text-sm text-muted" role="status">Loading products...</p> : null}
      {error ? <p className="mb-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      <p className="mb-4 text-sm text-muted" aria-live="polite">
        {filteredProducts.length} products on this page
      </p>

      {visibleProducts.length > 0 ? (
        <ProductGrid>
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ProductGrid>
      ) : (
        <div className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center">
          <h2 className="text-xl font-bold text-forest">No products found</h2>
          <p className="mt-2 text-sm text-muted">Try clearing your filters or searching for another product name.</p>
          <button type="button" onClick={clearFilters} className="mt-5 h-11 rounded-lg bg-forest px-5 text-sm font-bold text-white">
            Clear Filters
          </button>
        </div>
      )}

      {nextCursor ? (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            className="h-12 rounded-lg border border-forest px-7 text-sm font-bold text-forest hover:bg-sage-light"
          >
            {loadingMore ? "Loading..." : "Load More"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
