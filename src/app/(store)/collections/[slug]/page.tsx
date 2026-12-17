import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Image from "next/image";
import { getPublicCollectionBySlug } from "@/services/public-catalog.service";
import { ProductCard } from "@/components/products/product-card";
import { ProductGrid } from "@/components/products/product-grid";

interface CollectionPageProps { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const result = await getPublicCollectionBySlug(slug);
  if (!result) return { title: "Collection Not Found", robots: { index: false, follow: false } };
  return { title: result.collection.seoTitle || result.collection.name, description: result.collection.seoDescription || result.collection.description };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  await connection();
  const { slug } = await params;
  const result = await getPublicCollectionBySlug(slug);
  if (!result) notFound();
  const { collection, products } = result;

  return <div>
    <header className="mb-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.7fr)] md:items-center">
      <div><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Collection</p><h1 className="mt-2 text-4xl font-bold text-forest">{collection.name}</h1>{collection.description ? <p className="mt-4 whitespace-pre-wrap text-base leading-7 text-muted">{collection.description}</p> : null}</div>
      {collection.image ? <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-cream"><Image src={collection.image} alt={collection.imageAltText || collection.name} fill sizes="(max-width: 768px) 100vw, 40vw" className="object-cover" /></div> : null}
    </header>
    {products.length ? <ProductGrid>{products.map((product) => <ProductCard key={product.id} product={product} />)}</ProductGrid> : <section className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No active products in this collection</h2><p className="mt-2 text-sm text-muted">This collection has no publicly available products at the moment.</p></section>}
  </div>;
}
