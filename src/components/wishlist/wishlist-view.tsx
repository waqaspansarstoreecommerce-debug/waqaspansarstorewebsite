"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Product } from "@/types/product";
import { useWishlist } from "@/context/wishlist-context";
import { useCart } from "@/context/cart-context";

function formatPKR(amount: number) {
  return `PKR ${amount.toLocaleString("en-PK")}`;
}

export function WishlistView() {
  const { productSlugs, hydrated, removeItem, clearWishlist } = useWishlist();
  const { addItem } = useCart();
  const [feedback, setFeedback] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const wishlistKey = [...productSlugs].sort().join(",");
  const [loadedWishlistKey, setLoadedWishlistKey] = useState("");
  const productsLoading = hydrated && productSlugs.length > 0 && loadedWishlistKey !== wishlistKey;

  useEffect(() => {
    let active = true;
    if (productSlugs.length === 0) {
      return () => { active = false; };
    }
    void fetch(`/api/catalog/products/by-slugs?slugs=${encodeURIComponent(productSlugs.join(","))}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { products?: Product[] };
        if (!response.ok) throw new Error("Unable to load current wishlist products.");
        if (active) {
          setProducts(result.products || []);
          setLoadedWishlistKey(wishlistKey);
        }
      })
      .catch(() => {
        if (active) {
          setProducts([]);
          setLoadedWishlistKey(wishlistKey);
        }
      })
    return () => { active = false; };
  }, [wishlistKey, productSlugs, hydrated]);

  const visibleProducts = useMemo(() => products, [products]);

  if (!hydrated) {
    return <p className="py-12 text-center text-sm text-muted" role="status">Loading wishlist...</p>;
  }

  if (productsLoading && productSlugs.length > 0) return <p className="py-12 text-center text-sm text-muted" role="status">Loading saved products...</p>;

  if (productSlugs.length === 0) {
    return (
      <section className="rounded-xl border border-sage-light bg-cream px-6 py-14 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-gold/40 bg-white text-4xl text-forest" aria-hidden="true">♡</div>
        <h1 className="mt-5 text-3xl font-bold text-forest">My Wishlist</h1>
        <p className="mt-3 text-sm text-muted">Your wishlist is empty.</p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center justify-center rounded-lg bg-forest px-6 text-sm font-bold text-white">
          Explore Products
        </Link>
      </section>
    );
  }

  return (
    <div>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">Saved Products</p>
          <h1 className="text-4xl font-bold text-forest">My Wishlist</h1>
        </div>
        <button type="button" onClick={() => { clearWishlist(); setFeedback("Wishlist cleared."); }} className="text-sm font-bold text-forest underline underline-offset-4">
          Clear Wishlist
        </button>
      </header>

      {feedback ? <p className="mb-4 text-sm font-semibold text-forest" role="status">{feedback}</p> : null}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visibleProducts.map((product) => {
          return (
            <article key={product.slug} className="overflow-hidden rounded-xl border border-sage-light bg-white shadow-[var(--shadow-sm)]">
              <Link href={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-cream">
                {product.images[0] ? <Image src={product.images[0]} alt={`${product.name} product`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" className="object-cover" /> : null}
              </Link>

              <div className="p-4">
                <h2 className="min-h-12 text-base font-bold text-charcoal">
                  <Link href={`/product/${product.slug}`} className="hover:text-forest">{product.name}</Link>
                </h2>

                {product.price !== undefined ? (
                  <p className="mt-3 text-lg font-bold text-forest">{formatPKR(product.price)}</p>
                ) : (
                  <p className="mt-3 text-sm font-semibold text-muted">Price unavailable</p>
                )}
                <p className="mt-1 text-xs text-muted">{product.stockLabel ?? "Stock status unavailable"}</p>

                <button
                  type="button"
                  disabled={product.inStock !== true}
                  onClick={() => {
                    if (addItem(product, 1)) setFeedback(`${product.name} added to cart.`);
                    else setFeedback("This product could not be added to the cart.");
                  }}
                  className="mt-4 h-11 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {product.inStock === true ? "Add to Cart" : "Cart unavailable"}
                </button>

                <button
                  type="button"
                  onClick={() => { removeItem(product.slug); setFeedback(`${product.name} removed from wishlist.`); }}
                  className="mt-2 h-10 w-full rounded-lg border border-sage text-sm font-bold text-forest"
                >
                  Remove from Wishlist
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {productSlugs.filter((slug) => !visibleProducts.some((product) => product.slug === slug)).length > 0 ? (
        <section className="mt-6 rounded-xl border border-sage-light bg-white p-5">
          <h2 className="text-base font-bold text-forest">Unavailable Saved Items</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {productSlugs.filter((slug) => !visibleProducts.some((product) => product.slug === slug)).map((slug) => (
              <li key={slug} className="flex items-center justify-between gap-3 rounded-lg bg-cream px-3 py-2 text-sm">
                <span className="truncate text-muted">{slug} is not an active product</span>
                <button type="button" onClick={() => removeItem(slug)} className="shrink-0 font-bold text-[var(--brand-danger)]">Remove</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link href="/shop" className="mt-8 inline-flex h-12 items-center justify-center rounded-lg border border-forest px-6 text-sm font-bold text-forest">
        Continue Shopping
      </Link>
    </div>
  );
}
