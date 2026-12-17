"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { validateCoupon } from "@/validations/coupon";

interface CouponFormProps { couponId?: string }

export function AdminCouponForm({ couponId }: CouponFormProps) {
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("");
  const [minimumOrderAmount, setMinimumOrderAmount] = useState("0");
  const [maximumDiscountAmount, setMaximumDiscountAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perCustomerUsageLimit, setPerCustomerUsageLimit] = useState("");
  const [status, setStatus] = useState<"draft" | "active" | "inactive" | "expired">("draft");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(Boolean(couponId));
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState("");
  const [catalogProducts, setCatalogProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [catalogCategories, setCatalogCategories] = useState<Array<{ id: string; name: string }>>([]);

  async function getToken() { const user = firebaseAuth.currentUser; if (!user) throw new Error("Administrator authentication is required."); return user.getIdToken(); }

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        const token = await getToken();
        const headers = { Authorization: `Bearer ${token}` };
        const [productsResponse, categoriesResponse] = await Promise.all([
          fetch("/api/admin/products?limit=100&status=all", { headers, cache: "no-store" }),
          fetch("/api/admin/categories", { headers, cache: "no-store" }),
        ]);
        const [productsResult, categoriesResult] = await Promise.all([
          productsResponse.json() as Promise<{ products?: Array<{ id: string; name: string }> }>,
          categoriesResponse.json() as Promise<{ categories?: Array<{ id: string; name: string }> }>,
        ]);
        if (active) {
          setCatalogProducts(productsResult.products || []);
          setCatalogCategories(categoriesResult.categories || []);
        }
      } catch {
        if (active) {
          setCatalogProducts([]);
          setCatalogCategories([]);
        }
      }
    }
    void loadCatalog();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!couponId) return;
    let active = true;
    async function load() {
      try {
        const token = await getToken();
        const response = await fetch(`/api/admin/coupons/${couponId}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const result = await response.json() as { coupon?: Record<string, unknown>; error?: string };
        if (!response.ok || !result.coupon) throw new Error(result.error || "Unable to load coupon.");
        if (!active) return;
        const coupon = result.coupon;
        setCode(String(coupon.code || "")); setDiscountType(coupon.discountType === "fixed" ? "fixed" : "percentage"); setDiscountValue(String(coupon.discountValue ?? "")); setMinimumOrderAmount(String(coupon.minimumOrderAmount ?? 0)); setMaximumDiscountAmount(coupon.maximumDiscountAmount === null ? "" : String(coupon.maximumDiscountAmount ?? ""));
        setStartDate(typeof coupon.startDate === "string" ? coupon.startDate.slice(0, 16) : ""); setExpiryDate(typeof coupon.expiryDate === "string" ? coupon.expiryDate.slice(0, 16) : ""); setUsageLimit(coupon.usageLimit === null ? "" : String(coupon.usageLimit ?? "")); setPerCustomerUsageLimit(coupon.perCustomerUsageLimit === null ? "" : String(coupon.perCustomerUsageLimit ?? "")); setStatus(["draft", "active", "inactive", "expired"].includes(String(coupon.status)) ? coupon.status as "draft" | "active" | "inactive" | "expired" : "draft"); setProductIds(Array.isArray(coupon.applicableProductIds) ? coupon.applicableProductIds as string[] : []); setCategoryIds(Array.isArray(coupon.applicableCategoryIds) ? coupon.applicableCategoryIds as string[] : []);
      } catch (caught) { if (active) setError(caught instanceof Error ? caught.message : "Unable to load coupon."); } finally { if (active) setLoading(false); }
    }
    void load(); return () => { active = false; };
  }, [couponId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError(""); setFields({}); setMessage("");
    const payload = {
      code,
      discountType,
      discountValue: Number(discountValue),
      minimumOrderAmount: Number(minimumOrderAmount),
      maximumDiscountAmount: discountType === "percentage" && maximumDiscountAmount.trim() ? Number(maximumDiscountAmount) : null,
      startDate,
      expiryDate,
      usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
      perCustomerUsageLimit: perCustomerUsageLimit.trim() ? Number(perCustomerUsageLimit) : null,
      status,
      applicableProductIds: productIds,
      applicableCategoryIds: categoryIds,
    };
    const validation = validateCoupon(payload);
    if (!validation.success) {
      setFields(validation.fields);
      setError("Please correct the highlighted coupon fields.");
      return;
    }

    submitting.current = true;
    setSaving(true);
    try {
      const token = await getToken();
      const response = await fetch(couponId ? `/api/admin/coupons/${couponId}` : "/api/admin/coupons", { method: couponId ? "PUT" : "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { success?: boolean; error?: string; fields?: Record<string, string[]>; message?: string };
      if (!response.ok || !result.success) { if (result.fields) setFields(result.fields); throw new Error(result.error || "Unable to save coupon."); }
      setMessage(result.message || "Coupon saved successfully.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save coupon."); } finally { submitting.current = false; setSaving(false); }
  }

  const inputClass = "h-11 w-full rounded-lg border border-sage bg-white px-3 text-sm";
  const fieldError = (field: string) => fields[field]?.[0];
  if (loading) return <p className="text-sm text-muted" role="status">Loading coupon...</p>;

  return <div>
    <Link href="/admin/coupons" className="text-sm font-bold text-forest">&larr; Back to Coupons</Link>
    <header className="mt-4"><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Promotions</p><h1 className="mt-2 text-3xl font-bold text-forest">{couponId ? "Edit Coupon" : "Create Coupon"}</h1></header>
    {message ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-forest" role="status">{message}</p> : null}{error ? <p className="mt-4 rounded-lg border border-sage-light bg-white p-4 text-sm text-[var(--brand-danger)]" role="alert">{error}</p> : null}
    <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Coupon Configuration</h2><div className="mt-4 grid gap-4">
        <label className="text-sm font-semibold">Coupon Code<input required aria-invalid={Boolean(fieldError("code"))} className={`${inputClass} mt-2`} value={code} onChange={(event) => setCode(event.target.value)} disabled={Boolean(couponId)} />{fieldError("code") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("code")}</span> : null}</label>
        <label className="text-sm font-semibold">Discount Type<select required aria-invalid={Boolean(fieldError("discountType"))} className={`${inputClass} mt-2`} value={discountType} onChange={(event) => setDiscountType(event.target.value as "percentage" | "fixed") }><option value="percentage">Percentage</option><option value="fixed">Fixed Amount</option></select>{fieldError("discountType") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("discountType")}</span> : null}</label>
        <label className="text-sm font-semibold">Discount Value<input required type="number" min="0.01" max={discountType === "percentage" ? 100 : undefined} step="0.01" aria-invalid={Boolean(fieldError("discountValue"))} className={`${inputClass} mt-2`} value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} />{fieldError("discountValue") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("discountValue")}</span> : null}</label>
        <label className="text-sm font-semibold">Minimum Order Amount<input type="number" min="0" step="0.01" aria-invalid={Boolean(fieldError("minimumOrderAmount"))} className={`${inputClass} mt-2`} value={minimumOrderAmount} onChange={(event) => setMinimumOrderAmount(event.target.value)} />{fieldError("minimumOrderAmount") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("minimumOrderAmount")}</span> : null}</label>
        {discountType === "percentage" ? <label className="text-sm font-semibold">Maximum Discount Amount (optional)<input type="number" min="0.01" step="0.01" aria-invalid={Boolean(fieldError("maximumDiscountAmount"))} className={`${inputClass} mt-2`} value={maximumDiscountAmount} onChange={(event) => setMaximumDiscountAmount(event.target.value)} />{fieldError("maximumDiscountAmount") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("maximumDiscountAmount")}</span> : null}</label> : null}
      </div></section>
      <section className="rounded-xl border border-sage-light bg-white p-5"><h2 className="text-lg font-bold text-forest">Lifecycle and Limits</h2><div className="mt-4 grid gap-4"><label className="text-sm font-semibold">Status<select required aria-invalid={Boolean(fieldError("status"))} className={`${inputClass} mt-2`} value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="draft">Draft</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select>{fieldError("status") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("status")}</span> : null}</label><label className="text-sm font-semibold">Start Date<input required type="datetime-local" aria-invalid={Boolean(fieldError("startDate"))} className={`${inputClass} mt-2`} value={startDate} onChange={(event) => setStartDate(event.target.value)} />{fieldError("startDate") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("startDate")}</span> : null}</label><label className="text-sm font-semibold">Expiry Date<input required type="datetime-local" aria-invalid={Boolean(fieldError("expiryDate"))} className={`${inputClass} mt-2`} value={expiryDate} onChange={(event) => setExpiryDate(event.target.value)} />{fieldError("expiryDate") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("expiryDate")}</span> : null}</label><label className="text-sm font-semibold">Global Usage Limit (optional)<input type="number" min="1" step="1" aria-invalid={Boolean(fieldError("usageLimit"))} className={`${inputClass} mt-2`} value={usageLimit} onChange={(event) => setUsageLimit(event.target.value)} />{fieldError("usageLimit") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("usageLimit")}</span> : null}</label><label className="text-sm font-semibold">Per-Customer Usage Limit (optional)<input type="number" min="1" step="1" aria-invalid={Boolean(fieldError("perCustomerUsageLimit"))} className={`${inputClass} mt-2`} value={perCustomerUsageLimit} onChange={(event) => setPerCustomerUsageLimit(event.target.value)} />{fieldError("perCustomerUsageLimit") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("perCustomerUsageLimit")}</span> : null}</label></div></section>
      <section className="rounded-xl border border-sage-light bg-white p-5 lg:col-span-2"><h2 className="text-lg font-bold text-forest">Applicability</h2><div className="mt-4 grid gap-5 md:grid-cols-2"><div><p className="text-sm font-semibold">Categories</p><div className="mt-2 grid max-h-48 gap-2 overflow-auto">{catalogCategories.map((category) => <label key={category.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={categoryIds.includes(category.id)} onChange={(event) => setCategoryIds((current) => event.target.checked ? [...current, category.id] : current.filter((value) => value !== category.id))} />{category.name}</label>)}</div></div><div><p className="text-sm font-semibold">Products</p><div className="mt-2 grid max-h-48 gap-2 overflow-auto">{catalogProducts.map((product) => <label key={product.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={productIds.includes(product.id)} onChange={(event) => setProductIds((current) => event.target.checked ? [...current, product.id] : current.filter((value) => value !== product.id))} />{product.name}</label>)}</div></div></div></section>
      <div className="lg:col-span-2"><button type="submit" disabled={saving} className="h-12 rounded-lg bg-forest px-6 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving..." : couponId ? "Save Coupon" : "Create Coupon"}</button></div>
    </form>
  </div>;
}
