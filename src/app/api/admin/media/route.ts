import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { createSignedUploadAuthorization, validateMediaFile } from "@/lib/cloudinary/server";
import type { MediaCategory, MediaResourceType } from "@/types/media";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

  if (!token) return NextResponse.json({ success: false, error: "Administrator authentication is required." }, { status: 401 });
  if (!isFirebaseAdminConfigured()) return NextResponse.json({ success: false, error: "Firebase Admin configuration is unavailable." }, { status: 503 });

  try {
    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(token);
    if (decoded.admin !== true) return NextResponse.json({ success: false, error: "Unauthorized administrator." }, { status: 403 });

    let body: { category?: unknown; folder?: unknown; resourceType?: unknown; mimeType?: unknown; sizeBytes?: unknown };
    try {
      body = await request.json() as typeof body;
    } catch {
      return NextResponse.json({ success: false, error: "Invalid upload authorization request." }, { status: 400 });
    }

    const requested = typeof body.category === "string" ? body.category : body.folder;
    const categories: MediaCategory[] = ["products", "product-galleries", "categories", "product-videos", "brand-banners", "promotions"];
    if (requested !== undefined && !categories.includes(requested as MediaCategory)) {
      return NextResponse.json({ success: false, error: "Invalid media category." }, { status: 400 });
    }
    const category = (requested || "products") as MediaCategory;
    if (body.resourceType !== "image" && body.resourceType !== "video") {
      return NextResponse.json({ success: false, error: "Resource type must be image or video." }, { status: 400 });
    }
    if (typeof body.mimeType !== "string" || typeof body.sizeBytes !== "number" || !Number.isFinite(body.sizeBytes)) {
      return NextResponse.json({ success: false, error: "File type and size are required for upload authorization." }, { status: 400 });
    }
    const resourceType = body.resourceType as MediaResourceType;
    validateMediaFile(body.mimeType, body.sizeBytes, resourceType);

    const result = createSignedUploadAuthorization(category);
    return NextResponse.json({ success: true, upload: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create upload authorization.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
