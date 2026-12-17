import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { deleteMedia } from "@/lib/cloudinary/server";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

async function findReferences(firestore: FirebaseFirestore.Firestore, assetId: string, publicId: string, secureUrl: string) {
  const references: Array<{ collection: string; recordId: string; field: string }> = [];

  const collections = ["products", "categories", "collections", "promotionalBanners"];
  for (const collectionName of collections) {
    let cursor: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    while (true) {
      let query = firestore.collection(collectionName).orderBy("__name__").limit(200);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      if (snapshot.empty) break;

      for (const document of snapshot.docs) {
        const found = new Set<string>();
        const visit = (value: unknown, path: string): void => {
          if (value === publicId || value === secureUrl || (path.toLowerCase().endsWith("assetid") && value === assetId)) found.add(path || "root");
          if (Array.isArray(value)) value.forEach((entry, index) => visit(entry, `${path}[${index}]`));
          else if (value && typeof value === "object") {
            for (const [key, nested] of Object.entries(value as Record<string, unknown>)) visit(nested, path ? `${path}.${key}` : key);
          }
        };
        visit(document.data(), "");
        for (const field of found) {
          references.push({ collection: collectionName, recordId: document.id, field });
        }
      }

      if (snapshot.docs.length < 200) break;
      cursor = snapshot.docs[snapshot.docs.length - 1];
    }
  }

  const settings = await firestore.collection("storeSettings").doc("main").get();
  if (settings.exists) {
    const data = settings.data() || {};
    const possibleReferences = [
      ["branding.logoUrl", data.branding?.logoUrl],
      ["branding.logoAssetId", data.branding?.logoAssetId],
      ["branding.faviconUrl", data.branding?.faviconUrl],
      ["branding.faviconAssetId", data.branding?.faviconAssetId],
      ["seo.socialImageUrl", data.seo?.socialImageUrl],
      ["seo.socialImageAssetId", data.seo?.socialImageAssetId],
    ] as const;
    for (const [field, value] of possibleReferences) {
      if (value === publicId || value === secureUrl || value === assetId) references.push({ collection: "storeSettings", recordId: "main", field });
    }
  }

  return references;
}

export async function GET(request: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { assetId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("mediaAssets").doc(assetId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Media asset not found." }, { status: 404 });
    const data = snapshot.data() || {};
    return NextResponse.json({ success: true, asset: {
      id: snapshot.id,
      publicId: String(data.publicId || ""), filename: typeof data.filename === "string" ? data.filename : null, secureUrl: String(data.secureUrl || ""), resourceType: data.resourceType === "video" ? "video" : "image", format: typeof data.format === "string" ? data.format : null, width: typeof data.width === "number" ? data.width : null, height: typeof data.height === "number" ? data.height : null, bytes: typeof data.bytes === "number" ? data.bytes : null, altText: typeof data.altText === "string" ? data.altText : null, uploadedAt: timestampToString(data.uploadedAt), uploadedBy: typeof data.uploadedBy === "string" ? data.uploadedBy : null,
    } });
  } catch (error) { const message = error instanceof Error ? error.message : "Unable to load media asset."; return NextResponse.json({ success: false, error: message }, { status: 503 }); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { assetId } = await params;
    const body = await request.json() as { altText?: unknown };
    if (typeof body.altText !== "string") return NextResponse.json({ success: false, error: "Alt text must be a string." }, { status: 400 });
    const altText = body.altText.trim().slice(0, 300);
    const firestore = getFirestore(admin.app);
    const ref = firestore.collection("mediaAssets").doc(assetId);
    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("MediaAssetNotFound");
      transaction.update(ref, { altText: altText || null, updatedAt: Timestamp.now(), updatedBy: admin.uid });
    });
    return NextResponse.json({ success: true, message: "Alt text updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof Error && error.message === "MediaAssetNotFound") return NextResponse.json({ success: false, error: "Media asset not found." }, { status: 404 });
    return NextResponse.json({ success: false, error: "Unable to update alt text." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { assetId } = await params;
    const firestore = getFirestore(admin.app);
    const ref = firestore.collection("mediaAssets").doc(assetId);
    const snapshot = await ref.get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Media asset not found." }, { status: 404 });

    const data = snapshot.data() || {};
    const publicId = typeof data.publicId === "string" ? data.publicId : "";
    const secureUrl = typeof data.secureUrl === "string" ? data.secureUrl : "";
    const resourceType = data.resourceType === "video" ? "video" : "image";
    if (!publicId) return NextResponse.json({ success: false, error: "Stored public ID is missing." }, { status: 409 });

    const references = await findReferences(firestore, assetId, publicId, secureUrl);
    if (references.length > 0) {
      return NextResponse.json({ success: false, error: "This media asset is referenced and cannot be deleted.", references }, { status: 409 });
    }

    await deleteMedia(publicId, resourceType);
    await ref.delete();
    return NextResponse.json({ success: true, message: "Media asset deleted." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete media asset.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
