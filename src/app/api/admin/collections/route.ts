import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { resolveMediaAssetIds } from "@/services/media-reference.service";
import { validateCollectionInput } from "@/validations/collection";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}
function encodeCursor(id: string) { return Buffer.from(id, "utf8").toString("base64url"); }
function decodeCursor(cursor: string) { try { const id = Buffer.from(cursor, "base64url").toString("utf8"); return id && encodeCursor(id) === cursor ? id : null; } catch { return null; } }
function toIso(value: unknown) { return typeof value === "object" && value !== null && "toDate" in value ? (value as { toDate: () => Date }).toDate().toISOString() : typeof value === "string" ? value : ""; }
function mapCollection(document: QueryDocumentSnapshot) {
  const data = document.data();
  return { id: document.id, name: String(data.name || ""), slug: String(data.slug || document.id), description: typeof data.description === "string" ? data.description : "", image: typeof data.image === "string" ? data.image : "", imageAssetId: typeof data.imageAssetId === "string" ? data.imageAssetId : null, imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : "", productIds: Array.isArray(data.productIds) ? data.productIds : [], displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0, status: data.status === "inactive" ? "inactive" : "active", seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : "", seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : "", createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = searchParams.get("status") || "all";
    const limit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return NextResponse.json({ success: false, error: "Limit must be an integer from 1 to 100." }, { status: 400 });
    if (!(["all", "active", "inactive"] as string[]).includes(status)) return NextResponse.json({ success: false, error: "Invalid status filter." }, { status: 400 });
    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const matches: QueryDocumentSnapshot[] = [];
    let scanCursor: QueryDocumentSnapshot | null = null;
    if (cursorId) {
      const snap = await firestore.collection("collections").doc(cursorId).get();
      if (!snap.exists) return NextResponse.json({ success: false, error: "Pagination cursor not found." }, { status: 400 });
      scanCursor = snap as QueryDocumentSnapshot;
    }

    while (matches.length <= limit) {
      let query = firestore.collection("collections").orderBy("displayOrder", "asc").orderBy("__name__", "asc");
      if (status !== "all") query = query.where("status", "==", status);
      if (scanCursor) query = query.startAfter(scanCursor);
      const snapshot = await query.limit(search ? 100 : limit + 1).get();
      if (snapshot.empty) break;
      for (const document of snapshot.docs) {
        const data = document.data();
        if (search && !`${data.name || ""} ${data.slug || document.id}`.toLowerCase().includes(search)) continue;
        matches.push(document);
        if (matches.length > limit) break;
      }
      if (matches.length > limit || snapshot.docs.length < (search ? 100 : limit + 1)) break;
      scanCursor = snapshot.docs[snapshot.docs.length - 1];
    }

    const page = matches.slice(0, limit);
    const last = page[page.length - 1];
    return NextResponse.json({ success: true, collections: page.map(mapCollection), nextCursor: matches.length > limit && last ? encodeCursor(last.id) : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load collections.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const validation = validateCollectionInput(body);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct collection fields.", fields: validation.fields }, { status: 400 });
    const value = validation.value;
    if (!value.slug) return NextResponse.json({ success: false, error: "A valid collection slug is required." }, { status: 400 });
    const collectionSlug = value.slug;
    const firestore = getFirestore(admin.app);

    if (value.imageAssetId) {
      const [asset] = await resolveMediaAssetIds(admin.app, [value.imageAssetId]);
      if (!asset || asset.resourceType !== "image") return NextResponse.json({ success: false, error: "Collection image must be a verified image asset." }, { status: 400 });
      value.image = asset.secureUrl;
    }

    const productRefs = (value.productIds || []).map((productId) => firestore.collection("products").doc(productId));
    const collectionRef = firestore.collection("collections").doc(collectionSlug);
    const timestamp = Timestamp.now();
    await firestore.runTransaction(async (transaction) => {
      const existing = await transaction.get(collectionRef);
      if (existing.exists) throw new Error("DuplicateCollectionSlug");
      const productSnapshots = await Promise.all(productRefs.map((ref) => transaction.get(ref)));
      if (productSnapshots.some((snapshot) => !snapshot.exists)) throw new Error("InvalidCollectionProduct");
      transaction.create(collectionRef, { ...value, createdAt: timestamp, updatedAt: timestamp, createdBy: admin.uid, updatedBy: admin.uid });
      for (const snapshot of productSnapshots) {
        const product = snapshot.data() || {};
        const collectionIds = new Set(Array.isArray(product.collectionIds) ? product.collectionIds as string[] : []);
        collectionIds.add(collectionSlug);
        transaction.update(snapshot.ref, { collectionIds: Array.from(collectionIds), updatedAt: timestamp, updatedBy: admin.uid });
      }
    });

    revalidatePath("/collections", "page");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath("/shop");
    return NextResponse.json({ success: true, collectionId: collectionSlug, message: "Collection created." }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof Error && error.message === "DuplicateCollectionSlug") return NextResponse.json({ success: false, error: "A collection with this slug already exists." }, { status: 409 });
    if (error instanceof Error && error.message === "InvalidCollectionProduct") return NextResponse.json({ success: false, error: "One or more selected products do not exist." }, { status: 400 });
    return NextResponse.json({ success: false, error: "Unable to create collection." }, { status: 500 });
  }
}
