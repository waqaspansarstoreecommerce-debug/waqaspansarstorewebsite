"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { Product } from "@/types/product";
import { AdminMediaPicker, type MediaSelection } from "@/components/admin/admin-media-picker";
import type { Category } from "@/types/category";
import { validateProductInput } from "@/validations/product";

interface AdminProductFormProps {
  product?: Product | null;
  productId?: string;
}

export function AdminProductForm({ product, productId }: Readonly<AdminProductFormProps>) {
  const [name, setName] = useState(product?.name || "");
  const [slug, setSlug] = useState(product?.slug || "");
  const [sku, setSku] = useState(product?.sku || "");
  const [categoryId, setCategoryId] = useState(product?.categoryId || "");
  const [categories, setCategories] = useState<Category[]>([]);
  const [collectionOptions, setCollectionOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [collectionIds, setCollectionIds] = useState<string[]>(product?.collectionIds || []);
  const [shortDescription, setShortDescription] = useState(product?.shortDescription || "");
  const [description, setDescription] = useState(product?.description || "");
  const [regularPrice, setRegularPrice] = useState(product?.compareAtPrice?.toString() || "");
  const [salePrice, setSalePrice] = useState(product?.price?.toString() || "");
  const [stockQuantity, setStockQuantity] = useState(product?.stockQuantity?.toString() || "");
  const [status, setStatus] = useState<"draft" | "active" | "inactive">(product?.status || "draft");
  const [seoTitle, setSeoTitle] = useState(product?.seoTitle || "");
  const [seoDescription, setSeoDescription] = useState(product?.seoDescription || "");
  const [ingredients, setIngredients] = useState(product?.ingredients || "");
  const [howToUse, setHowToUse] = useState(product?.howToUse || "");
  const [additionalInformation, setAdditionalInformation] = useState(product?.additionalInformation || "");
  const [tags, setTags] = useState((product?.tags || []).join(", "));
  const [attributesText, setAttributesText] = useState(Object.entries(product?.attributes || {}).map(([key, value]) => `${key}=${value}`).join("\n"));
  const [weightGrams, setWeightGrams] = useState(product?.weightGrams?.toString() || "");
  const [variantsText, setVariantsText] = useState(JSON.stringify(product?.variants || [], null, 2));
  const [inventoryTracked, setInventoryTracked] = useState(product?.inventoryTracked === true);
  const [lowStockThreshold, setLowStockThreshold] = useState(product?.lowStockThreshold?.toString() || "");
  const [allowBackorders, setAllowBackorders] = useState(product?.allowBackorders === true);
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured === true);
  const [isNewArrival, setIsNewArrival] = useState(product?.isNewArrival === true);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const [pickerOpen, setPickerOpen] = useState<"main" | "gallery" | "video" | null>(null);
  const [mainImage, setMainImage] = useState<MediaSelection | null>(null);
  const [galleryImages, setGalleryImages] = useState<MediaSelection[]>([]);
  const [galleryChanged, setGalleryChanged] = useState(false);
  const [clearImages, setClearImages] = useState(false);
  const [imageAltText, setImageAltText] = useState(product?.imageAltText || "");
  const [videoAsset, setVideoAsset] = useState<MediaSelection | null>(null);
  const [clearVideo, setClearVideo] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const user = firebaseAuth.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const [categoryResponse, collectionResponse] = await Promise.all([
          fetch("/api/admin/categories?limit=100", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
          fetch("/api/admin/collections?limit=100", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
        ]);
        const categoryResult = await categoryResponse.json() as { categories?: Category[] };
        const collectionResult = await collectionResponse.json() as { collections?: Array<{ id: string; name: string }> };
        if (!active) return;
        if (categoryResponse.ok) {
          const loaded = categoryResult.categories || [];
          setCategories(loaded);
          if (categoryId && loaded.some((item) => item.slug === categoryId)) {
            setCategoryId(loaded.find((item) => item.slug === categoryId)?.id || categoryId);
          }
        }
        if (collectionResponse.ok) setCollectionOptions(collectionResult.collections || []);
      } catch {
        if (active) setCollectionOptions([]);
      }
    })();
    return () => { active = false; };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setFieldErrors({});
    setStatusMessage("");

    let parsedVariants: unknown;
    try {
      parsedVariants = JSON.parse(variantsText || "[]");
    } catch {
      setFieldErrors({ variants: ["Enter a valid JSON array for product variants."] });
      setError("Please correct the highlighted product fields.");
      return;
    }

    const payload = {
      name,
      slug,
      sku,
      categoryId,
      shortDescription,
      fullDescription: description,
      ingredients,
      howToUse,
      additionalInformation,
      tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      attributes: Object.fromEntries(attributesText.split("\n").map((line) => line.split("=")).filter(([key, value]) => key?.trim() && value?.trim()).map(([key, ...value]) => [key.trim(), value.join("=").trim()])),
      weightGrams: weightGrams.trim() ? Number(weightGrams) : undefined,
      variants: parsedVariants,
      collectionIds,
      isFeatured,
      isNewArrival,
      inventoryTracked,
      lowStockThreshold: lowStockThreshold.trim() ? Number(lowStockThreshold) : undefined,
      allowBackorders,
      regularPrice: regularPrice.trim() ? Number(regularPrice) : undefined,
      salePrice: salePrice.trim() ? Number(salePrice) : undefined,
      stockQuantity: stockQuantity.trim() ? Number(stockQuantity) : undefined,
      status,
      seoTitle,
      seoDescription,
      images: mainImage
        ? [mainImage.secureUrl, ...galleryImages.map((asset) => asset.secureUrl)]
        : galleryImages.length > 0
          ? [...galleryImages.map((asset) => asset.secureUrl)]
          : product?.images || [],
      ...(mainImage ? { mainImageAssetId: mainImage.assetId } : {}),
      ...(galleryChanged ? { galleryAssetIds: galleryImages.map((asset) => asset.assetId) } : {}),
      ...(clearImages ? { clearImages: true } : {}),
      imageAltText,
      ...(videoAsset ? { videoAssetId: videoAsset.assetId } : {}),
      ...(clearVideo ? { clearVideo: true } : {}),
    };
    const validation = validateProductInput(payload);
    if (!validation.success) {
      setFieldErrors(validation.fields || {});
      setError("Please correct the highlighted product fields.");
      return;
    }

    submitting.current = true;
    setLoading(true);
    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");

      const token = await user.getIdToken();
      const endpoint = productId ? `/api/admin/products/${encodeURIComponent(productId)}` : "/api/admin/products";
      const response = await fetch(endpoint, {
        method: productId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json() as { message?: string; error?: string; fields?: Record<string, string[]> };
      if (result.fields) setFieldErrors(result.fields);
      if (!response.ok) throw new Error(result.error || "Unable to save product.");

      setStatusMessage(result.message || "Product saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save product.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  async function handleArchive() {
    if (!productId) return;
    if (!window.confirm("Archive this product? It will remain protected from storefront purchase.")) return;

    setLoading(true);
    setError("");

    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");

      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to archive product.");

      setStatusMessage(result.message || "Product archived.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to archive product.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm";
  const fieldError = (field: string) => fieldErrors[field]?.[0];

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 rounded-xl border border-sage-light bg-white p-5 sm:p-7">
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="product-name" className="mb-2 block text-sm font-semibold">Product Name *</label><input id="product-name" required aria-invalid={Boolean(fieldError("name"))} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />{fieldError("name") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("name")}</p> : null}</div>
        <div><label htmlFor="product-slug" className="mb-2 block text-sm font-semibold">Product Slug *</label><input id="product-slug" required aria-invalid={Boolean(fieldError("slug"))} value={slug} onChange={(event) => setSlug(event.target.value)} className={inputClass} />{fieldError("slug") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("slug")}</p> : null}</div>
        <div><label htmlFor="product-sku" className="mb-2 block text-sm font-semibold">SKU *</label><input id="product-sku" required aria-invalid={Boolean(fieldError("sku"))} value={sku} onChange={(event) => setSku(event.target.value)} className={inputClass} />{fieldError("sku") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("sku")}</p> : null}</div>
        <div><label htmlFor="product-category" className="mb-2 block text-sm font-semibold">Category *</label><select id="product-category" required aria-invalid={Boolean(fieldError("categoryId"))} value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={inputClass}><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{fieldError("categoryId") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("categoryId")}</p> : null}</div>
        <div><label htmlFor="regular-price" className="mb-2 block text-sm font-semibold">Regular Price (PKR) *</label><input id="regular-price" type="number" required min="0" step="0.01" aria-invalid={Boolean(fieldError("regularPrice"))} value={regularPrice} onChange={(event) => setRegularPrice(event.target.value)} className={inputClass} />{fieldError("regularPrice") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("regularPrice")}</p> : null}</div>
        <div><label htmlFor="sale-price" className="mb-2 block text-sm font-semibold">Sale Price (PKR) <span className="text-muted">(optional)</span></label><input id="sale-price" type="number" min="0" step="0.01" aria-invalid={Boolean(fieldError("salePrice"))} value={salePrice} onChange={(event) => setSalePrice(event.target.value)} className={inputClass} />{fieldError("salePrice") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("salePrice")}</p> : null}</div>
        <div><label htmlFor="stock" className="mb-2 block text-sm font-semibold">Stock Quantity {inventoryTracked ? "*" : "(optional)"}</label><input id="stock" type="number" min="0" step="1" required={inventoryTracked} aria-invalid={Boolean(fieldError("stockQuantity"))} value={stockQuantity} onChange={(event) => setStockQuantity(event.target.value)} disabled={!inventoryTracked} className={inputClass} />{fieldError("stockQuantity") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("stockQuantity")}</p> : null}</div>
        <div><label htmlFor="status" className="mb-2 block text-sm font-semibold">Product Status *</label><select id="status" required aria-invalid={Boolean(fieldError("status"))} value={status} onChange={(event) => setStatus(event.target.value as "draft" | "active" | "inactive")} className={inputClass}><option value="draft">Draft</option><option value="active">Active</option><option value="inactive">Inactive</option></select>{fieldError("status") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("status")}</p> : null}</div>
      </div>

      <div><label htmlFor="short-description" className="mb-2 block text-sm font-semibold">Short Description</label><textarea id="short-description" value={shortDescription} onChange={(event) => setShortDescription(event.target.value)} className="min-h-20 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></div>
      <div><label htmlFor="full-description" className="mb-2 block text-sm font-semibold">Full Description</label><textarea id="full-description" value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-32 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></div>
      <div className="grid gap-4 md:grid-cols-3"><label className="text-sm font-semibold">Ingredients<textarea value={ingredients} onChange={(event) => setIngredients(event.target.value)} className="mt-2 min-h-24 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></label><label className="text-sm font-semibold">How to Use<textarea value={howToUse} onChange={(event) => setHowToUse(event.target.value)} className="mt-2 min-h-24 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></label><label className="text-sm font-semibold">Additional Information<textarea value={additionalInformation} onChange={(event) => setAdditionalInformation(event.target.value)} className="mt-2 min-h-24 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></label></div>
      <section className="grid gap-4 rounded-xl border border-sage-light p-4 md:grid-cols-2"><h2 className="text-lg font-bold text-forest md:col-span-2">Catalog Details</h2><label className="text-sm font-semibold">Tags (comma separated)<input value={tags} onChange={(event) => setTags(event.target.value)} className={`${inputClass} mt-2`} /></label><label className="text-sm font-semibold">Weight (grams)<input type="number" min="0" step="0.01" aria-invalid={Boolean(fieldError("weightGrams"))} value={weightGrams} onChange={(event) => setWeightGrams(event.target.value)} className={`${inputClass} mt-2`} />{fieldError("weightGrams") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("weightGrams")}</span> : null}</label><label className="text-sm font-semibold">Attributes (one key=value per line)<textarea value={attributesText} onChange={(event) => setAttributesText(event.target.value)} className="mt-2 min-h-24 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></label><label className="text-sm font-semibold">Variants (JSON array)<textarea aria-invalid={Boolean(fieldError("variants"))} value={variantsText} onChange={(event) => setVariantsText(event.target.value)} className="mt-2 min-h-24 w-full rounded-lg border border-sage px-4 py-3 font-mono text-xs" />{fieldError("variants") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("variants")}</span> : null}</label><div className="grid gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isFeatured} onChange={(event) => setIsFeatured(event.target.checked)} />Featured</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isNewArrival} onChange={(event) => setIsNewArrival(event.target.checked)} />New Arrival</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inventoryTracked} onChange={(event) => setInventoryTracked(event.target.checked)} />Track inventory</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowBackorders} onChange={(event) => setAllowBackorders(event.target.checked)} />Allow backorders</label></div><label className="text-sm font-semibold">Low-stock threshold<input type="number" min="0" step="1" aria-invalid={Boolean(fieldError("lowStockThreshold"))} value={lowStockThreshold} onChange={(event) => setLowStockThreshold(event.target.value)} className={`${inputClass} mt-2`} />{fieldError("lowStockThreshold") ? <span className="mt-1 block text-xs text-[var(--brand-danger)]" role="alert">{fieldError("lowStockThreshold")}</span> : null}</label><div className="md:col-span-2"><p className="text-sm font-semibold">Collections</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{collectionOptions.map((collection) => <label key={collection.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={collectionIds.includes(collection.id)} onChange={(event) => setCollectionIds((current) => event.target.checked ? [...current, collection.id] : current.filter((id) => id !== collection.id))} />{collection.name}</label>)}</div></div></section>
      <div className="grid gap-4 md:grid-cols-2"><div><label htmlFor="seo-title" className="mb-2 block text-sm font-semibold">SEO Title</label><input id="seo-title" value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} className={inputClass} /></div><div><label htmlFor="seo-description" className="mb-2 block text-sm font-semibold">SEO Description</label><input id="seo-description" value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} className={inputClass} /></div></div>

      <section className="grid gap-4 rounded-xl border border-sage-light p-4">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-forest">Product Media</h2><button type="button" onClick={() => setPickerOpen("main")} className="h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">{mainImage ? "Replace Main Image" : "Choose Main Image"}</button></div>
        {mainImage ? <div className="flex items-center gap-3"><div className="h-20 w-20 overflow-hidden rounded-lg border border-sage bg-cream"><img src={mainImage.secureUrl} alt={imageAltText || mainImage.altText || mainImage.filename || "Main product image"} className="h-full w-full object-cover" /></div><div className="min-w-0"><p className="truncate text-sm font-bold text-forest">{mainImage.filename || mainImage.publicId}</p><button type="button" onClick={() => { setMainImage(null); setClearImages(true); }} className="mt-1 text-xs font-bold text-[var(--brand-danger)]">Remove</button></div></div> : product?.images[0] && !clearImages ? <div className="flex items-center justify-between gap-3"><p className="truncate text-sm text-muted">Existing main image: {product.images[0]}</p><button type="button" onClick={() => setClearImages(true)} className="text-xs font-bold text-[var(--brand-danger)]">Remove Saved Images</button></div> : <p className="text-sm text-muted">No main image selected.</p>}
        <label className="text-sm font-semibold">Image Alt Text<input value={imageAltText} onChange={(event) => setImageAltText(event.target.value)} className={`${inputClass} mt-2`} /></label>
        <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold text-forest">Gallery Images</h3><button type="button" onClick={() => setPickerOpen("gallery")} className="h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">Add Gallery Image</button></div>
        {galleryImages.length > 0 ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{galleryImages.map((asset, index) => <div key={asset.assetId} className="rounded-lg border border-sage-light p-3"><img src={asset.secureUrl} alt={asset.altText || asset.filename || "Product gallery image"} className="aspect-video w-full rounded-lg object-cover" /><div className="mt-2 flex items-center justify-between gap-2"><p className="truncate text-xs text-muted">{index + 1}. {asset.filename || asset.publicId}</p><div className="flex gap-2"><button type="button" disabled={index === 0} onClick={() => { setGalleryChanged(true); setGalleryImages((current) => { const next = [...current]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; }); }} className="text-xs font-bold text-forest disabled:opacity-40">Up</button><button type="button" disabled={index === galleryImages.length - 1} onClick={() => { setGalleryChanged(true); setGalleryImages((current) => { const next = [...current]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return next; }); }} className="text-xs font-bold text-forest disabled:opacity-40">Down</button><button type="button" onClick={() => { setGalleryChanged(true); setGalleryImages((current) => current.filter((item) => item.assetId !== asset.assetId)); }} className="text-xs font-bold text-[var(--brand-danger)]">Remove</button></div></div></div>)}</div> : product?.images.length && product.images.length > 1 && !galleryChanged ? <p className="text-sm text-muted">Existing gallery count: {product.images.length - 1}. Selecting new media replaces the saved gallery.</p> : <p className="text-sm text-muted">No gallery images selected.</p>}
        <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold text-forest">Product Video</h3><button type="button" onClick={() => setPickerOpen("video")} className="h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">Choose Video</button></div>
        {videoAsset ? <div className="flex items-center justify-between rounded-lg border border-sage-light p-3"><p className="truncate text-sm text-forest">{videoAsset.filename || videoAsset.publicId}</p><button type="button" onClick={() => { setVideoAsset(null); setClearVideo(true); }} className="text-xs font-bold text-[var(--brand-danger)]">Remove</button></div> : product?.videoUrl && !clearVideo ? <div className="flex items-center justify-between rounded-lg border border-sage-light p-3"><p className="truncate text-sm text-muted">Existing video saved</p><button type="button" onClick={() => setClearVideo(true)} className="text-xs font-bold text-[var(--brand-danger)]">Remove</button></div> : <p className="text-sm text-muted">No video selected.</p>}
      </section>

      <AdminMediaPicker open={pickerOpen === "main"} title="Select Main Product Image" resourceType="image" onClose={() => setPickerOpen(null)} onSelect={(asset) => { setMainImage(asset); setClearImages(false); }} />
      <AdminMediaPicker open={pickerOpen === "gallery"} title="Add Product Gallery Image" resourceType="image" onClose={() => setPickerOpen(null)} onSelect={(asset) => { setGalleryChanged(true); setClearImages(false); setGalleryImages((current) => current.some((item) => item.assetId === asset.assetId) ? current : [...current, asset]); }} />
      <AdminMediaPicker open={pickerOpen === "video"} title="Select Product Video" resourceType="video" onClose={() => setPickerOpen(null)} onSelect={(asset) => { setVideoAsset(asset); setClearVideo(false); }} />

      {error ? <p className="text-sm font-semibold text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {statusMessage ? <p className="text-sm font-semibold text-forest" role="status">{statusMessage}</p> : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={loading} className="h-12 rounded-lg bg-forest px-6 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? "Saving..." : productId ? "Save Changes" : "Create Product"}
        </button>
        {productId ? (
          <button type="button" onClick={() => void handleArchive()} disabled={loading} className="h-12 rounded-lg border border-[var(--brand-danger)] px-6 text-sm font-bold text-[var(--brand-danger)] disabled:opacity-60">
            Archive Product
          </button>
        ) : null}
      </div>
    </form>
  );
}
