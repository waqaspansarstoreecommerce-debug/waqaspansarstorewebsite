import {
  createSignedUploadAuthorization,
  deleteMedia,
  uploadMediaFile,
} from "@/lib/cloudinary/server";
import type { MediaCategory, MediaResourceType } from "@/types/media";

export const mediaService = Object.freeze({
  createUploadAuthorization: (category: MediaCategory) =>
    createSignedUploadAuthorization(category),

  upload: (file: File, category: MediaCategory, resourceType: MediaResourceType) =>
    uploadMediaFile(file, category, resourceType),

  remove: (publicId: string, resourceType: MediaResourceType = "image") =>
    deleteMedia(publicId, resourceType),
});
