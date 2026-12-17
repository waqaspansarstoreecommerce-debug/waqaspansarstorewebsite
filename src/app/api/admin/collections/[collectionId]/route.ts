import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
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
function toIso(value: unknown) { return typeof value === "object" && value !== null && "toDate" in value ? (value as { toDate: () => Date }).toDate().toISOString() : typeof value === "string" ? value : ""; }

export async function GET(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { collectionId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("collections").doc(collectionId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Collection not found." }, { status: 404 });
    const data = snapshot.data() || {};
    const productIds = Array.isArray(data.productIds) ? data.productIds.filter((value: unknown): value is string => typeof value === "string") : [];
    const products = await Promise.all(productIds.map(async (productId) => {
      const product = await firestore.collection("products").doc(productId).get();
      if (!product.exists) return null;
      const item = product.data() || {};
      return { id: product.id, name: typeof item.name === "string" ? item.name : "", slug: typeof item.slug === "string" ? item.slug : "", status: typeof item.status === "string" ? item.status : "draft" };
    }));
    return NextResponse.json({ success: true, collection: { id: snapshot.id, name: String(data.name || ""), slug: String(data.slug || snapshot.id), description: String(data.description || ""), image: typeof data.image === "string" ? data.image : "", imageAssetId: typeof data.imageAssetId === "string" ? data.imageAssetId : null, imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : "", displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0, status: data.status === "inactive" ? "inactive" : "active", seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : "", seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : "", productIds, createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt) }, products: products.filter(Boolean) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load collection.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { collectionId } = await params;
    const body = await request.json() as Record<string, unknown>;
    const validation = validateCollectionInput(body);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct collection fields.", fields: validation.fields }, { status: 400 });
    const value = validation.value;
    if (value.slug !== collectionId) return NextResponse.json({ success: false, error: "Collection slug cannot be changed after creation." }, { status: 409 });

    if (value.imageAssetId) {
      const [asset] = await resolveMediaAssetIds(admin.app, [value.imageAssetId]);
      if (!asset || asset.resourceType !== "image") return NextResponse.json({ success: false, error: "Collection image must be a verified image asset." }, { status: 400 });
      value.image = asset.secureUrl;
    }

    const firestore = getFirestore(admin.app);
    const collectionRef = firestore.collection("collections").doc(collectionId);
    await firestore.runTransaction(async (transaction) => {
      const collectionSnapshot = await transaction.get(collectionRef);
      if (!collectionSnapshot.exists) throw new Error("CollectionNotFound");
      const previousProductIds = Array.isArray(collectionSnapshot.data()?.productIds) ? collectionSnapshot.data()?.productIds as string[] : [];
      const nextProductIds = value.productIds || [];
      const allIds = Array.from(new Set([...previousProductIds, ...nextProductIds]));
      const productRefs = allIds.map((id) => firestore.collection("products").doc(id));
      const productSnapshots = await Promise.all(productRefs.map((ref) => transaction.get(ref)));
      for (let index = 0; index < productSnapshots.length; index += 1) {
        if (nextProductIds.includes(allIds[index]) && !productSnapshots[index].exists) throw new Error("InvalidCollectionProduct");
      }

      const timestamp = Timestamp.now();
      transaction.update(collectionRef, { ...value, updatedAt: timestamp, updatedBy: admin.uid });
      for (let index = 0; index < productSnapshots.length; index += 1) {
        const productSnapshot = productSnapshots[index];
        if (!productSnapshot.exists) continue;
        const productData = productSnapshot.data() || {};
        const collectionIds = new Set(Array.isArray(productData.collectionIds) ? productData.collectionIds as string[] : []);
        if (nextProductIds.includes(allIds[index])) collectionIds.add(collectionId);
        else collectionIds.delete(collectionId);
        transaction.update(productSnapshot.ref, { collectionIds: Array.from(collectionIds), updatedAt: timestamp, updatedBy: admin.uid });
      }
    });
    revalidatePath("/collections", "page");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath("/shop");
    return NextResponse.json({ success: true, message: "Collection updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof Error && error.message === "CollectionNotFound") return NextResponse.json({ success: false, error: "Collection not found." }, { status: 404 });
    if (error instanceof Error && error.message === "InvalidCollectionProduct") return NextResponse.json({ success: false, error: "One or more selected products do not exist." }, { status: 400 });
    return NextResponse.json({ success: false, error: "Unable to update collection." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ collectionId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { collectionId } = await params;
    const firestore = getFirestore(admin.app);
    const ref = firestore.collection("collections").doc(collectionId);
    const snapshot = await ref.get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Collection not found." }, { status: 404 });
    const timestamp = Timestamp.now();
    await firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(ref);
      const ids = Array.isArray(current.data()?.productIds) ? current.data()?.productIds as string[] : [];
      const products = await Promise.all(ids.map((id) => transaction.get(firestore.collection("products").doc(id))));
      transaction.update(ref, { status: "inactive", updatedAt: timestamp, updatedBy: admin.uid, archivedAt: timestamp });
      for (const product of products) {
        if (!product.exists) continue;
        const data = product.data() || {};
        const collectionIds = Array.isArray(data.collectionIds) ? (data.collectionIds as string[]).filter((id) => id !== collectionId) : [];
        transaction.update(product.ref, { collectionIds, updatedAt: timestamp, updatedBy: admin.uid });
      }
    });
    revalidatePath("/collections", "page");
    revalidatePath("/collections/[slug]", "page");
    revalidatePath("/shop");
    return NextResponse.json({ success: true, message: "Collection archived and product relationships removed." });
  } catch {
    return NextResponse.json({ success: false, error: "Unable to archive collection." }, { status: 500 });
  }
}
