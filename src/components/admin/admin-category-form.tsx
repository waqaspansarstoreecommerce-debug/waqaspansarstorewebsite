"use client";

import { useRef, useState, type FormEvent } from "react";
import { firebaseAuth } from "@/lib/firebase/firebase";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";
import { AdminMediaPicker, type MediaSelection } from "@/components/admin/admin-media-picker";
import { validateCategoryInput } from "@/validations/category";

interface AdminCategoryFormProps {
  category?: Category | null;
  categoryId?: string;
  products?: Product[];
}

export function AdminCategoryForm({ category, categoryId, products = [] }: Readonly<AdminCategoryFormProps>) {
  const [name, setName] = useState(category?.name || "");
  const [slug, setSlug] = useState(category?.slug || "");
  const [shortDescription, setShortDescription] = useState(category?.shortDescription || category?.description || "");
  const [fullDescription, setFullDescription] = useState(category?.fullDescription || "");
  const [image, setImage] = useState(category?.image || "");
  const [displayOrder, setDisplayOrder] = useState(category?.displayOrder?.toString() || "0");
  const [status, setStatus] = useState<"active" | "inactive">(category?.status || "active");
  const [seoTitle, setSeoTitle] = useState(category?.seoTitle || "");
  const [seoDescription, setSeoDescription] = useState(category?.seoDescription || "");
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<MediaSelection | null>(null);
  const [imageAltText, setImageAltText] = useState(category?.imageAltText || "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setFieldErrors({});
    setStatusMessage("");

    const payload = {
      name,
      slug,
      shortDescription,
      fullDescription,
      image: selectedImage?.secureUrl || image || undefined,
      ...(selectedImage ? { imageAssetId: selectedImage.assetId } : {}),
      imageAltText,
      displayOrder: displayOrder.trim() ? Number(displayOrder) : undefined,
      status,
      seoTitle,
      seoDescription,
    };
    const validation = validateCategoryInput(payload);
    if (!validation.success) {
      setFieldErrors(validation.fields || {});
      setError("Please correct the highlighted category fields.");
      return;
    }

    submitting.current = true;
    setLoading(true);
    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");

      const token = await user.getIdToken();
      const endpoint = categoryId
        ? `/api/admin/categories/${encodeURIComponent(categoryId)}`
        : "/api/admin/categories";

      const response = await fetch(endpoint, {
        method: categoryId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json() as { message?: string; error?: string; fields?: Record<string, string[]> };
      if (result.fields) setFieldErrors(result.fields);
      if (!response.ok) throw new Error(result.error || "Unable to save category.");

      setStatusMessage(result.message || "Category saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save category.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  async function handleDeactivate() {
    if (!categoryId) return;
    const nextStatus = status === "active" ? "inactive" : "active";
    if (!window.confirm(`${nextStatus === "active" ? "Restore" : "Deactivate"} this category?`)) return;

    setLoading(true);
    setError("");

    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");

      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, slug, shortDescription, fullDescription, image: selectedImage?.secureUrl || image || undefined, ...(selectedImage ? { imageAssetId: selectedImage.assetId } : {}), imageAltText, displayOrder: Number(displayOrder), status: nextStatus, seoTitle, seoDescription }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to deactivate category.");

      setStatus(nextStatus);
      setStatusMessage(result.message || (nextStatus === "active" ? "Category restored." : "Category deactivated."));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to deactivate category.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!categoryId) return;
    if (!window.confirm("Delete or archive this category? Linked products will cause it to be archived instead.")) return;

    setLoading(true);
    setError("");

    try {
      const user = firebaseAuth.currentUser;
      if (!user) throw new Error("Administrator authentication is required.");

      const token = await user.getIdToken();
      const response = await fetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to delete category.");

      setStatusMessage(result.message || "Category deletion handled.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to delete category.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm";
  const fieldError = (field: string) => fieldErrors[field]?.[0];

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 rounded-xl border border-sage-light bg-white p-5 sm:p-7">
      <div className="grid gap-4 md:grid-cols-2">
        <div><label htmlFor="category-name" className="mb-2 block text-sm font-semibold">Category Name *</label><input id="category-name" required aria-invalid={Boolean(fieldError("name"))} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />{fieldError("name") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("name")}</p> : null}</div>
        <div><label htmlFor="category-slug" className="mb-2 block text-sm font-semibold">Category Slug *</label><input id="category-slug" required aria-invalid={Boolean(fieldError("slug"))} value={slug} onChange={(event) => setSlug(event.target.value)} className={inputClass} />{fieldError("slug") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("slug")}</p> : null}</div>
        <div><label className="mb-2 block text-sm font-semibold">Category Image</label>{selectedImage ? <div className="mb-2 flex items-center gap-3"><img src={selectedImage.secureUrl} alt={selectedImage.altText || selectedImage.filename || "Category image"} className="h-20 w-20 rounded-lg object-cover" /><button type="button" onClick={() => setSelectedImage(null)} className="text-xs font-bold text-[var(--brand-danger)]">Remove Selection</button></div> : image ? <p className="mb-2 truncate text-xs text-muted">Existing: {image}</p> : <p className="mb-2 text-xs text-muted">No image selected.</p>}<button type="button" onClick={() => setImagePickerOpen(true)} className="h-10 rounded-lg border border-forest px-4 text-sm font-bold text-forest">Choose Image</button><label className="mt-3 block text-sm font-semibold">Category Image URL<input value={image} onChange={(event) => { setImage(event.target.value); setSelectedImage(null); }} placeholder="https://www.waqaspansar.store/category-images/hair-and-beauty.jpg" className={`${inputClass} mt-2`} /></label></div>
        <div><label className="mb-2 block text-sm font-semibold">Image Alt Text</label><input value={imageAltText} onChange={(event) => setImageAltText(event.target.value)} className={inputClass} /></div>
        <div><label htmlFor="category-order" className="mb-2 block text-sm font-semibold">Display Order</label><input id="category-order" type="number" min="0" step="1" aria-invalid={Boolean(fieldError("displayOrder"))} value={displayOrder} onChange={(event) => setDisplayOrder(event.target.value)} className={inputClass} />{fieldError("displayOrder") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("displayOrder")}</p> : null}</div>
        <div><label htmlFor="category-status" className="mb-2 block text-sm font-semibold">Status *</label><select id="category-status" required aria-invalid={Boolean(fieldError("status"))} value={status} onChange={(event) => setStatus(event.target.value as "active" | "inactive")} className={inputClass}><option value="active">Active</option><option value="inactive">Inactive</option></select>{fieldError("status") ? <p className="mt-1 text-xs text-[var(--brand-danger)]" role="alert">{fieldError("status")}</p> : null}</div>
      </div>

      <div><label htmlFor="category-short" className="mb-2 block text-sm font-semibold">Short Description</label><textarea id="category-short" value={shortDescription} onChange={(event) => setShortDescription(event.target.value)} maxLength={300} className="min-h-20 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></div>
      <div><label htmlFor="category-full" className="mb-2 block text-sm font-semibold">Full Description</label><textarea id="category-full" value={fullDescription} onChange={(event) => setFullDescription(event.target.value)} className="min-h-32 w-full rounded-lg border border-sage px-4 py-3 text-sm" /></div>

      {categoryId ? <section className="rounded-xl border border-sage-light p-4"><h2 className="text-lg font-bold text-forest">Products in this Category</h2>{products.length === 0 ? <p className="mt-2 text-sm text-muted">No saved products are currently assigned to this category.</p> : <ul className="mt-3 grid gap-2 sm:grid-cols-2">{products.map((product) => <li key={product.id} className="rounded-lg bg-cream px-3 py-2 text-sm"><span className="font-semibold text-forest">{product.name}</span><span className="ml-2 text-xs capitalize text-muted">{product.status || "draft"}</span></li>)}</ul>}</section> : null}

      <div className="grid gap-4 md:grid-cols-2"><div><label htmlFor="category-seo-title" className="mb-2 block text-sm font-semibold">SEO Title</label><input id="category-seo-title" value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} className={inputClass} /></div><div><label htmlFor="category-seo-description" className="mb-2 block text-sm font-semibold">SEO Description</label><input id="category-seo-description" value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} className={inputClass} /></div></div>

      {error ? <p className="text-sm font-semibold text-[var(--brand-danger)]" role="alert">{error}</p> : null}
      {statusMessage ? <p className="text-sm font-semibold text-forest" role="status">{statusMessage}</p> : null}
      <AdminMediaPicker open={imagePickerOpen} title="Select Category Image" resourceType="image" onClose={() => setImagePickerOpen(false)} onSelect={(asset) => { setSelectedImage(asset); setImage(asset.secureUrl); }} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={loading} className="h-12 rounded-lg bg-forest px-6 text-sm font-bold text-white disabled:opacity-60">{loading ? "Saving..." : categoryId ? "Save Changes" : "Create Category"}</button>
        {categoryId ? <><button type="button" onClick={() => void handleDeactivate()} disabled={loading} className="h-12 rounded-lg border border-sage px-6 text-sm font-bold text-forest disabled:opacity-60">{status === "active" ? "Deactivate" : "Restore / Activate"}</button><button type="button" onClick={() => void handleDelete()} disabled={loading} className="h-12 rounded-lg border border-[var(--brand-danger)] px-6 text-sm font-bold text-[var(--brand-danger)] disabled:opacity-60">Delete / Archive</button></> : null}
      </div>
    </form>
  );
}
