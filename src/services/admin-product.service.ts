import { FieldPath, FieldValue, getFirestore, Timestamp, type DocumentData, type Query, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { Product } from "@/types/product";
import { resolveMediaAssetIds } from "@/services/media-reference.service";

export interface ProductListResult {
  products: Product[];
  nextCursor: string | null;
}

export interface ProductListOptions {
  search?: string;
  status?: string;
  categoryId?: string;
  sort?: "name" | "price" | "updated";
  direction?: "asc" | "desc";
  limit?: number;
  cursor?: string;
}

function encodeCursor(id: string) {
  return Buffer.from(id, "utf8").toString("base64url");
}

function decodeCursor(cursor: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) return null;
  try {
    const id = Buffer.from(cursor, "base64url").toString("utf8");
    return id && encodeCursor(id) === cursor ? id : null;
  } catch {
    return null;
  }
}

function mapAdminProduct(document: QueryDocumentSnapshot): Product {
  const data = document.data();
  return {
    id: document.id,
    name: String(data.name || ""),
    slug: String(data.slug || ""),
    sku: typeof data.sku === "string" ? data.sku : undefined,
    categoryId: typeof data.categoryId === "string" ? data.categoryId : undefined,
    description: typeof data.description === "string" ? data.description : undefined,
    shortDescription: typeof data.shortDescription === "string" ? data.shortDescription : undefined,
    price: typeof data.price === "number" ? data.price : undefined,
    compareAtPrice: typeof data.compareAtPrice === "number" ? data.compareAtPrice : undefined,
    images: Array.isArray(data.images) ? data.images.filter((value: unknown) => typeof value === "string") : [],
    status: data.status === "draft" || data.status === "inactive" ? data.status : "active",
    stockQuantity: typeof data.stockQuantity === "number" ? data.stockQuantity : undefined,
    inventoryTracked: data.inventoryTracked === true,
    lowStockThreshold: typeof data.lowStockThreshold === "number" ? data.lowStockThreshold : undefined,
    allowBackorders: data.allowBackorders === true,
    inventoryLastUpdatedAt: typeof data.inventoryLastUpdatedAt?.toDate === "function" ? data.inventoryLastUpdatedAt.toDate().toISOString() : undefined,
    inStock: typeof data.stockQuantity === "number" ? data.stockQuantity > 0 : undefined,
    seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
    seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
    mainImageAssetId: typeof data.mainImageAssetId === "string" ? data.mainImageAssetId : null,
    galleryAssetIds: Array.isArray(data.galleryAssetIds) ? data.galleryAssetIds : [],
    imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : undefined,
    collectionIds: Array.isArray(data.collectionIds) ? data.collectionIds : [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    attributes: data.attributes && typeof data.attributes === "object" ? data.attributes : undefined,
    weightGrams: typeof data.weightGrams === "number" ? data.weightGrams : undefined,
    variants: Array.isArray(data.variants) ? data.variants : [],
    isFeatured: data.isFeatured === true,
    isNewArrival: data.isNewArrival === true,
    createdAt: typeof data.createdAt?.toDate === "function" ? data.createdAt.toDate().toISOString() : undefined,
    updatedAt: typeof data.updatedAt?.toDate === "function" ? data.updatedAt.toDate().toISOString() : undefined,
  };
}

export class AdminProductUnavailableError extends Error {
  constructor() {
    super("Firebase Admin credentials are unavailable or the product service is not configured.");
  }
}

function persistedProductFields(value: Partial<Product>): Partial<Product> {
  const {
    clearImages: _clearImages,
    clearVideo: _clearVideo,
    mediaAssetIds: _mediaAssetIds,
    ...persisted
  } = value;
  return Object.fromEntries(Object.entries(persisted).filter(([, fieldValue]) => fieldValue !== undefined)) as Partial<Product>;
}

export const adminProductService = Object.freeze({
  list: async (options: ProductListOptions = {}): Promise<ProductListResult> => {
    if (!isFirebaseAdminConfigured()) throw new AdminProductUnavailableError();

    const app = getFirebaseAdminApp();
    const firestore = getFirestore(app);
    const limit = options.limit ?? 25;
    const search = (options.search || "").trim().toLowerCase();
    const sort = options.sort || "name";
    const direction = options.direction || "asc";
    const cursorId = options.cursor ? decodeCursor(options.cursor) : null;
    if (options.cursor && !cursorId) throw new Error("Invalid product pagination cursor.");

    let cursorSnapshot: QueryDocumentSnapshot | null = null;
    if (cursorId) {
      const snapshot = await firestore.collection("products").doc(cursorId).get();
      if (!snapshot.exists) throw new Error("Product pagination cursor is no longer valid.");
      cursorSnapshot = snapshot as QueryDocumentSnapshot;
    }

    const makeQuery = (after: QueryDocumentSnapshot | null): Query<DocumentData, DocumentData> => {
      let query: Query<DocumentData, DocumentData> = firestore.collection("products");
      if (options.status && options.status !== "all") query = query.where("status", "==", options.status);
      if (options.categoryId && options.categoryId !== "all") query = query.where("categoryId", "==", options.categoryId);
      const field = sort === "name" ? "name" : sort === "price" ? "price" : "updatedAt";
      query = query.orderBy(field, direction).orderBy(FieldPath.documentId(), direction);
      return after ? query.startAfter(after) : query;
    };

    const matches: QueryDocumentSnapshot[] = [];
    let scanCursor = cursorSnapshot;
    while (matches.length <= limit) {
      const snapshot = await makeQuery(scanCursor).limit(search ? 100 : limit + 1).get();
      if (snapshot.empty) break;
      for (const document of snapshot.docs) {
        if (search) {
          const data = document.data();
          const haystack = [document.id, data.name, data.sku, data.slug]
            .filter((value): value is string => typeof value === "string")
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(search)) continue;
        }
        matches.push(document);
        if (matches.length > limit) break;
      }
      if (matches.length > limit || snapshot.docs.length < (search ? 100 : limit + 1)) break;
      scanCursor = snapshot.docs[snapshot.docs.length - 1];
    }

    const hasMore = matches.length > limit;
    const page = matches.slice(0, limit);
    const last = page[page.length - 1];
    return {
      products: page.map(mapAdminProduct),
      nextCursor: hasMore && last ? encodeCursor(last.id) : null,
    };
  },

  getById: async (productId: string): Promise<Product | null> => {
    if (!isFirebaseAdminConfigured()) throw new AdminProductUnavailableError();

    const firestore = getFirestore(getFirebaseAdminApp());
    const document = await firestore.collection("products").doc(productId).get();
    if (!document.exists) return null;

    return mapAdminProduct(document as QueryDocumentSnapshot);
  },

  create: async (value: Partial<Product>, adminUid: string): Promise<string> => {
    if (!isFirebaseAdminConfigured()) throw new AdminProductUnavailableError();

    const app = getFirebaseAdminApp();
    const firestore = getFirestore(app);
    const timestamp = Timestamp.now();

    const selectedIds = Array.from(new Set([
      ...(typeof value.mainImageAssetId === "string" ? [value.mainImageAssetId] : []),
      ...(Array.isArray(value.galleryAssetIds) ? value.galleryAssetIds : []),
    ]));
    if (selectedIds.length > 0) {
      const assets = await resolveMediaAssetIds(app, selectedIds);
      const invalid = assets.find((asset) => asset.resourceType !== "image");
      if (invalid) throw new Error("Product media selections must be images.");

      const resolvedById = new Map(assets.map((asset) => [asset.assetId, asset.secureUrl]));
      const galleryUrls = (value.galleryAssetIds || []).map((assetId) => resolvedById.get(assetId)).filter((url): url is string => Boolean(url));
      const mainUrl = typeof value.mainImageAssetId === "string" ? resolvedById.get(value.mainImageAssetId) : undefined;
      value.images = [...(mainUrl ? [mainUrl] : []), ...galleryUrls];
    } else if (Array.isArray(value.images) && value.images.length > 0) {
      throw new Error("New product images must be selected from the verified Media Library.");
    }

    if (value.videoAssetId) {
      const [asset] = await resolveMediaAssetIds(app, [value.videoAssetId]);
      if (!asset || asset.resourceType !== "video") throw new Error("Product video must use a verified video asset.");
      value.videoUrl = asset.secureUrl;
    }
    if (value.clearVideo) {
      value.videoUrl = "";
      value.videoAssetId = null;
    }
    if (value.clearImages) value.images = [];
    if (value.clearImages) {
      value.mainImageAssetId = null;
      value.galleryAssetIds = [];
    }
    if (value.videoUrl && !value.videoAssetId) throw new Error("Product videos must be selected from the verified Media Library.");

    const collectionIds = Array.from(new Set(value.collectionIds || []));
    const collectionRefs = collectionIds.map((id) => firestore.collection("collections").doc(id));
    const productRef = firestore.collection("products").doc();
    const categoryRef = firestore.collection("categories").doc(String(value.categoryId || ""));
    let categorySnapshot = await categoryRef.get();
    if (!categorySnapshot.exists) {
      const bySlug = await firestore.collection("categories").where("slug", "==", value.categoryId).limit(1).get();
      if (bySlug.empty) throw new Error("Selected category does not exist.");
      categorySnapshot = bySlug.docs[0];
      value.categoryId = categorySnapshot.id;
    }
    if (value.status === "active" && categorySnapshot.data()?.status === "inactive") {
      throw new Error("Active products must be assigned to an active category.");
    }

    await firestore.runTransaction(async (transaction) => {
      const slugQuery = firestore.collection("products").where("slug", "==", value.slug).limit(1);
      const skuQuery = value.sku ? firestore.collection("products").where("sku", "==", value.sku).limit(1) : null;
      const [slugMatches, skuMatches, collectionSnapshots] = await Promise.all([
        transaction.get(slugQuery),
        skuQuery ? transaction.get(skuQuery) : Promise.resolve(null),
        Promise.all(collectionRefs.map((ref) => transaction.get(ref))),
      ]);
      if (!slugMatches.empty) throw new Error("A product with this slug already exists.");
      if (skuMatches && !skuMatches.empty) throw new Error("A product with this SKU already exists.");
      if (collectionSnapshots.some((snapshot) => !snapshot.exists)) throw new Error("One or more selected collections do not exist.");

      const productFields = persistedProductFields(value);
      transaction.create(productRef, {
        ...productFields,
        collectionIds,
        createdAt: timestamp,
        updatedAt: timestamp,
        updatedBy: adminUid,
      });
      for (const collectionRef of collectionRefs) {
        transaction.update(collectionRef, { productIds: FieldValue.arrayUnion(productRef.id), updatedAt: timestamp, updatedBy: adminUid });
      }
    });

    return productRef.id;
  },

  update: async (productId: string, value: Partial<Product>, adminUid: string): Promise<void> => {
    if (!isFirebaseAdminConfigured()) throw new AdminProductUnavailableError();

    const app = getFirebaseAdminApp();
    const firestore = getFirestore(app);
    const reference = firestore.collection("products").doc(productId);
    const existing = await reference.get();
    if (!existing.exists) throw new Error("Product not found.");

    const selectedIds = Array.from(new Set([
      ...(typeof value.mainImageAssetId === "string" ? [value.mainImageAssetId] : []),
      ...(Array.isArray(value.galleryAssetIds) ? value.galleryAssetIds : []),
    ]));
    if (selectedIds.length > 0) {
      const assets = await resolveMediaAssetIds(app, selectedIds);
      const invalid = assets.find((asset) => asset.resourceType !== "image");
      if (invalid) throw new Error("Product media selections must be images.");

      const resolvedById = new Map(assets.map((asset) => [asset.assetId, asset.secureUrl]));
      const galleryUrls = (value.galleryAssetIds || []).map((assetId) => resolvedById.get(assetId)).filter((url): url is string => Boolean(url));
      const mainUrl = typeof value.mainImageAssetId === "string" ? resolvedById.get(value.mainImageAssetId) : undefined;
      const existingImages = Array.isArray(existing.data()?.images) ? existing.data()?.images as string[] : [];
      if (mainUrl) value.images = [mainUrl, ...(value.galleryAssetIds !== undefined ? galleryUrls : existingImages.slice(1))];
      else if (value.galleryAssetIds !== undefined) value.images = [...existingImages.slice(0, 1), ...galleryUrls];
    } else {
      delete value.images;
    }
    if (value.clearImages) value.images = [];
    if (value.clearImages) {
      value.mainImageAssetId = null;
      value.galleryAssetIds = [];
    }
    if (value.videoUrl && !value.videoAssetId && value.videoUrl !== existing.data()?.videoUrl) {
      throw new Error("Product videos must be selected from the verified Media Library.");
    }
    if (value.videoAssetId) {
      const [asset] = await resolveMediaAssetIds(app, [value.videoAssetId]);
      if (!asset || asset.resourceType !== "video") throw new Error("Product video must use a verified video asset.");
      value.videoUrl = asset.secureUrl;
    }
    if (value.clearVideo) {
      value.videoUrl = "";
      value.videoAssetId = null;
    }

    const oldData = existing.data() || {};
    const previousCollectionIds = Array.isArray(oldData.collectionIds) ? oldData.collectionIds as string[] : [];
    const nextCollectionIds = Array.from(new Set(value.collectionIds || previousCollectionIds));
    const affectedCollectionIds = Array.from(new Set([...previousCollectionIds, ...nextCollectionIds]));
    const collectionRefs = affectedCollectionIds.map((id) => firestore.collection("collections").doc(id));
    if (value.categoryId) {
      const categoryRef = firestore.collection("categories").doc(value.categoryId);
      let categorySnapshot = await categoryRef.get();
      if (!categorySnapshot.exists) {
        const bySlug = await firestore.collection("categories").where("slug", "==", value.categoryId).limit(1).get();
        if (bySlug.empty) throw new Error("Selected category does not exist.");
        categorySnapshot = bySlug.docs[0];
        value.categoryId = categorySnapshot.id;
      }
      if (value.status === "active" && categorySnapshot.data()?.status === "inactive") throw new Error("Active products must be assigned to an active category.");
    }

    await firestore.runTransaction(async (transaction) => {
      const current = await transaction.get(reference);
      if (!current.exists) throw new Error("Product not found.");

      const slugQuery = value.slug && value.slug !== current.data()?.slug
        ? firestore.collection("products").where("slug", "==", value.slug).limit(2)
        : null;
      const skuQuery = value.sku && value.sku !== current.data()?.sku
        ? firestore.collection("products").where("sku", "==", value.sku).limit(2)
        : null;
      const [slugMatches, skuMatches, collectionSnapshots] = await Promise.all([
        slugQuery ? transaction.get(slugQuery) : Promise.resolve(null),
        skuQuery ? transaction.get(skuQuery) : Promise.resolve(null),
        Promise.all(collectionRefs.map((ref) => transaction.get(ref))),
      ]);
      if (slugMatches?.docs.some((document) => document.id !== productId)) throw new Error("A product with this slug already exists.");
      if (skuMatches?.docs.some((document) => document.id !== productId)) throw new Error("A product with this SKU already exists.");
      for (let index = 0; index < collectionSnapshots.length; index += 1) {
        if (nextCollectionIds.includes(affectedCollectionIds[index]) && !collectionSnapshots[index].exists) {
          throw new Error("One or more selected collections do not exist.");
        }
      }

      const timestamp = Timestamp.now();
      transaction.set(reference, { ...persistedProductFields(value), collectionIds: nextCollectionIds, updatedAt: timestamp, updatedBy: adminUid }, { merge: true });
      for (let index = 0; index < collectionSnapshots.length; index += 1) {
        const collectionRef = collectionRefs[index];
        if (!collectionSnapshots[index].exists) continue;
        if (nextCollectionIds.includes(affectedCollectionIds[index])) {
          transaction.update(collectionRef, { productIds: FieldValue.arrayUnion(productId), updatedAt: timestamp, updatedBy: adminUid });
        } else {
          transaction.update(collectionRef, { productIds: FieldValue.arrayRemove(productId), updatedAt: timestamp, updatedBy: adminUid });
        }
      }
    });
  },

  archive: async (productId: string, adminUid: string): Promise<void> => {
    if (!isFirebaseAdminConfigured()) throw new AdminProductUnavailableError();

    const firestore = getFirestore(getFirebaseAdminApp());
    await firestore.collection("products").doc(productId).set({
      status: "inactive",
      archivedAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      updatedBy: adminUid,
    }, { merge: true });
  },
});
