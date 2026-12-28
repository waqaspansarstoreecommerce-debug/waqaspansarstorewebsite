"use client";

import { useState } from "react";
import type { Product } from "@/types/product";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";

const WHATSAPP_NUMBER = "923257018470";

export function ProductPurchase({ product }: Readonly<{ product: Product }>) {
  const [quantity, setQuantity] = useState(1);
  const [selectedWeight, setSelectedWeight] = useState<string>("");
  const [feedback, setFeedback] = useState("");
  const { addItem } = useCart();
  const { isInWishlist, toggleItem } = useWishlist();
  const wished = isInWishlist(product.slug);
  const variants = product.variants ?? [];
  const variant = variants.find((entry) => entry.name === selectedWeight);
  const selectedPrice = variant?.price ?? product.price;
  const purchaseUnavailable = product.inStock !== true || product.price === undefined;
  const weightRequired = variants.length > 0 && !variant;

  function updateQuantity(next: number) {
    if (!Number.isInteger(next) || next < 1) return;
    setQuantity(Math.min(next, 99));
  }

  function orderOnWhatsApp() {
    if (weightRequired) {
      setFeedback("Pehle weight select karein, phir WhatsApp par order karein.");
      return;
    }
    const pageLink = `https://www.waqaspansar.store/product/${product.slug}`;
    const lines = [
      "Assalam-o-Alaikum, mujhe ye product order karna hai:",
      "",
      `Product: ${product.name}`,
      variant ? `Weight: ${variant.name}` : null,
      selectedPrice !== undefined ? `Price: Rs. ${selectedPrice.toLocaleString("en-PK")}` : null,
      `Quantity: ${quantity}`,
      `Link: ${pageLink}`,
    ].filter(Boolean);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="mt-6">
      {variants.length > 0 ? (
        <div>
          <span className="text-sm font-semibold text-charcoal">Weight select karein</span>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Select weight">
            {variants.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="radio"
                aria-checked={selectedWeight === entry.name}
                onClick={() => { setSelectedWeight(entry.name); setFeedback(""); }}
                className={`h-11 rounded-lg border px-4 text-sm font-bold transition ${selectedWeight === entry.name ? "border-forest bg-forest text-white" : "border-sage bg-white text-forest hover:border-forest"}`}
              >
                {entry.name}
                {entry.price !== undefined ? <span className="ml-2 font-semibold opacity-80">Rs. {entry.price.toLocaleString("en-PK")}</span> : null}
              </button>
            ))}
          </div>
          {variant && selectedPrice !== undefined ? (
            <p className="mt-2 text-sm font-semibold text-forest">{variant.name} ki price: Rs. {selectedPrice.toLocaleString("en-PK")}</p>
          ) : (
            <p className="mt-2 text-xs text-muted">Add to Cart aur WhatsApp order ke liye pehle weight choose karein.</p>
          )}
        </div>
      ) : null}

      <div className="mt-5 flex items-center gap-3">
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
          disabled={purchaseUnavailable || weightRequired}
          onClick={() => {
            if (addItem(product, quantity, variant ? { name: variant.name, price: variant.price } : undefined)) {
              setFeedback(`${quantity} × ${product.name}${variant ? ` (${variant.name})` : ""} added to cart.`);
            } else {
              setFeedback("This product could not be added to the cart.");
            }
          }}
          className="h-12 rounded-lg bg-forest px-6 text-sm font-bold text-white hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {purchaseUnavailable ? "Cart unavailable" : weightRequired ? "Pehle Weight Select Karein" : "Add to Cart"}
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

      <button
        type="button"
        onClick={orderOnWhatsApp}
        className="mt-3 h-12 w-full rounded-lg bg-[#25D366] px-6 text-sm font-bold text-white hover:brightness-95"
      >
        Order on WhatsApp
      </button>

      {feedback ? <p className="mt-3 text-sm font-semibold text-forest" role="status">{feedback}</p> : null}
    </div>
  );
}
