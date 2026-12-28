import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getPublicActiveCategories, getPublicProductBySlug, getPublicRelatedProducts } from "@/services/public-catalog.service";
import { ProductGallery } from "@/components/products/product-gallery";
import { ProductPurchase } from "@/components/products/product-purchase";
import { ProductInformation } from "@/components/products/product-information";
import { ProductCard } from "@/components/products/product-card";
import { ProductGrid } from "@/components/products/product-grid";
import { ProductReviews } from "@/components/products/product-reviews";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);

  if (!product) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: product.seoTitle || product.name,
    description:
      product.seoDescription ?? product.description ??
      `Explore ${product.name} and available product information at WAQAS PANSAR STORE.`,
    alternates: product.canonicalUrl ? { canonical: product.canonicalUrl } : undefined,
  };
}

export const instant = false;

export default async function ProductPage({ params }: ProductPageProps) {
  await connection();
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);

  if (!product) notFound();

  const [categories, relatedProducts] = await Promise.all([
    getPublicActiveCategories(),
    getPublicRelatedProducts(product),
  ]);
  const category = categories.find((item) => item.id === product.categoryId || item.slug === product.categoryId);

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <Link href="/" className="hover:text-forest">
          Home
        </Link>
        <span className="mx-2">/</span>
        {category ? (
          <Link
            href={`/categories/${category.slug}`}
            className="hover:text-forest"
          >
            {category.name}
          </Link>
        ) : (
          <Link href="/shop" className="hover:text-forest">
            Shop
          </Link>
        )}
        <span className="mx-2">/</span>
        <span className="text-charcoal">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery name={product.name} images={product.images} altText={product.imageAltText} />

        <div>
          {category ? (
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-gold">
              {category.name}
            </p>
          ) : null}
          <h1 className="mt-2 text-balance text-3xl font-bold leading-tight text-forest sm:text-4xl">
            {product.name}
          </h1>
          {product.sku ? <p className="mt-2 text-xs text-muted">SKU: {product.sku}</p> : null}

          {product.price !== undefined ? (
            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <p className="text-2xl font-bold text-forest">
                PKR {product.price.toLocaleString("en-PK")}
              </p>
              {product.compareAtPrice !== undefined ? (
                <p className="text-base text-muted line-through">
                  PKR {product.compareAtPrice.toLocaleString("en-PK")}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="mt-5 text-sm font-semibold text-muted">
              Price available soon
            </p>
          )}

          <p className="mt-3 text-sm text-muted">
            {product.stockLabel ?? "Stock status unavailable"}{product.stockQuantity !== undefined ? ` (${product.stockQuantity} available)` : ""}
          </p>

          {product.description ? (
            <p className="mt-5 whitespace-pre-wrap text-base leading-8 text-muted">
              {product.description}
            </p>
          ) : null}

          {product.videoUrl ? <video src={product.videoUrl} controls preload="metadata" className="mt-5 aspect-video w-full rounded-lg bg-cream" aria-label={`${product.name} product video`} /> : null}

          <ProductPurchase product={product} />
        </div>
      </div>

      <ProductInformation product={product} />

      <ProductReviews productId={product.id} />

      {relatedProducts.length > 0 ? (
        <section
          className="mt-16"
          aria-labelledby="related-products-title"
        >
          <header className="mb-6">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-gold">
              More to Explore
            </p>
            <h2
              id="related-products-title"
              className="mt-2 text-2xl font-bold text-forest sm:text-3xl"
            >
              Related Products
            </h2>
          </header>
          <ProductGrid>
            {relatedProducts.map((relatedProduct) => (
              <ProductCard key={relatedProduct.id} product={relatedProduct} />
            ))}
          </ProductGrid>
        </section>
      ) : null}
    </div>
  );
}
