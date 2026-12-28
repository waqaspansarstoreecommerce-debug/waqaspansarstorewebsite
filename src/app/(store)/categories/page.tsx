import type { Metadata } from "next";
import { connection } from "next/server";
import { getPublicActiveCategories } from "@/services/public-catalog.service";
import { CategoryCard } from "@/components/products/category-card/category-card";

export const metadata: Metadata = {
  title: "Herbal Product Categories in Karachi",
  description: "Browse Hair & Beauty, Herbal Seeds, Herbal Herbs, Roots & Barks, Gond & Minerals, Powders & Spices, Churan & Majoon, Arq & Oils and Sharbat & Murabba at WAQAS PANSAR STORE, Landhi, Karachi.",
  keywords: ["herbal categories Karachi", "jadi bootiyan", "pansari store Landhi", "WAQAS PANSAR STORE"],
  alternates: { canonical: "/categories" },
  robots: { index: true, follow: true },
  openGraph: { title: "Herbal Product Categories | WAQAS PANSAR STORE", description: "Hair & Beauty, herbal seeds, jadi bootiyan, gond, powders, churan, arq, sharbat and murabba in Landhi, Karachi.", type: "website", url: "/categories" },
};

export default async function CategoriesPage() {
  await connection();
  const categories = await getPublicActiveCategories();
  return (
    <div>
      <header className="mb-8 max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Browse</p>
        <h1 className="mt-2 text-4xl font-bold text-forest">Categories</h1>
        <p className="mt-3 text-base leading-7 text-muted">Hair & Beauty, herbal seeds, jadi bootiyan, roots & barks, gond & minerals, powders & spices, churan & majoon, arq & oils, sharbat & murabba, sab WAQAS PANSAR STORE, Landhi, Karachi se.</p>
      </header>
      {categories.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{categories.map((category) => <CategoryCard key={category.id} category={category} />)}</div> : <section className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">Categories unavailable</h2><p className="mt-2 text-sm text-muted">No active category records are currently available.</p></section>}
    </div>
  );
}
