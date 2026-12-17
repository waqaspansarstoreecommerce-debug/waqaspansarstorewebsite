import type { Product } from "@/types/product";
import { SAMPLE_BEST_SELLING_PRODUCTS } from "@/constants/products";
import { SAMPLE_FRESH_ARRIVAL_PRODUCTS } from "@/constants/fresh-arrivals";

export const CATALOG_PRODUCTS: readonly Product[] = Object.freeze(
  Array.from(
    new Map(
      [...SAMPLE_BEST_SELLING_PRODUCTS, ...SAMPLE_FRESH_ARRIVAL_PRODUCTS].map((product) => [
        product.slug,
        product,
      ]),
    ).values(),
  ),
);
