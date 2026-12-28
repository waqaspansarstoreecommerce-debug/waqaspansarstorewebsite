"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Product } from "@/types/product";

export interface CartLine {
  productSlug: string;
  quantity: number;
  variantName?: string;
  variantPrice?: number;
}

interface CartContextValue {
  items: CartLine[];
  itemCount: number;
  hydrated: boolean;
  addItem: (product: Product, quantity?: number, variant?: { name: string; price?: number }) => boolean;
  increaseItem: (productSlug: string, variantName?: string) => void;
  decreaseItem: (productSlug: string, variantName?: string) => void;
  setItemQuantity: (productSlug: string, quantity: number, variantName?: string) => void;
  removeItem: (productSlug: string, variantName?: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "waqas-pansar-cart-v1";
const CartContext = createContext<CartContextValue | null>(null);

function getValidStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const merged = new Map<string, CartLine>();

    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") continue;

      const candidate = entry as Record<string, unknown>;
      const productSlug = candidate.productSlug;
      const quantity = candidate.quantity;

      if (
        typeof productSlug !== "string" ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productSlug) ||
        typeof quantity !== "number" ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        continue;
      }

      const variantName = typeof candidate.variantName === "string" ? candidate.variantName : undefined;
      const variantPrice = typeof candidate.variantPrice === "number" && Number.isFinite(candidate.variantPrice) ? candidate.variantPrice : undefined;
      const key = `${productSlug}::${variantName ?? ""}`;
      const existing = merged.get(key);
      merged.set(key, { productSlug, variantName, variantPrice, quantity: Math.min((existing?.quantity ?? 0) + quantity, 99) });
    }

    return Array.from(merged.values());
  } catch {
    return [];
  }
}

export function CartProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setItems(getValidStoredCart(window.localStorage.getItem(STORAGE_KEY)));
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [hydrated, items]);

  const addItem = useCallback((product: Product, quantity = 1, variant?: { name: string; price?: number }) => {
    if (product.inStock !== true || product.price === undefined) return false;
    if (!Number.isInteger(quantity) || quantity < 1) return false;

    setItems((current) => {
      const existing = current.find((item) => item.productSlug === product.slug && item.variantName === variant?.name);
      if (existing) {
        return current.map((item) =>
          item.productSlug === product.slug && item.variantName === variant?.name
            ? { ...item, quantity: Math.min(item.quantity + quantity, 99) }
            : item,
        );
      }

      return [...current, { productSlug: product.slug, quantity: Math.min(quantity, 99), variantName: variant?.name, variantPrice: variant?.price }];
    });

    return true;
  }, []);

  const increaseItem = useCallback((productSlug: string, variantName?: string) => {
    setItems((current) =>
      current.map((item) =>
        item.productSlug === productSlug && item.variantName === variantName
          ? { ...item, quantity: Math.min(item.quantity + 1, 99) }
          : item,
      ),
    );
  }, []);

  const decreaseItem = useCallback((productSlug: string, variantName?: string) => {
    setItems((current) =>
      current
        .map((item) =>
          item.productSlug === productSlug
            ? { ...item, quantity: item.quantity - 1 }
            : item,
        )
        .filter((item) => item.quantity >= 1),
    );
  }, []);

  const setItemQuantity = useCallback((productSlug: string, quantity: number, variantName?: string) => {
    if (!Number.isInteger(quantity) || quantity < 1) {
      setItems((current) => current.filter((item) => !(item.productSlug === productSlug && item.variantName === variantName)));
      return;
    }

    setItems((current) =>
      current.map((item) =>
        item.productSlug === productSlug && item.variantName === variantName
          ? { ...item, quantity: Math.min(quantity, 99) }
          : item,
      ),
    );
  }, []);

  const removeItem = useCallback((productSlug: string, variantName?: string) => {
    setItems((current) => current.filter((item) => !(item.productSlug === productSlug && item.variantName === variantName)));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const itemCount = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      hydrated,
      addItem,
      increaseItem,
      decreaseItem,
      setItemQuantity,
      removeItem,
      clearCart,
    }),
    [items, itemCount, hydrated, addItem, increaseItem, decreaseItem, setItemQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider.");
  return context;
}
