import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicSiteUrl } from "@/services/public-store-settings.service";

export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const siteUrl = await getPublicSiteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/account",
        "/cart",
        "/checkout",
        "/order-confirmation",
        "/wishlist",
        "/search",
        "/login",
        "/register",
        "/forgot-password",
        "/api",
      ],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}
