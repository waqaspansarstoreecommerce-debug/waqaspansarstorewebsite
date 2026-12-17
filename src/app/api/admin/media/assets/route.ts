import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { CLOUDINARY_IMAGE_LIMIT_BYTES, CLOUDINARY_VIDEO_LIMIT_BYTES, deleteMedia, verifyCloudinaryMedia } from "@/lib/cloudinary/server";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

function encodeCursor(id: string) { return Buffer.from(id, "utf8").toString("base64url"); }
function decodeCursor(cursor: string): string | null { try { const id = Buffer.from(cursor, "base64url").toString("utf8"); return id.length > 0 ? id : null; } catch { return null; } }
function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

function mapAsset(document: QueryDocumentSnapshot) {
  const data = document.data();
  return {
    id: document.id,
    assetId: document.id,
    publicId: typeof data.publicId === "string" ? data.publicId : "",
    filename: typeof data.filename === "string" ? data.filename : null,
    secureUrl: typeof data.secureUrl === "string" ? data.secureUrl : "",
    resourceType: data.resourceType === "video" ? "video" : "image",
    format: typeof data.format === "string" ? data.format : null,
    width: typeof data.width === "number" ? data.width : null,
    height: typeof data.height === "number" ? data.height : null,
    bytes: typeof data.bytes === "number" ? data.bytes : null,
    altText: typeof data.altText === "string" ? data.altText : null,
    uploadedAt: timestampToString(data.uploadedAt),
    uploadedBy: typeof data.uploadedBy === "string" ? data.uploadedBy : null,
  };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const resourceType = searchParams.get("type") || "all";
    const sort = searchParams.get("sort") || "upload-date";
    if (!["all", "image", "video"].includes(resourceType)) return NextResponse.json({ success: false, error: "Invalid media type filter." }, { status: 400 });
    if (!["upload-date", "filename"].includes(sort)) return NextResponse.json({ success: false, error: "Invalid media sort." }, { status: 400 });

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    let query = sort === "filename"
      ? firestore.collection("mediaAssets").orderBy("filenameLowercase", "asc")
      : firestore.collection("mediaAssets").orderBy("uploadedAt", "desc");
    if (resourceType !== "all") query = query.where("resourceType", "==", resourceType);

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("mediaAssets").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    let page = snapshot.docs;

    if (search) {
      page = page.filter((document) => {
        const data = document.data();
        const filename = typeof data.filename === "string" ? data.filename : "";
        const publicId = typeof data.publicId === "string" ? data.publicId : "";
        return filename.toLowerCase().includes(search) || publicId.toLowerCase().includes(search);
      });
    }

    const hasMore = snapshot.docs.length > requestedLimit;
    page = page.slice(0, requestedLimit);
    const last = page[page.length - 1];

    return NextResponse.json({ success: true, assets: page.map(mapAsset), nextCursor: hasMore && last ? encodeCursor(last.id) : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load media assets.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const body = await request.json() as {
      publicId?: unknown;
      filename?: unknown;
      secureUrl?: unknown;
      resourceType?: unknown;
      format?: unknown;
      width?: unknown;
      height?: unknown;
      bytes?: unknown;
      altText?: unknown;
    };

    if (typeof body.publicId !== "string" || !body.publicId.trim()) return NextResponse.json({ success: false, error: "Public ID is required." }, { status: 400 });
    if (body.resourceType !== "image" && body.resourceType !== "video") return NextResponse.json({ success: false, error: "Resource type must be image or video." }, { status: 400 });
    const publicId = body.publicId.trim();
    const verified = await verifyCloudinaryMedia(publicId, body.resourceType);
    const format = (verified.format || "").toLowerCase();
    const allowedFormats = verified.resourceType === "image"
      ? new Set(["jpg", "jpeg", "png", "webp", "avif"])
      : new Set(["mp4", "webm", "mov"]);
    const sizeLimit = verified.resourceType === "image" ? CLOUDINARY_IMAGE_LIMIT_BYTES : CLOUDINARY_VIDEO_LIMIT_BYTES;
    if (!allowedFormats.has(format) || verified.bytes <= 0 || verified.bytes > sizeLimit) {
      await deleteMedia(verified.publicId, verified.resourceType);
      return NextResponse.json({ success: false, error: "Uploaded file type or size is not allowed. The unapproved Cloudinary asset was removed." }, { status: 400 });
    }
    const firestore = getFirestore(admin.app);
    const uploadedAt = Timestamp.now();
    const filename = verified.filename || (typeof body.filename === "string" && body.filename.trim() ? body.filename.trim() : publicId.split("/").pop() || publicId);
    const altText = typeof body.altText === "string" && body.altText.trim() ? body.altText.trim().slice(0, 300) : null;

    const assetRef = firestore.collection("mediaAssets").doc();
    await firestore.runTransaction(async (transaction) => {
      const duplicates = await transaction.get(firestore.collection("mediaAssets").where("publicId", "==", verified.publicId).limit(1));
      if (!duplicates.empty) throw new Error("MediaAssetAlreadyRecorded");
      transaction.create(assetRef, {
        publicId: verified.publicId,
        filename,
        filenameLowercase: filename.toLowerCase(),
        secureUrl: verified.secureUrl,
        resourceType: verified.resourceType,
        format: verified.format || null,
        width: verified.width ?? null,
        height: verified.height ?? null,
        bytes: verified.bytes,
        altText,
        uploadedAt,
        uploadedBy: admin.uid,
      });
    });

    return NextResponse.json({ success: true, assetId: assetRef.id, message: "Media metadata saved." }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof Error && error.message === "MediaAssetAlreadyRecorded") return NextResponse.json({ success: false, error: "This media asset is already recorded." }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to save media metadata." }, { status: 500 });
  }
}
