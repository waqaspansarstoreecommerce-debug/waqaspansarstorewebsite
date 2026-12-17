"use client";

import { useState } from "react";
import type { Product } from "@/types/product";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";

export function ProductPurchase({ product }: Readonly<{ product: Product }>) {
  const [quantity, setQuantity] = useState(1);
  const [feedback, setFeedback] = useState("");
  const { addItem } = useCart();
  const { isInWishlist, toggleItem } = useWishlist();
  const wished = isInWishlist(product.slug);
  const purchaseUnavailable = product.inStock !== true || product.price === undefined;

  function updateQuantity(next: number) {
    if (!Number.isInteger(next) || next < 1) return;
    setQuantity(Math.min(next, 99));
  }

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-charcoal">Quantity</span>
        <div className="inline-flex h-11 items-center rounded-lg border border-sage bg-white">
          <button type="button" onClick={() => updateQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Decrease quantity" className="h-full w-11 disabled:opacity-40">−</button>
          <output className="grid h-full w-12 place-items-center border-x border-sage text-sm font-bold text-charcoal" aria-live="polite">{quantity}</output>
          <button type="button" onClick={() => updateQuantity(quantity + 1)} disabled={quantity >= 99} aria-label="Increase quantity" className="h-full w-11 disabled:opacity-40">+</button>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
        <button
          type="button"
          disabled={purchaseUnavailable}
          onClick={() => {
            if (addItem(product, quantity)) {
              setFeedback(`${quantity} × ${product.name} added to cart.`);
            } else {
              setFeedback("This product could not be added to the cart.");
            }
          }}
          className="h-12 rounded-lg bg-forest px-6 text-sm font-bold text-white hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {purchaseUnavailable ? "Cart unavailable" : "Add to Cart"}
        </button>
        <button
          type="button"
          onClick={() => {
            const isAdded = toggleItem(product);
            setFeedback(isAdded ? `${product.name} added to wishlist.` : `${product.name} removed from wishlist.`);
          }}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={wished}
          className="h-12 rounded-lg border border-sage px-5 text-sm font-bold text-forest"
        >
          {wished ? "★ In Wishlist" : "☆ Wishlist"}
        </button>
      </div>

      {feedback ? <p className="mt-3 text-sm font-semibold text-forest" role="status">{feedback}</p> : null}

      {purchaseUnavailable ? (
        <p className="mt-3 text-xs text-muted">
          Cart and stock functionality is not configured yet. No purchase or availability claim is shown.
        </p>
      ) : null}
    </div>
  );
}
