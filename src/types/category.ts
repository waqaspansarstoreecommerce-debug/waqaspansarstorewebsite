export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  fullDescription?: string;
  image?: string;
  displayOrder?: number;
  status?: "active" | "inactive";
  seoTitle?: string;
  seoDescription?: string;
  imageAssetId?: string | null;
  imageAltText?: string;
  createdAt?: string;
  updatedAt?: string;
}
