import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicActiveCategories, getPublicActiveCollections, getPublicCatalogPage } from "@/services/public-catalog.service";
import { getPublicSiteUrl } from "@/services/public-store-settings.service";

const staticPages = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/shop", changeFrequency: "weekly", priority: 0.9 },
  { path: "/categories", changeFrequency: "weekly", priority: 0.8 },
  { path: "/collections", changeFrequency: "weekly", priority: 0.8 },
  { path: "/about", changeFrequency: "monthly", priority: 0.6 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.6 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms-and-conditions", changeFrequency: "yearly", priority: 0.3 },
  { path: "/shipping-policy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/return-policy", changeFrequency: "yearly", priority: 0.3 },
] as const;

function isPublicSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

async function getActiveProductsForSitemap() {
  const products = [];
  let cursor = "";

  try {
    for (let pageNumber = 0; pageNumber < 500; pageNumber += 1) {
      const page = await getPublicCatalogPage({
        search: "",
        categoryId: "all",
        sort: "default",
        limit: 100,
        cursor,
      });
      products.push(...page.products);
      if (!page.nextCursor) return products;
      cursor = page.nextCursor;
    }

    console.error("[sitemap] Product URL limit reached; remaining entries were omitted.");
    return products;
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "unknown";
    const name = error instanceof Error ? error.name : "Error";
    console.error(
      "[sitemap] Product URLs were omitted because the public catalog could not be read.",
      { code, name },
    );
    return products;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const siteUrl = await getPublicSiteUrl();
  const [categories, collections, products] = await Promise.all([
    getPublicActiveCategories(),
    getPublicActiveCollections(),
    getActiveProductsForSitemap(),
  ]);
  const entries: MetadataRoute.Sitemap = staticPages.map((page) => ({
    url: new URL(page.path, siteUrl).toString(),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  entries.push(
    ...categories
      .filter((category) => isPublicSlug(category.slug))
      .map((category) => ({
        url: new URL(`/categories/${encodeURIComponent(category.slug)}`, siteUrl).toString(),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ...collections
      .filter((collection) => isPublicSlug(collection.slug))
      .map((collection) => ({
        url: new URL(`/collections/${encodeURIComponent(collection.slug)}`, siteUrl).toString(),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ...products
      .filter((product) => isPublicSlug(product.slug))
      .map((product) => ({
        url: new URL(`/product/${encodeURIComponent(product.slug)}`, siteUrl).toString(),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
  );

  return Array.from(new Map(entries.map((entry) => [entry.url, entry])).values());
}
