import type { Category } from "@/types/category";

export interface CategoryValidationResult {
  success: boolean;
  fields?: Record<string, string[]>;
  value?: Partial<Category>;
}

export function validateCategoryInput(input: Record<string, unknown>): CategoryValidationResult {
  const fields: Record<string, string[]> = {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
  const status = input.status;
  const hasDisplayOrder = input.displayOrder !== undefined && input.displayOrder !== null && input.displayOrder !== "";
  const displayOrder = typeof input.displayOrder === "number" ? input.displayOrder : undefined;
  const shortDescription = typeof input.shortDescription === "string" ? input.shortDescription.trim() : "";
  const fullDescription = typeof input.fullDescription === "string" ? input.fullDescription.trim() : "";
  const image = typeof input.image === "string" ? input.image.trim() : "";
  const seoTitle = typeof input.seoTitle === "string" ? input.seoTitle.trim() : "";
  const seoDescription = typeof input.seoDescription === "string" ? input.seoDescription.trim() : "";

  if (name.length < 2) fields.name = ["Category name is required."];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fields.slug = ["Use a valid lowercase hyphenated slug."];
  if (status !== "active" && status !== "inactive") fields.status = ["Select active or inactive status."];
  if ((hasDisplayOrder && displayOrder === undefined) || (displayOrder !== undefined && (!Number.isInteger(displayOrder) || displayOrder < 0))) {
    fields.displayOrder = ["Display order must be a whole number zero or greater."];
  }
  if (shortDescription.length > 300) fields.shortDescription = ["Short description is too long."];

  if (Object.keys(fields).length > 0) return { success: false, fields };

  return {
    success: true,
    value: {
      name,
      slug,
      shortDescription,
      fullDescription,
      description: shortDescription,
      image: image || undefined,
      displayOrder,
      status: status as "active" | "inactive",
      seoTitle,
      seoDescription,
      ...(input.imageAssetId !== undefined ? { imageAssetId: typeof input.imageAssetId === "string" && input.imageAssetId.trim() ? input.imageAssetId.trim() : null } : {}),
      imageAltText: typeof input.imageAltText === "string" ? input.imageAltText.trim().slice(0, 300) : "",
    },
  };
}
