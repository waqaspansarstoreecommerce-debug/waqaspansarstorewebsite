import type { Product, ProductSort } from "@/types/product";

export const productService = Object.freeze({
  list: async (): Promise<Product[]> => [],
  listSorted: async (sort: ProductSort, limit = 8): Promise<Product[]> => {
    void sort;
    void limit;
    return [];
  },
  listLatest: async (limit = 8): Promise<Product[]> => {
    void limit;
    return [];
  },
  listNewArrivals: async (limit = 8): Promise<Product[]> => {
    void limit;
    return [];
  },
  getBySlug: async (slug: string): Promise<Product | null> => {
    void slug;
    return null;
  },
});
