import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { validateBanner } from "@/validations/promotion-management";
import { resolveMediaAssetIds } from "@/services/media-reference.service";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}
function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

export async function GET(request: Request, { params }: { params: Promise<{ bannerId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { bannerId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("promotionalBanners").doc(bannerId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Banner not found." }, { status: 404 });
    const data = snapshot.data() || {};
    const history = Array.isArray(data.statusHistory) ? data.statusHistory.map((entry: unknown) => { const item = entry && typeof entry === "object" ? entry as Record<string, unknown> : {}; return { status: typeof item.status === "string" ? item.status : null, timestamp: timestampToString(item.timestamp), updatedBy: typeof item.updatedBy === "string" ? item.updatedBy : null }; }) : [];
    return NextResponse.json({ success: true, banner: { id: snapshot.id, title: String(data.title || ""), subtitle: String(data.subtitle || ""), imageUrl: String(data.imageUrl || ""), desktopImageUrl: String(data.desktopImageUrl || ""), mobileImageUrl: String(data.mobileImageUrl || ""), ctaText: String(data.ctaText || ""), ctaUrl: String(data.ctaUrl || ""), displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0, startAt: timestampToString(data.startAt), endAt: timestampToString(data.endAt), status: data.status === "inactive" ? "inactive" : "active", campaignId: typeof data.campaignId === "string" ? data.campaignId : null }, statusHistory: history });
  } catch (error) { const message = error instanceof Error ? error.message : "Unable to load banner."; return NextResponse.json({ success: false, error: message }, { status: 503 }); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ bannerId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { bannerId } = await params;
    const body = await request.json() as unknown;
    const validation = validateBanner(body as Partial<Parameters<typeof validateBanner>[0]>);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct the banner fields.", fields: validation.fields }, { status: 400 });

    const app = admin.app;
    const firestore = getFirestore(app);
    const assetIds = [validation.value.desktopImageAssetId, validation.value.mobileImageAssetId, validation.value.imageAssetId].filter((value): value is string => typeof value === "string");
    if (assetIds.length > 0) {
      const assets = await resolveMediaAssetIds(app, assetIds);
      if (assets.some((asset) => asset.resourceType !== "image")) throw new Error("BannerMediaMustBeImage");
      const byId = new Map(assets.map((asset) => [asset.assetId, asset.secureUrl]));
      if (validation.value.desktopImageAssetId) validation.value.desktopImageUrl = byId.get(validation.value.desktopImageAssetId) || validation.value.desktopImageUrl;
      if (validation.value.mobileImageAssetId) validation.value.mobileImageUrl = byId.get(validation.value.mobileImageAssetId) || validation.value.mobileImageUrl;
      if (validation.value.imageAssetId) validation.value.imageUrl = byId.get(validation.value.imageAssetId) || validation.value.imageUrl;
    }

    const ref = firestore.collection("promotionalBanners").doc(bannerId);
    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("BannerNotFound");
      const data = snapshot.data() || {};
      if (validation.value!.campaignId) {
        const campaign = await transaction.get(firestore.collection("promotionalCampaigns").doc(validation.value!.campaignId));
        if (!campaign.exists) throw new Error("BannerCampaignNotFound");
      }
      const currentStatus = data.status === "inactive" ? "inactive" : "active";
      const nextStatus = validation.value!.status;
      const timestamp = Timestamp.now();
      transaction.update(ref, {
        ...validation.value,
        startAt: Timestamp.fromDate(new Date(validation.value!.startAt)),
        endAt: Timestamp.fromDate(new Date(validation.value!.endAt)),
        updatedAt: timestamp,
        updatedBy: admin.uid,
        ...(currentStatus !== nextStatus ? { statusHistory: FieldValue.arrayUnion({ status: nextStatus, timestamp, updatedBy: admin.uid }) } : {}),
      });
    });
    return NextResponse.json({ success: true, message: "Banner updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "BannerMediaMustBeImage") return NextResponse.json({ success: false, error: "Banner media selections must be images." }, { status: 400 });
    if (message === "BannerNotFound") return NextResponse.json({ success: false, error: "Banner not found." }, { status: 404 });
    if (message === "BannerCampaignNotFound") return NextResponse.json({ success: false, error: "Associated campaign not found." }, { status: 400 });
    return NextResponse.json({ success: false, error: "Unable to update banner." }, { status: 500 });
  }
}
