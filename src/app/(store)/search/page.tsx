import type { Metadata } from "next";
import { connection } from "next/server";
import { ShopCatalog } from "@/components/shop/shop-catalog";
import { getPublicActiveCategories } from "@/services/public-catalog.service";

export const metadata: Metadata = {
  title: "Search Products",
  robots: { index: false, follow: true },
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await connection();
  const [{ q = "" }, categories] = await Promise.all([searchParams, getPublicActiveCategories()]);
  return <div>
    <header className="mb-8 max-w-2xl"><p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p><h1 className="text-4xl font-bold text-forest">Search Products</h1></header>
    <ShopCatalog initialCategories={categories} initialSearch={q} />
  </div>;
}
