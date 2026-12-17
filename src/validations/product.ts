import type { Product } from "@/types/product";

export interface ProductValidationResult {
  success: boolean;
  fields?: Record<string, string[]>;
  value?: Partial<Product>;
}

export function validateProductInput(input: Record<string, unknown>): ProductValidationResult {
  const fields: Record<string, string[]> = {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
  const sku = typeof input.sku === "string" ? input.sku.trim() : "";
  const categoryId = typeof input.categoryId === "string" ? input.categoryId.trim() : "";
  const regularPrice = typeof input.regularPrice === "number" ? input.regularPrice : undefined;
  const hasSalePrice = input.salePrice !== undefined && input.salePrice !== null && input.salePrice !== "";
  const salePrice = typeof input.salePrice === "number" ? input.salePrice : undefined;
  const hasStockQuantity = input.stockQuantity !== undefined && input.stockQuantity !== null && input.stockQuantity !== "";
  const stockQuantity = typeof input.stockQuantity === "number" ? input.stockQuantity : undefined;
  const inventoryTracked = input.inventoryTracked === true;
  const videoUrl = typeof input.videoUrl === "string" ? input.videoUrl.trim() : "";
  const status = input.status;
  const images = Array.isArray(input.images)
    ? input.images.filter((value): value is string => typeof value === "string" && value.length > 0)
    : [];
  const tags = Array.isArray(input.tags)
    ? input.tags.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean).slice(0, 30)
    : [];
  const collectionIds = Array.isArray(input.collectionIds)
    ? input.collectionIds.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean).slice(0, 50)
    : [];
  const attributes: Record<string, string> = {};
  if (input.attributes && typeof input.attributes === "object" && !Array.isArray(input.attributes)) {
    for (const [key, value] of Object.entries(input.attributes as Record<string, unknown>).slice(0, 30)) {
      if (typeof value === "string" && key.trim()) attributes[key.trim().slice(0, 80)] = value.trim().slice(0, 300);
    }
  }
  const weightGrams = input.weightGrams === undefined || input.weightGrams === null || input.weightGrams === ""
    ? undefined
    : typeof input.weightGrams === "number" ? input.weightGrams : Number.NaN;
  const lowStockThreshold = input.lowStockThreshold === undefined || input.lowStockThreshold === null || input.lowStockThreshold === ""
    ? undefined
    : typeof input.lowStockThreshold === "number" ? input.lowStockThreshold : Number.NaN;
  const variants = Array.isArray(input.variants)
    ? input.variants.slice(0, 50).flatMap((entry, index) => {
        if (!entry || typeof entry !== "object") return [];
        const variant = entry as Record<string, unknown>;
        const variantName = typeof variant.name === "string" ? variant.name.trim().slice(0, 100) : "";
        if (!variantName) return [];
        return [{
          id: typeof variant.id === "string" && variant.id ? variant.id.slice(0, 100) : `variant-${index + 1}`,
          name: variantName,
          ...(typeof variant.sku === "string" && variant.sku.trim() ? { sku: variant.sku.trim().slice(0, 100) } : {}),
          ...(typeof variant.price === "number" && Number.isFinite(variant.price) && variant.price >= 0 ? { price: variant.price } : {}),
        }];
      })
    : [];

  if (name.length < 2) fields.name = ["Product name is required."];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fields.slug = ["Use a valid lowercase hyphenated slug."];
  if (!sku) fields.sku = ["SKU is required."];
  if (!categoryId) fields.categoryId = ["Category is required."];

  if (regularPrice === undefined || !Number.isFinite(regularPrice) || regularPrice < 0) {
    fields.regularPrice = ["Regular price must be zero or a positive PKR amount."];
  }
  if (hasSalePrice && salePrice === undefined) {
    fields.salePrice = ["Sale price must be a valid PKR amount."];
  }
  if (salePrice !== undefined && (!Number.isFinite(salePrice) || salePrice < 0)) {
    fields.salePrice = ["Sale price must be zero or a positive PKR amount."];
  }
  if (salePrice !== undefined && regularPrice !== undefined && salePrice > regularPrice) {
    fields.salePrice = ["Sale price cannot exceed regular price."];
  }
  if (inventoryTracked && (stockQuantity === undefined || !Number.isInteger(stockQuantity) || stockQuantity < 0)) {
    fields.stockQuantity = ["Stock quantity must be a whole number zero or greater."];
  }
  if (hasStockQuantity && stockQuantity === undefined) {
    fields.stockQuantity = ["Stock quantity must be a whole number zero or greater."];
  }
  if (!inventoryTracked && stockQuantity !== undefined && (!Number.isInteger(stockQuantity) || stockQuantity < 0)) fields.stockQuantity = ["Stock quantity must be a non-negative whole number when provided."];
  if (status !== "draft" && status !== "active" && status !== "inactive") {
    fields.status = ["Select draft, active or inactive status."];
  }
  if (weightGrams !== undefined && (!Number.isFinite(weightGrams) || weightGrams < 0)) {
    fields.weightGrams = ["Weight must be a non-negative number of grams."];
  }
  if (lowStockThreshold !== undefined && (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0)) {
    fields.lowStockThreshold = ["Low-stock threshold must be a whole number zero or greater."];
  }
  if (input.inventoryTracked !== undefined && typeof input.inventoryTracked !== "boolean") {
    fields.inventoryTracked = ["Inventory tracking must be true or false."];
  }
  if (input.allowBackorders !== undefined && typeof input.allowBackorders !== "boolean") {
    fields.allowBackorders = ["Backorders must be true or false."];
  }
  if (input.variants !== undefined && !Array.isArray(input.variants)) {
    fields.variants = ["Variants must be a JSON array."];
  } else if (Array.isArray(input.variants)) {
    for (const [index, entry] of input.variants.entries()) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        fields.variants = [`Variant ${index + 1} must be an object.`];
        break;
      }
      const variant = entry as Record<string, unknown>;
      if (typeof variant.name !== "string" || !variant.name.trim()) {
        fields.variants = [`Variant ${index + 1} requires a name.`];
        break;
      }
      if (variant.price !== undefined && (typeof variant.price !== "number" || !Number.isFinite(variant.price) || variant.price < 0)) {
        fields.variants = [`Variant ${index + 1} price must be zero or a positive amount.`];
        break;
      }
    }
  }
  if (input.isFeatured !== undefined && typeof input.isFeatured !== "boolean") fields.isFeatured = ["Featured must be true or false."];
  if (input.isNewArrival !== undefined && typeof input.isNewArrival !== "boolean") fields.isNewArrival = ["New arrival must be true or false."];
  if (videoUrl && !/^https:\/\//i.test(videoUrl)) fields.videoUrl = ["Product video must use a secure HTTPS URL."];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    value: {
      name,
      slug,
      sku,
      categoryId,
      description: typeof input.fullDescription === "string" ? input.fullDescription.trim() : "",
      shortDescription: typeof input.shortDescription === "string" ? input.shortDescription.trim() : "",
      price: salePrice ?? regularPrice,
      compareAtPrice: regularPrice,
      images,
      status: status as "draft" | "active" | "inactive",
      stockQuantity,
      inStock: (stockQuantity ?? 0) > 0,
      stockLabel: (stockQuantity ?? 0) > 0 ? "In stock" : "Out of stock",
      seoTitle: typeof input.seoTitle === "string" ? input.seoTitle.trim() : "",
      seoDescription: typeof input.seoDescription === "string" ? input.seoDescription.trim() : "",
      inventoryTracked: typeof input.inventoryTracked === "boolean" ? input.inventoryTracked : false,
      lowStockThreshold,
      allowBackorders: typeof input.allowBackorders === "boolean" ? input.allowBackorders : false,
      ...(input.mainImageAssetId !== undefined ? { mainImageAssetId: typeof input.mainImageAssetId === "string" && input.mainImageAssetId.trim() ? input.mainImageAssetId.trim() : null } : {}),
      ...(Array.isArray(input.galleryAssetIds) ? { galleryAssetIds: input.galleryAssetIds.filter((value): value is string => typeof value === "string" && value.trim().length > 0) } : {}),
      imageAltText: typeof input.imageAltText === "string" ? input.imageAltText.trim().slice(0, 300) : "",
      mediaAssetIds: Array.isArray(input.mediaAssetIds)
        ? input.mediaAssetIds.filter((value): value is string => typeof value === "string" && value.trim().length > 0)
        : [],
      collectionIds,
      tags,
      attributes,
      weightGrams,
      variants,
      isFeatured: input.isFeatured === true,
      isNewArrival: input.isNewArrival === true,
      ...(videoUrl ? { videoUrl } : {}),
      ...(input.videoAssetId !== undefined ? { videoAssetId: typeof input.videoAssetId === "string" && input.videoAssetId.trim() ? input.videoAssetId.trim() : null } : {}),
      clearImages: input.clearImages === true,
      clearVideo: input.clearVideo === true,
    },
  };
}
