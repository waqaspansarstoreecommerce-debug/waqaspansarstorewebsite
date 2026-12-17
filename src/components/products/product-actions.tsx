"use client";

import { useState } from "react";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";

import type { Product } from "@/types/product";

interface ProductActionsProps {
  product: Product;
  onToggleWishlist?: (product: Product) => void;
}

export function ProductActions({
  product,
}: Readonly<ProductActionsProps>) {
  const { addItem } = useCart();
  const { isInWishlist, toggleItem } = useWishlist();
  const [feedback, setFeedback] = useState("");
  const purchaseUnavailable = product.inStock !== true;
  const wished = isInWishlist(product.slug);

  function handleAdd() {
    if (purchaseUnavailable) return;

    if (addItem(product, 1)) {
      setFeedback(`${product.name} added to cart.`);
    } else {
      setFeedback("This product could not be added to the cart.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          const isAdded = toggleItem(product);
          setFeedback(isAdded ? `${product.name} added to wishlist.` : `${product.name} removed from wishlist.`);
        }}
        aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        aria-pressed={wished}
        className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full border border-sage-light bg-white text-forest shadow-sm"
      >
        {wished ? "★" : "☆"}
      </button>

      <button
        type="button"
        disabled={purchaseUnavailable}
        onClick={handleAdd}
        className="h-11 w-full rounded-lg bg-forest text-sm font-bold text-white transition-colors hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
      >
        {purchaseUnavailable ? "Cart unavailable" : "Add to Cart"}
      </button>

      <span className="sr-only" role="status" aria-live="polite">
        {feedback}
      </span>
    </>
  );
}
