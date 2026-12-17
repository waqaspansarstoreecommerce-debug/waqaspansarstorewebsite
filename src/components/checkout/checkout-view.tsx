"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useCart } from "@/context/cart-context";
import { validateCheckout } from "@/validations/checkout";
import type { CheckoutFieldErrors } from "@/types/checkout";
import { useAuth } from "@/context/auth-context";
import type { CouponPreview } from "@/types/coupon";
import { useRouter } from "next/navigation";

const provinces = [
  "Sindh",
  "Punjab",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu and Kashmir",
];

function formatPKR(amount: number) {
  return `PKR ${amount.toLocaleString("en-PK")}`;
}

export function CheckoutView() {
  const { items, hydrated, clearCart } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const [catalogProducts, setCatalogProducts] = useState<Array<{ id: string; name: string; slug: string; price?: number; inStock?: boolean; images: string[]; categoryId?: string }>>([]);
  const [catalogError, setCatalogError] = useState("");
  const catalogKey = items.map((item) => `${item.productSlug}:${item.quantity}`).join("|");
  const [quote, setQuote] = useState<{ cartKey: string; subtotal: number; deliveryCharge: number; payableAmount: number } | null>(null);
  const [quoteError, setQuoteError] = useState<{ cartKey: string; message: string } | null>(null);
  const currentQuote = quote?.cartKey === catalogKey ? quote : null;
  const currentQuoteError = quoteError?.cartKey === catalogKey ? quoteError.message : "";
  const quoteStatus = items.length === 0
    ? "ready"
    : currentQuote
      ? "ready"
      : currentQuoteError
        ? "error"
        : "loading";
  const [loadedCatalogKey, setLoadedCatalogKey] = useState("");
  const catalogLoading = items.length > 0 && loadedCatalogKey !== catalogKey;
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [fields, setFields] = useState<CheckoutFieldErrors>({});

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [buildingNumber, setBuildingNumber] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");

  useEffect(() => {
    let active = true;
    if (items.length === 0) {
      return () => { active = false; };
    }
    void fetch(`/api/catalog/products/by-slugs?slugs=${encodeURIComponent(items.map((item) => item.productSlug).join(","))}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { products?: typeof catalogProducts };
        if (!response.ok) throw new Error("Unable to load current product details.");
        if (active) {
          setCatalogProducts(result.products || []);
          setLoadedCatalogKey(catalogKey);
          setCatalogError("");
        }
      })
      .catch(() => {
        if (active) {
          setCatalogProducts([]);
          setLoadedCatalogKey(catalogKey);
          setCatalogError("Current product details could not be loaded. Your cart remains saved.");
        }
      })
    return () => { active = false; };
  }, [items, catalogKey]);
  useEffect(() => {
    let active = true;
    if (items.length === 0) {
      return () => { active = false; };
    }

    void fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json() as {
          subtotal?: number;
          deliveryCharge?: number;
          payableAmount?: number;
          error?: string;
        };
        if (!response.ok || typeof result.subtotal !== "number" ||
          typeof result.deliveryCharge !== "number" || typeof result.payableAmount !== "number") {
          throw new Error(result.error || "Unable to verify current checkout pricing.");
        }
        if (active) {
          setQuote({
            cartKey: catalogKey,
            subtotal: result.subtotal,
            deliveryCharge: result.deliveryCharge,
            payableAmount: result.payableAmount,
          });
          setQuoteError(null);
        }
      })
      .catch((caught) => {
        if (active) {
          setQuoteError({
            cartKey: catalogKey,
            message: caught instanceof Error ? caught.message : "Unable to verify current checkout pricing.",
          });
        }
      });

    return () => { active = false; };
  }, [items, catalogKey]);
  const [couponCode, setCouponCode] = useState("");
  const [couponPreview, setCouponPreview] = useState<CouponPreview | null>(null);
  const [couponCartKey, setCouponCartKey] = useState("");
  const [couponStatus, setCouponStatus] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [submissionId] = useState(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`,
  );

  const lines = useMemo(
    () =>
      items
        .map((item) => ({ item, product: catalogProducts.find((product) => product.slug === item.productSlug) }))
        .filter((line) => line.product),
      [items, catalogProducts],
  );

  const hasUnavailablePrice = lines.some((line) => line.product?.price === undefined);
  const hasUnavailableStock = lines.some((line) => line.product?.inStock !== true);
  const hasMissingProduct = lines.length !== items.length;
  const activeCouponPreview = couponCartKey === catalogKey ? couponPreview : null;

  async function applyCoupon() {
    if (!couponCode.trim()) {
      setCouponStatus("Enter a coupon code.");
      return;
    }
    if (!user) {
      setCouponStatus("Please sign in to apply a coupon.");
      return;
    }

    setCouponLoading(true);
    setCouponStatus("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/coupons/preview", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode,
          items: lines.map((line) => ({ productSlug: line.item.productSlug, quantity: line.item.quantity })),
        }),
      });
      const result = await response.json() as { success?: boolean; preview?: CouponPreview; error?: string };
      if (!response.ok || !result.preview) throw new Error(result.error || "Unable to apply coupon.");
      setCouponPreview(result.preview);
      setCouponCartKey(catalogKey);
      setCouponCode(result.preview.code);
      setCouponStatus("Coupon applied.");
    } catch (caught) {
      setCouponPreview(null);
      setCouponStatus(caught instanceof Error ? caught.message : "Unable to apply coupon.");
    } finally {
      setCouponLoading(false);
    }
  }

  function removeCoupon() {
    setCouponPreview(null);
    setCouponCartKey("");
    setCouponCode("");
    setCouponStatus("Coupon removed.");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      setStatus("error");
      setStatusMessage("Please sign in before placing a COD order.");
      router.push("/login?returnTo=%2Fcheckout");
      return;
    }
    if (status === "loading") return;
    setStatus("loading");
    setStatusMessage("");

    const validation = validateCheckout(
      { fullName, email, phone, whatsapp: whatsapp || undefined },
      { province, city, area, streetAddress, buildingNumber: buildingNumber || undefined, deliveryInstructions: deliveryInstructions || undefined },
      lines.map((line) => ({ productSlug: line.item.productSlug, quantity: line.item.quantity })),
    );

    if (!validation.success) {
      setStatus("error");
      setFields(validation.fields ?? {});
      setStatusMessage("Please correct the highlighted fields.");
      return;
    }

    if (hasUnavailablePrice) {
      setStatus("error");
      setFields({ items: ["One or more cart items have unavailable prices. Order placement is disabled."] });
      setStatusMessage("Order placement is unavailable until product prices are configured.");
      return;
    }

    if (hasUnavailableStock) {
      setStatus("error");
      setFields({ items: ["One or more cart items do not have confirmed availability."] });
      setStatusMessage("Order placement is unavailable until product availability is confirmed.");
      return;
    }

    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          customer: { fullName, email, phone, whatsapp: whatsapp || undefined },
          address: { province, city, area, streetAddress, buildingNumber: buildingNumber || undefined, deliveryInstructions: deliveryInstructions || undefined },
          items: lines.map((line) => ({ productSlug: line.item.productSlug, quantity: line.item.quantity })),
          couponCode: activeCouponPreview ? activeCouponPreview.code : undefined,
          paymentMethod: "cod",
          submissionId,
        }),
      });

      const result = await response.json() as { success?: boolean; message?: string; error?: string; confirmationUrl?: string };

      if (!response.ok) {
        setStatus("error");
        setStatusMessage(result.error ?? "Order creation is not connected.");
        return;
      }

      clearCart();
      router.push(result.confirmationUrl || "/account/orders");
    } catch {
      setStatus("error");
      setStatusMessage("Unable to prepare the order. Please try again.");
    }
  }

  if (!hydrated) {
    return <p className="py-12 text-center text-sm text-muted" role="status">Loading checkout...</p>;
  }

  if (catalogLoading) return <p className="py-12 text-center text-sm text-muted" role="status">Checking active products...</p>;

  if (items.length > 0 && lines.length === 0) {
    return <section className="rounded-xl border border-sage-light bg-cream px-6 py-14 text-center"><h1 className="text-3xl font-bold text-forest">Checkout unavailable</h1><p className="mt-3 text-sm text-muted">{catalogError || "The saved cart products are no longer active or could not be verified. Your cart has been preserved."}</p><Link href="/cart" className="mt-6 inline-flex h-12 items-center justify-center rounded-lg bg-forest px-6 text-sm font-bold text-white">Review Cart</Link></section>;
  }

  if (items.length === 0) {
    return (
      <section className="rounded-xl border border-sage-light bg-cream px-6 py-14 text-center">
        <h1 className="text-3xl font-bold text-forest">Checkout</h1>
        <p className="mt-3 text-sm text-muted">Your cart is empty. Add products before starting checkout.</p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center justify-center rounded-lg bg-forest px-6 text-sm font-bold text-white">
          Continue Shopping
        </Link>
      </section>
    );
  }

  const inputClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm text-charcoal placeholder:text-muted";

  return (
    <div>
      <header className="mb-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">Delivery Details</p>
        <h1 className="text-4xl font-bold text-forest">Checkout</h1>
      </header>

      <form onSubmit={handleSubmit} noValidate className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <section className="rounded-xl border border-sage-light bg-white p-5 sm:p-7" aria-labelledby="customer-info-title">
            <h2 id="customer-info-title" className="text-xl font-bold text-forest">Customer Information</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="full-name" className="mb-2 block text-sm font-semibold">Full Name *</label>
                <input id="full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} autoComplete="name" />
                {fields.fullName ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.fullName[0]}</p> : null}
              </div>
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold">Email Address <span className="text-muted">(optional)</span></label>
                <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} autoComplete="email" />
                {fields.email ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.email[0]}</p> : null}
              </div>
              <div>
                <label htmlFor="phone" className="mb-2 block text-sm font-semibold">Phone Number *</label>
                <input id="phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} placeholder="03XX XXX XXXX" autoComplete="tel" />
                {fields.phone ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.phone[0]}</p> : null}
              </div>
              <div>
                <label htmlFor="whatsapp" className="mb-2 block text-sm font-semibold">WhatsApp Number <span className="text-muted">(optional)</span></label>
                <input id="whatsapp" type="tel" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} className={inputClass} placeholder="03XX XXX XXXX" autoComplete="tel" />
                {fields.whatsapp ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.whatsapp[0]}</p> : null}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-sage-light bg-white p-5 sm:p-7" aria-labelledby="delivery-info-title">
            <h2 id="delivery-info-title" className="text-xl font-bold text-forest">Delivery Address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="province" className="mb-2 block text-sm font-semibold">Province *</label>
                <select id="province" value={province} onChange={(event) => setProvince(event.target.value)} className={inputClass}>
                  <option value="">Select province</option>
                  {provinces.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                {fields.province ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.province[0]}</p> : null}
              </div>
              <div>
                <label htmlFor="city" className="mb-2 block text-sm font-semibold">City *</label>
                <input id="city" value={city} onChange={(event) => setCity(event.target.value)} className={inputClass} autoComplete="address-level2" />
                {fields.city ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.city[0]}</p> : null}
              </div>
              <div>
                <label htmlFor="area" className="mb-2 block text-sm font-semibold">Area / Locality *</label>
                <input id="area" value={area} onChange={(event) => setArea(event.target.value)} className={inputClass} />
                {fields.area ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.area[0]}</p> : null}
              </div>
              <div>
                <label htmlFor="building" className="mb-2 block text-sm font-semibold">House / Shop / Building <span className="text-muted">(optional)</span></label>
                <input id="building" value={buildingNumber} onChange={(event) => setBuildingNumber(event.target.value)} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="street-address" className="mb-2 block text-sm font-semibold">Street Address *</label>
                <input id="street-address" value={streetAddress} onChange={(event) => setStreetAddress(event.target.value)} className={inputClass} autoComplete="street-address" />
                {fields.streetAddress ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.streetAddress[0]}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="delivery-instructions" className="mb-2 block text-sm font-semibold">Delivery Instructions <span className="text-muted">(optional)</span></label>
                <textarea id="delivery-instructions" value={deliveryInstructions} onChange={(event) => setDeliveryInstructions(event.target.value)} maxLength={500} className="min-h-24 w-full rounded-lg border border-sage bg-white px-4 py-3 text-sm" />
              </div>
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-xl border border-sage-light bg-cream p-5" aria-labelledby="order-summary-title">
          <h2 id="order-summary-title" className="text-xl font-bold text-forest">Order Summary</h2>
          <div className="mt-4 grid gap-4">
            {lines.map(({ item, product }) => (
              <article key={item.productSlug} className="flex gap-3 border-b border-sage-light pb-4 last:border-b-0">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white">
                  {product?.images[0] ? <Image src={product.images[0]} alt={`${product.name} product`} fill sizes="64px" className="object-cover" /> : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-charcoal">{product?.name}</p>
                  <p className="mt-1 text-xs text-muted">Quantity: {item.quantity}</p>
                  {product?.price !== undefined ? <p className="mt-1 text-sm font-semibold text-forest">{formatPKR(product.price * item.quantity)}</p> : <p className="mt-1 text-sm text-muted">Price unavailable</p>}
                </div>
              </article>
            ))}
          </div>

          <div className="mt-4 border-t border-sage-light pt-4">
            <label htmlFor="coupon-code" className="text-sm font-semibold">Coupon Code</label>
            <div className="mt-2 flex gap-2">
              <input id="coupon-code" value={couponCode} onChange={(event) => setCouponCode(event.target.value)} disabled={Boolean(activeCouponPreview)} className="h-11 min-w-0 flex-1 rounded-lg border border-sage bg-white px-3 text-sm uppercase" placeholder="Enter code" />
              {activeCouponPreview ? (
                <button type="button" onClick={removeCoupon} className="h-11 rounded-lg border border-sage px-3 text-sm font-bold text-forest">Remove</button>
              ) : (
                <button type="button" onClick={() => void applyCoupon()} disabled={couponLoading} className="h-11 rounded-lg bg-forest px-3 text-sm font-bold text-white disabled:opacity-50">{couponLoading ? "Checking..." : "Apply"}</button>
              )}
            </div>
            {couponStatus ? <p className="mt-2 text-xs text-muted" role="status">{couponStatus}</p> : null}
          </div>

          {hasUnavailablePrice || hasMissingProduct ? (
            <p className="mt-4 rounded-lg border border-gold/40 bg-white px-3 py-3 text-xs leading-5 text-muted">No order total can be displayed because one or more cart items have unavailable prices.</p>
          ) : quoteStatus === "loading" ? (
            <p className="mt-4 text-sm text-muted" role="status">Verifying current prices and delivery charges...</p>
          ) : quoteStatus === "error" || !currentQuote ? (
            <p className="mt-4 rounded-lg border border-[var(--brand-danger)]/30 bg-white px-3 py-3 text-xs leading-5 text-[var(--brand-danger)]" role="alert">{currentQuoteError || "Checkout pricing is temporarily unavailable."}</p>
          ) : (
            <div className="mt-4 grid gap-2 border-t border-sage-light pt-4 text-sm">
              <div className="flex items-center justify-between"><span>Subtotal</span><span>{formatPKR(activeCouponPreview?.subtotal ?? currentQuote.subtotal)}</span></div>
              <div className="flex items-center justify-between text-forest"><span>Discount{activeCouponPreview ? ` (${activeCouponPreview.code})` : ""}</span><strong>{activeCouponPreview ? `-${formatPKR(activeCouponPreview.discountAmount)}` : formatPKR(0)}</strong></div>
              <div className="flex items-center justify-between"><span>Delivery Charges</span><span>{formatPKR(activeCouponPreview?.deliveryCharge ?? currentQuote.deliveryCharge)}</span></div>
              <div className="flex items-center justify-between border-t border-sage-light pt-3"><span className="font-semibold">Final Payable Total</span><strong className="text-xl text-forest">{formatPKR(activeCouponPreview?.payableAmount ?? currentQuote.payableAmount)}</strong></div>
            </div>
          )}

          {fields.items ? <p className="mt-3 text-xs text-[var(--brand-danger)]">{fields.items[0]}</p> : null}

          <button type="submit" disabled={status === "loading" || quoteStatus !== "ready" || !currentQuote || hasMissingProduct || hasUnavailablePrice || hasUnavailableStock} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
            {status === "loading" ? "Checking..." : "Place Order"}
          </button>

          <p role="status" aria-live="polite" className={`mt-3 min-h-6 text-xs leading-5 ${status === "error" ? "text-[var(--brand-danger)]" : "text-muted"}`}>{statusMessage}</p>

          <p className="mt-2 text-xs leading-5 text-muted">Payment Method: <strong>Cash on Delivery (COD)</strong></p>
          <p className="mt-1 text-xs leading-5 text-muted">Pay in cash when your order is delivered.</p>
        </aside>
      </form>
    </div>
  );
}
