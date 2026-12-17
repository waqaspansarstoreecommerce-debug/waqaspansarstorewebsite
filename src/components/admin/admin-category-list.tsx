"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { Category } from "@/types/category";
import Image from "next/image";

export function AdminCategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const user = firebaseAuth.currentUser;
        if (!user) throw new Error("Administrator authentication is required.");

        const token = await user.getIdToken();
        const response = await fetch("/api/admin/categories", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { categories?: Category[]; error?: string };

        if (!response.ok) throw new Error(result.error || "Unable to load categories.");
        if (active) setCategories(result.categories || []);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load categories.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categories.filter((category) => {
      const matchesSearch = !query || category.name.toLowerCase().includes(query);
      const matchesStatus = statusFilter === "all" || category.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p>
          <h1 className="mt-2 text-3xl font-bold text-forest">Categories</h1>
        </div>
        <Link href="/admin/categories/create" className="inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Add Category</Link>
      </header>

      <div className="mt-6 grid gap-3 rounded-xl border border-sage-light bg-white p-4 md:grid-cols-2">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search category name" className="h-11 rounded-lg border border-sage px-3 text-sm" />
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 rounded-lg border border-sage px-3 text-sm">
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? <p className="mt-6 text-sm text-muted" role="status">Loading categories...</p> : null}
      {error ? <p className="mt-6 rounded-lg border border-sage-light bg-white p-5 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}

      {!loading && !error && filtered.length === 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white px-6 py-12 text-center">
          <h2 className="text-xl font-bold text-forest">No categories found</h2>
          <p className="mt-2 text-sm text-muted">No real category records match the current filters.</p>
        </section>
      ) : null}

      {!loading && filtered.length > 0 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((category) => (
            <article key={category.id} className="rounded-xl border border-sage-light bg-white p-5">
              {category.image ? <div className="relative mb-4 h-36 overflow-hidden rounded-lg"><Image src={category.image} alt={`${category.name} category`} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /></div> : <div className="mb-4 h-36 rounded-lg bg-cream" aria-hidden="true" />}
              <p className="text-lg font-bold text-forest">{category.name}</p>
              <p className="mt-1 text-xs text-muted">/{category.slug}</p>
              <p className="mt-2 text-sm text-muted">Status: {category.status || "active"}</p>
              {category.description ? <p className="mt-3 text-sm leading-6 text-muted">{category.description}</p> : null}
              <Link href={`/admin/categories/${category.id}`} className="mt-4 inline-flex h-10 items-center rounded-lg border border-forest px-4 text-sm font-bold text-forest">Edit Category</Link>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
