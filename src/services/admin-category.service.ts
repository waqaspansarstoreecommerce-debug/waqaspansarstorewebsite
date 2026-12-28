import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { Category } from "@/types/category";
import { resolveMediaAssetIds } from "@/services/media-reference.service";

export class AdminCategoryUnavailableError extends Error {
  constructor() {
    super("Firebase Admin credentials are unavailable or category service is not configured.");
  }
}

export const adminCategoryService = Object.freeze({
  list: async (): Promise<Category[]> => {
    if (!isFirebaseAdminConfigured()) throw new AdminCategoryUnavailableError();

    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("categories").limit(100).get();

    return snapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        name: String(data.name || ""),
        slug: String(data.slug || ""),
        shortDescription: typeof data.shortDescription === "string" ? data.shortDescription : undefined,
        fullDescription: typeof data.fullDescription === "string" ? data.fullDescription : undefined,
        description: typeof data.description === "string" ? data.description : undefined,
        image: typeof data.image === "string" ? data.image : undefined,
        displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : undefined,
        status: data.status === "inactive" ? "inactive" : "active",
        seoTitle: typeof data.seoTitle === "string" ? data.seoTitle : undefined,
        seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : undefined,
        imageAssetId: typeof data.imageAssetId === "string" ? data.imageAssetId : null,
        imageAltText: typeof data.imageAltText === "string" ? data.imageAltText : undefined,
      } satisfies Category;
    });
  },

  getById: async (categoryId: string): Promise<Category | null> => {
    if (!isFirebaseAdminConfigured()) throw new AdminCategoryUnavailableError();

    const firestore = getFirestore(getFirebaseAdminApp());
    const document = await firestore.collection("categories").doc(categoryId).get();
    if (!document.exists) return null;

    const data = document.data();
    return {
      id: document.id,
      name: String(data?.name || ""),
      slug: String(data?.slug || ""),
      shortDescription: typeof data?.shortDescription === "string" ? data.shortDescription : undefined,
      fullDescription: typeof data?.fullDescription === "string" ? data.fullDescription : undefined,
      description: typeof data?.description === "string" ? data.description : undefined,
      image: typeof data?.image === "string" ? data.image : undefined,
      displayOrder: typeof data?.displayOrder === "number" ? data.displayOrder : undefined,
      status: data?.status === "inactive" ? "inactive" : "active",
      seoTitle: typeof data?.seoTitle === "string" ? data.seoTitle : undefined,
      seoDescription: typeof data?.seoDescription === "string" ? data.seoDescription : undefined,
      imageAssetId: typeof data?.imageAssetId === "string" ? data.imageAssetId : null,
      imageAltText: typeof data?.imageAltText === "string" ? data.imageAltText : undefined,
    };
  },

  create: async (value: Partial<Category>, adminUid: string): Promise<string> => {
    if (!isFirebaseAdminConfigured()) throw new AdminCategoryUnavailableError();

    const app = getFirebaseAdminApp();
    const firestore = getFirestore(app);

    if (typeof value.imageAssetId === "string") {
      const assets = await resolveMediaAssetIds(app, [value.imageAssetId]);
      const asset = assets[0];
      if (!asset || asset.resourceType !== "image") throw new Error("Category image must be an image asset.");
      value.image = asset.secureUrl;
    } else if (typeof value.image === "string" && value.image) {
      if (!/^https:\/\/(www\.)?waqaspansar\.store\/category-images\/[a-z0-9-]+\.jpg$/.test(value.image)) {
        throw new Error("New category images must be selected from the verified Media Library.");
      }
    }

    const duplicateName = await firestore.collection("categories").where("name", "==", value.name).limit(1).get();
    if (!duplicateName.empty) throw new Error("A category with this name already exists.");

    const duplicateSlug = await firestore.collection("categories").where("slug", "==", value.slug).limit(1).get();
    if (!duplicateSlug.empty) throw new Error("A category with this slug already exists.");

    const timestamp = Timestamp.now();
    const document = await firestore.collection("categories").add({
      ...value,
      createdAt: timestamp,
      updatedAt: timestamp,
      updatedBy: adminUid,
    });

    return document.id;
  },

  update: async (categoryId: string, value: Partial<Category>, adminUid: string): Promise<void> => {
    if (!isFirebaseAdminConfigured()) throw new AdminCategoryUnavailableError();

    const app = getFirebaseAdminApp();
    const firestore = getFirestore(app);
    const reference = firestore.collection("categories").doc(categoryId);
    const existing = await reference.get();
    if (!existing.exists) throw new Error("Category not found.");

    if (typeof value.imageAssetId === "string") {
      const assets = await resolveMediaAssetIds(app, [value.imageAssetId]);
      const asset = assets[0];
      if (!asset || asset.resourceType !== "image") throw new Error("Category image must be an image asset.");
      value.image = asset.secureUrl;
    } else if (typeof value.image === "string" && value.image && value.image !== existing.data()?.image) {
      if (!/^https:\/\/(www\.)?waqaspansar\.store\/category-images\/[a-z0-9-]+\.jpg$/.test(value.image)) {
        throw new Error("Category image changes must use the verified Media Library.");
      }
    }

    if (value.name && value.name !== existing.data()?.name) {
      const duplicateName = await firestore.collection("categories").where("name", "==", value.name).limit(1).get();
      if (!duplicateName.empty) throw new Error("A category with this name already exists.");
    }

    if (value.slug && value.slug !== existing.data()?.slug) {
      const duplicateSlug = await firestore.collection("categories").where("slug", "==", value.slug).limit(1).get();
      if (!duplicateSlug.empty) throw new Error("A category with this slug already exists.");
    }

    await reference.set({
      ...value,
      updatedAt: Timestamp.now(),
      updatedBy: adminUid,
    }, { merge: true });
  },

  deactivate: async (categoryId: string, adminUid: string): Promise<void> => {
    if (!isFirebaseAdminConfigured()) throw new AdminCategoryUnavailableError();

    const firestore = getFirestore(getFirebaseAdminApp());
    await firestore.collection("categories").doc(categoryId).set({
      status: "inactive",
      updatedAt: Timestamp.now(),
      updatedBy: adminUid,
    }, { merge: true });
  },

  deleteSafely: async (categoryId: string, adminUid: string): Promise<{ archived: boolean }> => {
    if (!isFirebaseAdminConfigured()) throw new AdminCategoryUnavailableError();

    const firestore = getFirestore(getFirebaseAdminApp());
    const category = await firestore.collection("categories").doc(categoryId).get();
    if (!category.exists) throw new Error("Category not found.");
    const slug = typeof category.data()?.slug === "string" ? category.data()?.slug as string : categoryId;
    const [linkedById, linkedBySlug] = await Promise.all([
      firestore.collection("products").where("categoryId", "==", categoryId).limit(1).get(),
      firestore.collection("products").where("categoryId", "==", slug).limit(1).get(),
    ]);

    if (!linkedById.empty || !linkedBySlug.empty) {
      await firestore.collection("categories").doc(categoryId).set({
        status: "inactive",
        updatedAt: Timestamp.now(),
        updatedBy: adminUid,
      }, { merge: true });
      return { archived: true };
    }

    await firestore.collection("categories").doc(categoryId).delete();
    return { archived: false };
  },
});
