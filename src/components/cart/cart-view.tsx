"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Product } from "@/types/product";
import { useCart } from "@/context/cart-context";

function formatPKR(amount: number) {
  return `PKR ${amount.toLocaleString("en-PK")}`;
}

export function CartView() {
  const {
    items,
    hydrated,
    increaseItem,
    decreaseItem,
    setItemQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const router = useRouter();
  const [feedback, setFeedback] = useState("");
  const [checkoutNavigating, setCheckoutNavigating] = useState(false);
  const [productLoadError, setProductLoadError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const cartKey = items.map((item) => `${item.productSlug}:${item.quantity}`).join("|");
  const [loadedCartKey, setLoadedCartKey] = useState("");
  const productsLoading = hydrated && items.length > 0 && loadedCartKey !== cartKey;

  useEffect(() => {
    let active = true;
    if (!hydrated || items.length === 0) {
      return () => { active = false; };
    }

    void fetch(`/api/catalog/products/by-slugs?slugs=${encodeURIComponent(items.map((item) => item.productSlug).join(","))}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { products?: Product[] };
        if (!response.ok) throw new Error("Unable to load current product details.");
        if (active) {
          setProducts(result.products || []);
          setLoadedCartKey(cartKey);
          setProductLoadError("");
        }
      })
      .catch(() => {
        if (active) {
          setProducts([]);
          setLoadedCartKey(cartKey);
          setProductLoadError("Product details are temporarily unavailable. Your cart is preserved; try again shortly.");
        }
      })
    return () => { active = false; };
  }, [hydrated, cartKey, items]);

  const lines = useMemo(
    () => items.map((item) => ({
      item,
      product: products.find((product) => product.slug === item.productSlug),
    })),
    [items, products],
  );

  const hasUnavailablePrice = lines.some((line) => (line.item.variantPrice ?? line.product?.price) === undefined);
  const hasUnavailableStock = lines.some((line) => line.product?.inStock !== true);
  const hasInvalidQuantity = items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99);
  const total = lines.reduce((sum, line) => {
    const price = line.item.variantPrice ?? line.product?.price;
    return price === undefined ? sum : sum + price * line.item.quantity;
  }, 0);
  const checkoutBlocked = productsLoading || items.length === 0 || lines.length !== items.length ||
    hasUnavailablePrice || hasUnavailableStock || hasInvalidQuantity;

  function proceedToCheckout() {
    if (checkoutBlocked || checkoutNavigating) return;
    setCheckoutNavigating(true);
    setFeedback("");
    try {
      router.push("/checkout");
    } catch {
      setCheckoutNavigating(false);
      setFeedback("Unable to open checkout. Please try again.");
    }
  }

  if (!hydrated) return <p className="py-12 text-center text-sm text-muted" role="status">Loading cart...</p>;

  if (productsLoading && items.length > 0) return <p className="py-12 text-center text-sm text-muted" role="status">Loading current product details...</p>;

  if (lines.length === 0) {
    return (
      <section className="rounded-xl border border-sage-light bg-cream px-6 py-14 text-center">
        <h1 className="text-3xl font-bold text-forest">Shopping Cart</h1>
        <p className="mt-3 text-sm text-muted">Your cart is empty.</p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center justify-center rounded-lg bg-forest px-6 text-sm font-bold text-white">
          Continue Shopping
        </Link>
      </section>
    );
  }

  return (
    <div>
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">Your Selection</p>
          <h1 className="text-4xl font-bold text-forest">Shopping Cart</h1>
        </div>
        <button type="button" onClick={() => { clearCart(); setFeedback("Cart cleared."); }} className="text-sm font-bold text-forest underline underline-offset-4">
          Clear Cart
        </button>
      </header>

      {feedback ? <p className="mb-4 text-sm font-semibold text-forest" role="status">{feedback}</p> : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4">
          {lines.map(({ item, product }) => {
            if (!product) return (
              <article key={`${item.productSlug}-${item.variantName ?? ''}`} className="rounded-xl border border-sage-light bg-white p-4">
                <p className="font-bold text-forest">{productLoadError ? "Product details unavailable" : "Product unavailable"}</p>
                <p className="mt-1 text-xs text-muted">{productLoadError || `${item.productSlug} is not currently an active product.`}</p>
                <button type="button" onClick={() => removeItem(item.productSlug, item.variantName)} className="mt-2 text-sm font-bold text-[var(--brand-danger)]">Remove from cart</button>
              </article>
            );

            return (
              <article key={`${item.productSlug}-${item.variantName ?? ''}`} className="grid gap-4 rounded-xl border border-sage-light bg-white p-4 sm:grid-cols-[120px_1fr]">
                <div className="relative aspect-square overflow-hidden rounded-lg bg-cream">
                  {product.images[0] ? <Image src={product.images[0]} alt={`${product.name} product`} fill sizes="120px" className="object-cover" /> : null}
                </div>

                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link href={`/product/${product.slug}`} className="text-lg font-bold text-forest hover:underline">{product.name}</Link>
                      {product.price !== undefined ? (
                        <p className="mt-1 text-sm font-semibold text-charcoal">{formatPKR(item.variantPrice ?? product.price)}{item.variantName ? ` (${item.variantName})` : ''} each</p>
                      ) : (
                        <p className="mt-1 text-sm font-semibold text-muted">Price unavailable</p>
                      )}
                    </div>
                    <button type="button" onClick={() => { removeItem(item.productSlug, item.variantName); setFeedback(`${product.name} removed.`); }} className="text-sm font-semibold text-[var(--brand-danger)]" aria-label={`Remove ${product.name}`}>
                      Remove
                    </button>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex h-11 items-center rounded-lg border border-sage">
                      <button type="button" onClick={() => decreaseItem(item.productSlug, item.variantName)} disabled={item.quantity <= 1} aria-label={`Decrease ${product.name} quantity`} className="h-full w-11 disabled:opacity-40">−</button>
                      <input
                        aria-label={`${product.name} quantity`}
                        type="number"
                        min={1}
                        max={99}
                        value={item.quantity}
                        onChange={(event) => setItemQuantity(item.productSlug, Number(event.target.value), item.variantName)}
                        className="h-full w-14 border-x border-sage text-center text-sm font-bold"
                      />
                      <button type="button" onClick={() => increaseItem(item.productSlug, item.variantName)} disabled={item.quantity >= 99} aria-label={`Increase ${product.name} quantity`} className="h-full w-11 disabled:opacity-40">+</button>
                    </div>

                    <p className="text-sm font-bold text-forest">
                      {product.price !== undefined ? `Subtotal: ${formatPKR((item.variantPrice ?? product.price) * item.quantity)}` : "Subtotal unavailable"}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="h-fit rounded-xl border border-sage-light bg-cream p-5">
          <h2 className="text-xl font-bold text-forest">Cart Summary</h2>
          {hasUnavailablePrice ? (
            <p className="mt-4 text-sm leading-6 text-muted">A total cannot be displayed because one or more items have unavailable prices.</p>
          ) : (
            <div className="mt-4 flex items-center justify-between border-t border-sage-light pt-4">
              <span className="text-sm font-semibold text-charcoal">Total</span>
              <span className="text-xl font-bold text-forest">{formatPKR(total)}</span>
            </div>
          )}

          {hasUnavailableStock ? <p className="mt-3 text-xs text-muted">Checkout is unavailable while cart items have unconfirmed stock status.</p> : null}

          <button type="button" onClick={proceedToCheckout} disabled={checkoutBlocked || checkoutNavigating} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
            {checkoutNavigating ? "Opening Checkout..." : "Proceed to Checkout"}
          </button>
          {checkoutNavigating ? <p className="mt-2 text-xs text-muted" role="status">Opening checkout...</p> : null}
          {lines.length !== items.length ? <p className="mt-2 text-xs text-[var(--brand-danger)]" role="alert">Remove unavailable products before checkout.</p> : null}
          {hasInvalidQuantity ? <p className="mt-2 text-xs text-[var(--brand-danger)]" role="alert">Cart quantities must be whole numbers from 1 to 99.</p> : null}
          {feedback ? <p className="mt-2 text-xs text-[var(--brand-danger)]" role="alert">{feedback}</p> : null}
          <Link href="/shop" className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-lg border border-forest text-sm font-bold text-forest">
            Continue Shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
