import { getFirestore } from "firebase-admin/firestore";

export interface ResolvedMediaAsset {
  assetId: string;
  publicId: string;
  secureUrl: string;
  resourceType: "image" | "video";
  format: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  altText: string | null;
}

export async function resolveMediaAssetIds(app: Parameters<typeof getFirestore>[0], assetIds: string[]): Promise<ResolvedMediaAsset[]> {
  const firestore = getFirestore(app);
  const uniqueIds = Array.from(new Set(assetIds.filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim())));
  const resolved: ResolvedMediaAsset[] = [];

  for (const assetId of uniqueIds) {
    const snapshot = await firestore.collection("mediaAssets").doc(assetId).get();
    if (!snapshot.exists) throw new Error(`Selected media asset not found: ${assetId}`);

    const data = snapshot.data() || {};
    if (typeof data.secureUrl !== "string" || !data.secureUrl.startsWith("https://")) {
      throw new Error(`Selected media asset has an invalid secure URL: ${assetId}`);
    }

    resolved.push({
      assetId: snapshot.id,
      publicId: typeof data.publicId === "string" ? data.publicId : "",
      secureUrl: data.secureUrl,
      resourceType: data.resourceType === "video" ? "video" : "image",
      format: typeof data.format === "string" ? data.format : null,
      width: typeof data.width === "number" ? data.width : null,
      height: typeof data.height === "number" ? data.height : null,
      bytes: typeof data.bytes === "number" ? data.bytes : null,
      altText: typeof data.altText === "string" ? data.altText : null,
    });
  }

  return resolved;
}
