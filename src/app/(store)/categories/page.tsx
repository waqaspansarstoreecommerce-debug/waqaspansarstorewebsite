import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicActiveCategories } from "@/services/public-catalog.service";
import { CategoryCard } from "@/components/products/category-card/category-card";

export const metadata: Metadata = {
  title: "Product Categories",
  robots: { index: true, follow: true },
};

export default async function CategoriesPage() {
  await connection();
  const categories = await getPublicActiveCategories();
  return (
    <div>
      <header className="mb-8 max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Browse</p>
        <h1 className="mt-2 text-4xl font-bold text-forest">Categories</h1>
        <p className="mt-3 text-base leading-7 text-muted">Browse active categories from our catalog.</p>
      </header>
      {categories.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{categories.map((category) => <CategoryCard key={category.id} category={category} />)}</div> : <section className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">Categories unavailable</h2><p className="mt-2 text-sm text-muted">No active category records are currently available.</p></section>}
    </div>
  );
}
