import type { Metadata } from "next";
import { connection } from "next/server";
import { ShopCatalog } from "@/components/shop/shop-catalog";
import { getPublicCatalogPage, getPublicActiveCategories } from "@/services/public-catalog.service";

export const metadata: Metadata = {
  title: "Shop All Products",
  description:
    "Explore our collection of herbal products and natural ingredients at WAQAS PANSAR STORE.",
};

export const instant = false;

export default async function ShopPage() {
  await connection();
  const [firstPageResult, categories] = await Promise.all([
    getPublicCatalogPage({ search: "", categoryId: "all", sort: "default", limit: 8, cursor: "" })
      .then((page) => ({ page, error: "" }))
      .catch(() => ({
        page: { products: [], nextCursor: null },
        error: "Products are temporarily unavailable. Please try again later.",
      })),
    getPublicActiveCategories(),
  ]);

  return (
    <div>
      <header className="mb-8 max-w-2xl">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-gold">
          Our Collection
        </p>
        <h1 className="text-balance text-4xl font-bold tracking-tight text-forest sm:text-5xl">
          Shop All Products
        </h1>
        <p className="mt-4 text-base leading-7 text-muted">
          Explore our collection of herbal products and natural ingredients.
        </p>
      </header>

      <ShopCatalog
        initialProducts={firstPageResult.page.products}
        initialNextCursor={firstPageResult.page.nextCursor}
        initialCategories={categories}
        initialError={firstPageResult.error}
      />
    </div>
  );
}
