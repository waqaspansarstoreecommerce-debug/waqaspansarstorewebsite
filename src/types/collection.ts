export interface StoreCollection {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  imageAssetId?: string | null;
  imageAltText?: string;
  productIds: string[];
  displayOrder: number;
  status: "active" | "inactive";
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: string;
  updatedAt?: string;
}
