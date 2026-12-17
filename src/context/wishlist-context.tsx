"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Product } from "@/types/product";

interface WishlistContextValue {
  productSlugs: string[];
  count: number;
  hydrated: boolean;
  isInWishlist: (productSlug: string) => boolean;
  addItem: (product: Product) => boolean;
  removeItem: (productSlug: string) => void;
  toggleItem: (product: Product) => boolean;
  clearWishlist: () => void;
}

const STORAGE_KEY = "waqas-pansar-wishlist-v1";
const WishlistContext = createContext<WishlistContextValue | null>(null);

function getValidStoredWishlist(raw: string | null): string[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return Array.from(
      new Set(
        parsed.filter(
          (value): value is string => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value),
        ),
      ),
    );
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [productSlugs, setProductSlugs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setProductSlugs(getValidStoredWishlist(window.localStorage.getItem(STORAGE_KEY)));
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(productSlugs));
  }, [hydrated, productSlugs]);

  const isInWishlist = useCallback(
    (productSlug: string) => productSlugs.includes(productSlug),
    [productSlugs],
  );

  const addItem = useCallback((product: Product) => {
    let added = false;

    setProductSlugs((current) => {
      if (current.includes(product.slug)) return current;
      added = true;
      return [...current, product.slug];
    });

    return added;
  }, []);

  const removeItem = useCallback((productSlug: string) => {
    setProductSlugs((current) => current.filter((slug) => slug !== productSlug));
  }, []);

  const toggleItem = useCallback((product: Product) => {
    const isCurrentlySaved = productSlugs.includes(product.slug);
    setProductSlugs((current) => {
      if (isCurrentlySaved) return current.filter((slug) => slug !== product.slug);
      return current.includes(product.slug) ? current : [...current, product.slug];
    });
    return !isCurrentlySaved;
  }, [productSlugs]);

  const clearWishlist = useCallback(() => setProductSlugs([]), []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      productSlugs,
      count: productSlugs.length,
      hydrated,
      isInWishlist,
      addItem,
      removeItem,
      toggleItem,
      clearWishlist,
    }),
    [productSlugs, hydrated, isInWishlist, addItem, removeItem, toggleItem, clearWishlist],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used inside WishlistProvider.");
  return context;
}
