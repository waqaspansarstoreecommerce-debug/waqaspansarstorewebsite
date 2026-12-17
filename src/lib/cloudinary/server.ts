import { cloudinary } from "./cloudinary";
import { getServerEnv } from "@/config/env";
import type {
  MediaCategory,
  MediaResourceType,
  SignedUploadAuthorization,
  UploadedMedia,
} from "@/types/media";

export const CLOUDINARY_IMAGE_LIMIT_BYTES = 10 * 1024 * 1024;
export const CLOUDINARY_VIDEO_LIMIT_BYTES = 100 * 1024 * 1024;

const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export const MEDIA_FOLDERS: Record<MediaCategory, string> = {
  products: "waqas-pansar/products",
  "product-galleries": "waqas-pansar/product-galleries",
  categories: "waqas-pansar/categories",
  "product-videos": "waqas-pansar/product-videos",
  "brand-banners": "waqas-pansar/brand-banners",
  promotions: "waqas-pansar/promotions",
};

function requireCloudinaryCredentials() {
  const env = getServerEnv();
  const missing = [
    env.CLOUDINARY_CLOUD_NAME ? null : "CLOUDINARY_CLOUD_NAME",
    env.CLOUDINARY_API_KEY ? null : "CLOUDINARY_API_KEY",
    env.CLOUDINARY_API_SECRET ? null : "CLOUDINARY_API_SECRET",
  ].filter((value): value is string => value !== null);

  if (missing.length > 0) {
    throw new Error(
      `Cloudinary is not configured. Missing server environment variables: ${missing.join(", ")}.`,
    );
  }

  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME!,
    apiKey: env.CLOUDINARY_API_KEY!,
    apiSecret: env.CLOUDINARY_API_SECRET!,
  };
}

export function validateMediaFile(
  mimeType: string,
  sizeBytes: number,
  resourceType: MediaResourceType,
): void {
  const allowedTypes = resourceType === "image" ? IMAGE_TYPES : VIDEO_TYPES;
  const limit = resourceType === "image" ? CLOUDINARY_IMAGE_LIMIT_BYTES : CLOUDINARY_VIDEO_LIMIT_BYTES;

  if (!allowedTypes.has(mimeType)) {
    throw new Error(`Unsupported ${resourceType} file type: ${mimeType}`);
  }

  if (sizeBytes <= 0) {
    throw new Error("The uploaded file is empty.");
  }

  if (sizeBytes > limit) {
    throw new Error(`The ${resourceType} exceeds the ${Math.round(limit / 1024 / 1024)} MB limit.`);
  }
}

export function createSignedUploadAuthorization(
  category: MediaCategory,
): SignedUploadAuthorization {
  const credentials = requireCloudinaryCredentials();
  const timestamp = Math.round(Date.now() / 1000);
  const folder = MEDIA_FOLDERS[category];

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    credentials.apiSecret,
  );

  return {
    timestamp,
    signature,
    folder,
    cloudName: credentials.cloudName,
    apiKey: credentials.apiKey,
  };
}

export async function uploadMediaFile(
  file: File,
  category: MediaCategory,
  resourceType: MediaResourceType,
): Promise<UploadedMedia> {
  validateMediaFile(file.type, file.size, resourceType);
  requireCloudinaryCredentials();

  const arrayBuffer = await file.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  const dataUri = `data:${file.type};base64,${base64}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder: MEDIA_FOLDERS[category],
    resource_type: resourceType,
    overwrite: false,
    invalidate: true,
  });

  return {
    publicId: result.public_id,
    resourceType,
    secureUrl: result.secure_url,
    format: result.format,
    width: result.width,
    height: result.height,
    bytes: result.bytes,
  };
}

export async function deleteMedia(publicId: string, resourceType: MediaResourceType = "image") {
  requireCloudinaryCredentials();

  if (!publicId.trim()) {
    throw new Error("A public ID is required to delete media.");
  }

  return cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  });
}

export async function verifyCloudinaryMedia(publicId: string, resourceType: MediaResourceType) {
  requireCloudinaryCredentials();
  const normalizedPublicId = publicId.trim();
  if (!normalizedPublicId) throw new Error("A Cloudinary public ID is required.");

  const result = await cloudinary.api.resource(normalizedPublicId, {
    resource_type: resourceType,
  });

  if (typeof result.secure_url !== "string" || !result.secure_url.startsWith("https://")) {
    throw new Error("Cloudinary did not return a secure asset URL.");
  }

  return {
    publicId: String(result.public_id),
    resourceType,
    secureUrl: String(result.secure_url),
    format: typeof result.format === "string" ? result.format : undefined,
    width: typeof result.width === "number" ? result.width : undefined,
    height: typeof result.height === "number" ? result.height : undefined,
    bytes: typeof result.bytes === "number" ? result.bytes : 0,
    filename: typeof result.original_filename === "string" ? result.original_filename : undefined,
  };
}
