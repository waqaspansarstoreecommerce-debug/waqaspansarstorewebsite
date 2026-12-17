import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getPublicActiveCategories, getPublicCategoryProducts } from "@/services/public-catalog.service";
import { ProductCard } from "@/components/products/product-card";
import { ProductGrid } from "@/components/products/product-grid";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const categories = await getPublicActiveCategories();
  const category = categories.find((item) => item.slug === slug);
  if (!category) return { title: "Category Not Found", robots: { index: false, follow: false } };
  return { title: category.seoTitle || category.name, description: category.seoDescription || category.description };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  await connection();
  const { slug } = await params;
  const categories = await getPublicActiveCategories();
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const categoryProducts = await getPublicCategoryProducts(category);

  return (
    <div>
      <header className="mb-8 max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Category</p>
        <h1 className="mt-2 text-4xl font-bold text-forest">{category.name}</h1>
        {category.description ? <p className="mt-4 text-base leading-7 text-muted">{category.description}</p> : null}
      </header>
      {categoryProducts.length > 0 ? (
        <ProductGrid>{categoryProducts.map((product) => <ProductCard key={product.id} product={product} />)}</ProductGrid>
      ) : (
        <section className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No products in this category</h2><p className="mt-2 text-sm text-muted">No active products are currently associated with this category.</p></section>
      )}
    </div>
  );
}
