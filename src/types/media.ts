export type MediaCategory =
  | "products"
  | "product-galleries"
  | "categories"
  | "product-videos"
  | "brand-banners"
  | "promotions";

export type MediaResourceType = "image" | "video";

export interface SignedUploadAuthorization {
  timestamp: number;
  signature: string;
  folder: string;
  cloudName: string;
  apiKey: string;
}

export interface UploadedMedia {
  publicId: string;
  resourceType: MediaResourceType;
  secureUrl: string;
  format?: string;
  width?: number;
  height?: number;
  bytes: number;
}

export interface MediaTransformOptions {
  width?: number;
  height?: number;
  crop?: "fill" | "fit" | "limit" | "scale";
}
