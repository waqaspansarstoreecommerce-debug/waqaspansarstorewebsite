import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Image from "next/image";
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
  const title = category.seoTitle || category.name;
  const description = category.seoDescription || category.description;
  return {
    title,
    description,
    keywords: [category.name, "WAQAS PANSAR STORE", "herbal store Karachi", "pansari store Landhi", "jadi bootiyan Karachi"],
    alternates: { canonical: `/categories/${category.slug}` },
    robots: { index: true, follow: true },
    openGraph: { title, description, type: "website", url: `/categories/${category.slug}`, ...(category.image ? { images: [{ url: category.image, alt: category.imageAltText || category.name }] } : {}) },
    twitter: { card: category.image ? "summary_large_image" : "summary", title, description, ...(category.image ? { images: [category.image] } : {}) },
  };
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
      <header className="mb-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.7fr)] md:items-center">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Category</p>
          <h1 className="mt-2 text-4xl font-bold text-forest">{category.name}</h1>
          {category.description ? <p className="mt-4 text-base leading-7 text-muted">{category.description}</p> : null}
          {category.fullDescription && category.fullDescription !== category.description ? <p className="mt-3 text-base leading-7 text-muted">{category.fullDescription}</p> : null}
        </div>
        {category.image ? <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-cream"><Image src={category.image} alt={category.imageAltText || category.name} fill priority sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" /></div> : null}
      </header>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", name: category.name, description: category.seoDescription || category.description || category.name, url: `https://www.waqaspansar.store/categories/${category.slug}`, ...(category.image ? { image: category.image } : {}), isPartOf: { "@type": "WebSite", name: "WAQAS PANSAR STORE", url: "https://www.waqaspansar.store" } }) }} />
      {categoryProducts.length > 0 ? (
        <ProductGrid>{categoryProducts.map((product) => <ProductCard key={product.id} product={product} />)}</ProductGrid>
      ) : (
        <section className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No products in this category</h2><p className="mt-2 text-sm text-muted">No active products are currently associated with this category.</p></section>
      )}
    </div>
  );
}
