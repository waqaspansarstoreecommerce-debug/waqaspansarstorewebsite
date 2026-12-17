import type { StoreCollection } from "@/types/collection";

export interface CollectionValidationResult {
  success: boolean;
  fields: Record<string, string[]>;
  value?: Partial<StoreCollection>;
}

export function validateCollectionInput(input: Record<string, unknown>): CollectionValidationResult {
  const fields: Record<string, string[]> = {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const status = input.status;
  const displayOrder = typeof input.displayOrder === "number" ? input.displayOrder : undefined;
  const productIds = Array.isArray(input.productIds)
    ? [...new Set(input.productIds.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean))]
    : [];
  const imageAssetId = typeof input.imageAssetId === "string" && input.imageAssetId.trim() ? input.imageAssetId.trim() : null;

  if (name.length < 2 || name.length > 120) fields.name = ["Collection name must be between 2 and 120 characters."];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) fields.slug = ["Use a lowercase, hyphen-separated collection slug."];
  if (description.length > 2000) fields.description = ["Description cannot exceed 2000 characters."];
  if (status !== "active" && status !== "inactive") fields.status = ["Select active or inactive status."];
  if (displayOrder === undefined || !Number.isInteger(displayOrder) || displayOrder < 0) fields.displayOrder = ["Display order must be a non-negative whole number."];

  return Object.keys(fields).length
    ? { success: false, fields }
    : {
        success: true,
        fields,
        value: {
          name,
          slug,
          description,
          status: status as "active" | "inactive",
          displayOrder,
          productIds,
          imageAssetId,
          image: typeof input.image === "string" ? input.image : undefined,
          imageAltText: typeof input.imageAltText === "string" ? input.imageAltText.trim().slice(0, 300) : "",
          seoTitle: typeof input.seoTitle === "string" ? input.seoTitle.trim().slice(0, 200) : "",
          seoDescription: typeof input.seoDescription === "string" ? input.seoDescription.trim().slice(0, 320) : "",
        },
      };
}
