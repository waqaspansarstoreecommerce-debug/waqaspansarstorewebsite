import { cache } from "react";
import { getFirestore, type DocumentData, type Query, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getSanitizedFirebaseErrorDetails } from "@/lib/firebase/error-diagnostics";
import type { Product } from "@/types/product";
import type { Category } from "@/types/category";
import type { StoreCollection } from "@/types/collection";

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

function mapProduct(document: QueryDocumentSnapshot): Product | null {
  const data = document.data();
  if (data.status !== "active") return null;

  const name = typeof data.name === "string" ? data.name.trim() : "";
  const slug = typeof data.slug === "string" ? data.slug.trim().toLowerCase() : "";
  if (!name || !slug) return null;

  const price = typeof data.price === "number" && Number.isFinite(data.price) && data.price >= 0 ? data.price : undefined;
  const compareAtPrice = typeof data.compareAtPrice === "number" && Number.isFinite(data.compareAtPrice) && data.compareAtPrice >= 0
    ? data.compareAtPrice
    : undefined;

  const inventoryTracked = data.inventoryTracked === true;
  const stockQuantity = typeof data.stockQuantity === "number" && Number.isFinite(data.stockQuantity) && data.stockQuantity >= 0
    ? data.stockQuantity
    : undefined;
  const lowStockThreshold = typeof data.lowStockThreshold === "number" && Number.isInteger(data.lowStockThreshold) && data.lowStockThreshold >= 0
    ? data.lowStockThreshold
    : undefined;
  const allowBackorders = data.allowBackorders === true;

  return {
    id: document.id,
    name,
    slug,
    sku: typeof data.sku === "string" ? data.sku : undefined,
    categoryId: typeof data.categoryId === "string" ? data.categoryId : undefined,
    description: typeof data.fullDescription === "string"
      ? data.fullDescription
      : typeof data.description === "string" ? data.description : undefined,
    shortDescription: typeof data.shortDescription === "string" ? data.shortDescription : undefined,
    ingredients: typeof data.ingredients === "string" ? data.ingredients : undefined,
    howToUse: typeof data.howToUse === "string" ? data.howToUse : undefined,
    additionalInformation: typeof data.additionalInformation === "string" ? data.additionalInformation : undefined,
    price,
    compareAtPrice,
    images: Array.isArray(data.images)
      ? data.images.filter((value: unknown): value is string => typeof value === "string" && /^https:\/\//.test(value))
      : [],
    status: "active",
    inventoryTracked,
    inStock: inventoryTracked
      ? stockQuantity !== undefined
        ? stockQuantity > 0 || allowBackorders
        : false
      : false,
    stockLabel: inventoryTracked
      ? stockQuantity === undefined
        ? "Stock status unavailable"
        : stockQuantity <= 0
          ? allowBackorders ? "Backorders available" : "Out of stock"
          : lowStockThreshold !== undefined && stockQuantity <= lowStockThreshold
            ? "Low stock"
            : "In stock"
      : "Stock status unavailable",
    rating: typeof data.rating === "number" && Number.isFinite(data.rating) ? data.rating : undefined,
    reviewCount: typeof data.reviewCount === "number" && Number.isInteger(data.reviewCount) ? data.reviewCount : undefined,
    isNewArrival: data.isNewArrival === true,
    isFeatured: data.isFeatured === true,
    collectionIds: Array.isArray(data.collectionIds) ? data.collectionIds.filter((value: unknown): value is string => typeof value === "string") : [],
    tags: Array.isArray(data.tags) ? data.tags.filter((value: unknown): value is string => typeof value === "string") : [],
    attributes: data.attributes && typeof data.attributes === "object" && !Array.isArray(data.attributes) ? data.attributes as Record<string, string> : undefined,
    weightGrams: typeof data.weightGrams === "number" ? data.weightGrams : undefined,
    variants: Array.isArray(data.variants) ? data.variants : [],
    canonicalUrl: typeof data.canonicalUrl === "string" ? data.canonicalUrl : undefined,
    seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
    seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
    imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : undefined,
    videoUrl: typeof data.videoUrl === "string" && /^https:\/\//.test(data.videoUrl) ? data.videoUrl : undefined,
  };
}

export const getPublicActiveCategories = cache(async (): Promise<Category[]> => {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("categories").where("status", "==", "active").orderBy("displayOrder", "asc").get();
    const categories: Category[] = [];
    for (const document of snapshot.docs) {
      const data = document.data();
      const name = typeof data.name === "string" ? data.name.trim() : "";
      const slug = typeof data.slug === "string" ? data.slug.trim().toLowerCase() : "";
      if (!name || !slug) continue;
      categories.push({
        id: document.id,
        name,
        slug,
        description: typeof data.shortDescription === "string" && data.shortDescription
          ? data.shortDescription
          : typeof data.fullDescription === "string" ? data.fullDescription
            : typeof data.description === "string" ? data.description : undefined,
        shortDescription: typeof data.shortDescription === "string" ? data.shortDescription : undefined,
        fullDescription: typeof data.fullDescription === "string" ? data.fullDescription : undefined,
        image: typeof data.image === "string" && /^https:\/\//.test(data.image) ? data.image : undefined,
        displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : undefined,
        status: "active",
        seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
        seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
        imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : undefined,
      } satisfies Category);
    }
    return categories;
  } catch (error) {
    console.error(
      "Public category catalog query failed.",
      getSanitizedFirebaseErrorDetails(error),
    );
    return [];
  }
});

export const getPublicActiveProducts = cache(async (): Promise<Product[]> => {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("products").where("status", "==", "active").get();
    return snapshot.docs.map(mapProduct).filter((product): product is Product => product !== null);
  } catch {
    return [];
  }
});

export async function getPublicProductBySlug(slug: string): Promise<Product | null> {
  if (!isFirebaseAdminConfigured()) return null;
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("products").where("slug", "==", slug).where("status", "==", "active").limit(1).get();
    if (snapshot.empty) return null;
    return mapProduct(snapshot.docs[0]);
  } catch {
    return null;
  }
}

export async function getPublicProductsBySlugs(slugs: string[]): Promise<Product[]> {
  if (slugs.length === 0) return [];
  if (!isFirebaseAdminConfigured()) {
    throw new Error("Firebase Admin is not configured for public product lookup.");
  }
  const firestore = getFirestore(getFirebaseAdminApp());
  const uniqueSlugs = Array.from(new Set(slugs.filter((slug) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))));
  const batches: string[][] = [];
  for (let index = 0; index < uniqueSlugs.length; index += 30) batches.push(uniqueSlugs.slice(index, index + 30));
  const snapshots = await Promise.all(batches.map((batch) => firestore.collection("products")
    .where("status", "==", "active")
    .where("slug", "in", batch)
    .get()));
  const bySlug = new Map<string, Product>();
  for (const snapshot of snapshots) {
    for (const document of snapshot.docs) {
      const product = mapProduct(document);
      if (product) bySlug.set(product.slug, product);
    }
  }
  return uniqueSlugs.flatMap((slug) => bySlug.has(slug) ? [bySlug.get(slug)!] : []);
}

export interface PublicCatalogPage {
  products: Product[];
  nextCursor: string | null;
}

export interface PublicCatalogPageInput {
  search: string;
  categoryId: string;
  sort: "default" | "name-asc" | "name-desc" | "price-asc" | "price-desc";
  limit: number;
  cursor: string;
}

function encodeCatalogCursor(documentId: string): string {
  return Buffer.from(documentId, "utf8").toString("base64url");
}

function decodeCatalogCursor(cursor: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) return null;
  try {
    const id = Buffer.from(cursor, "base64url").toString("utf8");
    const normalized = encodeCatalogCursor(id);
    return id.length > 0 && normalized === cursor ? id : null;
  } catch {
    return null;
  }
}

export async function getPublicCatalogPage(input: PublicCatalogPageInput): Promise<PublicCatalogPage> {
  if (!isFirebaseAdminConfigured()) {
    throw new Error("Firebase Admin is not configured for the public catalog.");
  }

  const firestore = getFirestore(getFirebaseAdminApp());
  const search = input.search.trim().toLowerCase();
  const cursorId = input.cursor ? decodeCatalogCursor(input.cursor) : null;
  if (input.cursor && !cursorId) throw new Error("Invalid pagination cursor.");
  let categoryValues: string[] = [];
  if (input.categoryId !== "all") {
    categoryValues = [input.categoryId];
    const categorySnapshot = await firestore.collection("categories").doc(input.categoryId).get();
    const legacySlug = categorySnapshot.data()?.slug;
    if (typeof legacySlug === "string" && legacySlug && !categoryValues.includes(legacySlug)) categoryValues.push(legacySlug);
  }

  if (search) {
    const matches: QueryDocumentSnapshot[] = [];
    let scanCursor: QueryDocumentSnapshot | null = null;

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("products").doc(cursorId).get();
      if (!cursorSnapshot.exists) throw new Error("Pagination cursor is no longer valid.");
      scanCursor = cursorSnapshot as QueryDocumentSnapshot;
    }

    while (matches.length <= input.limit) {
      let query: Query<DocumentData, DocumentData> = firestore.collection("products");
      if (input.sort === "name-desc") {
        query = query.orderBy("name", "desc").orderBy("__name__", "desc");
      } else if (input.sort === "price-asc") {
        query = query.orderBy("price", "asc").orderBy("__name__", "asc");
      } else if (input.sort === "price-desc") {
        query = query.orderBy("price", "desc").orderBy("__name__", "desc");
      } else if (input.sort === "name-asc") {
        query = query.orderBy("name", "asc").orderBy("__name__", "asc");
      } else {
        query = query.orderBy("createdAt", "desc").orderBy("__name__", "desc");
      }

      query = query.where("status", "==", "active");
      if (categoryValues.length > 0) query = query.where("categoryId", "in", categoryValues);
      if (scanCursor) query = query.startAfter(scanCursor);

      const snapshot = await query.limit(100).get();
      if (snapshot.empty) break;

      for (const document of snapshot.docs) {
        const data = document.data();
        const searchable = [
          typeof data.name === "string" ? data.name : "",
          typeof data.sku === "string" ? data.sku : "",
          typeof data.slug === "string" ? data.slug : "",
          document.id,
        ].some((value) => value.toLowerCase().includes(search));

        if (searchable) {
          matches.push(document);
          if (matches.length > input.limit) break;
        }
      }

      if (matches.length > input.limit) break;
      if (snapshot.docs.length < 100) break;
      scanCursor = snapshot.docs[snapshot.docs.length - 1];
    }

    const hasMore = matches.length > input.limit;
    const pageDocuments = matches.slice(0, input.limit);
    const last = pageDocuments[pageDocuments.length - 1];
    return {
      products: pageDocuments.map(mapProduct).filter((product): product is Product => product !== null),
      nextCursor: hasMore && last ? encodeCatalogCursor(last.id) : null,
    };
  }

  let query: Query<DocumentData, DocumentData> = firestore.collection("products");
  if (input.sort === "name-desc") {
    query = query.orderBy("name", "desc").orderBy("__name__", "desc");
  } else if (input.sort === "price-asc") {
    query = query.orderBy("price", "asc").orderBy("__name__", "asc");
  } else if (input.sort === "price-desc") {
    query = query.orderBy("price", "desc").orderBy("__name__", "desc");
  } else if (input.sort === "name-asc") {
    query = query.orderBy("name", "asc").orderBy("__name__", "asc");
  } else {
    query = query.orderBy("createdAt", "desc").orderBy("__name__", "desc");
  }

  query = query.where("status", "==", "active");
  if (categoryValues.length > 0) query = query.where("categoryId", "in", categoryValues);

  if (cursorId) {
    const cursorSnapshot = await firestore.collection("products").doc(cursorId).get();
    if (!cursorSnapshot.exists) throw new Error("Pagination cursor is no longer valid.");
    query = query.startAfter(cursorSnapshot);
  }

  const snapshot = await query.limit(input.limit + 1).get();
  const hasMore = snapshot.docs.length > input.limit;
  const pageDocuments = snapshot.docs.slice(0, input.limit);
  const last = pageDocuments[pageDocuments.length - 1];

  return {
    products: pageDocuments.map(mapProduct).filter((product): product is Product => product !== null),
    nextCursor: hasMore && last ? encodeCatalogCursor(last.id) : null,
  };
}

export async function getPublicRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  if (!isFirebaseAdminConfigured() || !product.categoryId) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const categoryDoc = await firestore.collection("categories").doc(product.categoryId).get();
    const categorySlug = categoryDoc.exists && typeof categoryDoc.data()?.slug === "string" ? String(categoryDoc.data()?.slug) : product.categoryId;
    const snapshot = await firestore.collection("products")
      .where("status", "==", "active")
      .where("categoryId", "in", Array.from(new Set([product.categoryId, categorySlug])))
      .orderBy("createdAt", "desc")
      .limit(limit + 1)
      .get();
    return snapshot.docs
      .map(mapProduct)
      .filter((item): item is Product => item !== null && item.id !== product.id)
      .slice(0, limit);
  } catch {
    return [];
  }
}

export async function getPublicCategoryProducts(category: Category, limit = 100): Promise<Product[]> {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("products")
      .where("status", "==", "active")
      .where("categoryId", "in", Array.from(new Set([category.id, category.slug])))
      .limit(Math.min(Math.max(limit, 1), 100))
      .get();
    return snapshot.docs.map(mapProduct).filter((product): product is Product => product !== null);
  } catch {
    return [];
  }
}

export const getPublicHomepageProducts = cache(async (limit = 8): Promise<Product[]> => {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const featured = await firestore.collection("products")
      .where("status", "==", "active")
      .where("isFeatured", "==", true)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    if (!featured.empty) return featured.docs.map(mapProduct).filter((product): product is Product => product !== null);
    const latest = await firestore.collection("products")
      .where("status", "==", "active")
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    return latest.docs.map(mapProduct).filter((product): product is Product => product !== null);
  } catch {
    return [];
  }
});

export const getPublicNewArrivals = cache(async (limit = 8): Promise<Product[]> => {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("products")
      .where("status", "==", "active")
      .where("isNewArrival", "==", true)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();
    return snapshot.docs.map(mapProduct).filter((product): product is Product => product !== null);
  } catch {
    return [];
  }
});

export const getPublicActiveCollections = cache(async (): Promise<StoreCollection[]> => {
  if (!isFirebaseAdminConfigured()) return [];
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("collections")
      .where("status", "==", "active")
      .orderBy("displayOrder", "asc")
      .orderBy("__name__", "asc")
      .get();
    return snapshot.docs.flatMap((document) => {
      const data = document.data();
      const name = typeof data.name === "string" ? data.name.trim() : "";
      const slug = typeof data.slug === "string" ? data.slug.trim().toLowerCase() : document.id;
      if (!name || !slug) return [];
      return [{
        id: document.id,
        name,
        slug,
        description: typeof data.description === "string" ? data.description : undefined,
        image: typeof data.image === "string" && /^https:\/\//.test(data.image) ? data.image : undefined,
        imageAssetId: typeof data.imageAssetId === "string" ? data.imageAssetId : null,
        imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : undefined,
        productIds: [],
        displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0,
        status: "active" as const,
        seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
        seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
      }];
    });
  } catch {
    return [];
  }
});

export async function getPublicCollectionBySlug(slug: string): Promise<{ collection: StoreCollection; products: Product[] } | null> {
  if (!isFirebaseAdminConfigured()) return null;
  try {
    const firestore = getFirestore(getFirebaseAdminApp());
    const collectionSnapshot = await firestore.collection("collections").where("slug", "==", slug).where("status", "==", "active").limit(1).get();
    if (collectionSnapshot.empty) return null;
    const document = collectionSnapshot.docs[0];
    const data = document.data();
    const name = typeof data.name === "string" ? data.name.trim() : "";
    if (!name) return null;
    const productSnapshot = await firestore.collection("products")
      .where("status", "==", "active")
      .where("collectionIds", "array-contains", document.id)
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();
    const collection: StoreCollection = {
      id: document.id,
      name,
      slug: typeof data.slug === "string" ? data.slug : document.id,
      description: typeof data.description === "string" ? data.description : undefined,
      image: typeof data.image === "string" && /^https:\/\//.test(data.image) ? data.image : undefined,
      imageAssetId: typeof data.imageAssetId === "string" ? data.imageAssetId : null,
      imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : undefined,
      productIds: [],
      displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0,
      status: "active",
      seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
      seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
    };
    return { collection, products: productSnapshot.docs.map(mapProduct).filter((product): product is Product => product !== null) };
  } catch {
    return null;
  }
}
