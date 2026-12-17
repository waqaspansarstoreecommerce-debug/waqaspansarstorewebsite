import { getPublicHomepageProducts } from "@/services/public-catalog.service";
import { ProductCard } from "@/components/products/product-card";
import { ProductGrid } from "@/components/products/product-grid";

export async function BestSellingProducts() {
  const products = await getPublicHomepageProducts(8);
  if (products.length === 0) return null;

  return (
    <section className="mt-16 sm:mt-20" aria-labelledby="best-selling-title">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">Active Collection</p>
          <h2 id="best-selling-title" className="text-balance text-3xl font-bold tracking-tight text-forest sm:text-4xl">
            Explore Our Products
          </h2>
          <p className="mt-3 text-base leading-7 text-muted">
            Explore currently available products from our active catalog.
          </p>
        </div>
        <a href="/shop" className="shrink-0 text-sm font-bold text-forest underline decoration-gold decoration-2 underline-offset-8">
          View All Products
        </a>
      </header>

      <ProductGrid>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ProductGrid>

    </section>
  );
}
