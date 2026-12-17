import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import { DEFAULT_STORE_SETTINGS } from "@/config/store-settings";
import type { StoreSettings } from "@/types/store-settings";
import { resolveMediaAssetIds } from "@/services/media-reference.service";

export function mergeStoreSettings(saved: Partial<StoreSettings> | null): StoreSettings {
  if (!saved) return structuredClone(DEFAULT_STORE_SETTINGS);

  return {
    general: { ...DEFAULT_STORE_SETTINGS.general, ...(saved.general || {}) },
    contact: { ...DEFAULT_STORE_SETTINGS.contact, ...(saved.contact || {}) },
    address: { ...DEFAULT_STORE_SETTINGS.address, ...(saved.address || {}) },
    social: { ...DEFAULT_STORE_SETTINGS.social, ...(saved.social || {}) },
    branding: { ...DEFAULT_STORE_SETTINGS.branding, ...(saved.branding || {}) },
    preferences: { ...DEFAULT_STORE_SETTINGS.preferences, ...(saved.preferences || {}) },
    seo: { ...DEFAULT_STORE_SETTINGS.seo, ...(saved.seo || {}) },
  };
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const firestore = getFirestore(getFirebaseAdminApp());
  const snapshot = await firestore.collection("storeSettings").doc("main").get();
  return mergeStoreSettings(snapshot.exists ? snapshot.data() as Partial<StoreSettings> : null);
}

export async function updateStoreSettings(
  partial: Partial<StoreSettings>,
  adminUid: string,
): Promise<StoreSettings> {
  const app = getFirebaseAdminApp();
  const firestore = getFirestore(app);
  const ref = firestore.collection("storeSettings").doc("main");
  const timestamp = Timestamp.now();

  const selectedIds = [
    typeof partial.branding?.logoAssetId === "string" ? partial.branding.logoAssetId : null,
    typeof partial.branding?.faviconAssetId === "string" ? partial.branding.faviconAssetId : null,
    typeof partial.seo?.socialImageAssetId === "string" ? partial.seo.socialImageAssetId : null,
  ].filter((value): value is string => Boolean(value));

  if (selectedIds.length > 0) {
    const assets = await resolveMediaAssetIds(app, selectedIds);
    if (assets.some((asset) => asset.resourceType !== "image")) throw new Error("Store branding media selections must be images.");
    const byId = new Map(assets.map((asset) => [asset.assetId, asset.secureUrl]));
    if (partial.branding?.logoAssetId) partial.branding.logoUrl = byId.get(partial.branding.logoAssetId) || partial.branding.logoUrl;
    if (partial.branding?.faviconAssetId) partial.branding.faviconUrl = byId.get(partial.branding.faviconAssetId) || partial.branding.faviconUrl;
    if (partial.seo?.socialImageAssetId) partial.seo.socialImageUrl = byId.get(partial.seo.socialImageAssetId) || partial.seo.socialImageUrl;
  }

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = mergeStoreSettings(snapshot.exists ? snapshot.data() as Partial<StoreSettings> : null);
    const updates: Record<string, unknown> = {};

    for (const section of ["general", "contact", "address", "social", "branding", "preferences", "seo"] as const) {
      if (partial[section]) {
        updates[section] = { ...current[section], ...partial[section] };
      }
    }

    updates.updatedAt = timestamp;
    updates.updatedBy = adminUid;
    updates.version = FieldValue.increment(1);

    transaction.set(ref, updates, { merge: true });
  });

  return getStoreSettings();
}
