import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type QueryDocumentSnapshot } from "firebase-admin/firestore";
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

function encodeCursor(id: string) { return Buffer.from(id, "utf8").toString("base64url"); }
function decodeCursor(cursor: string): string | null { try { const id = Buffer.from(cursor, "base64url").toString("utf8"); return id.length > 0 ? id : null; } catch { return null; } }
function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }
function mapBanner(document: QueryDocumentSnapshot) { const data = document.data(); return { id: document.id, title: String(data.title || ""), subtitle: String(data.subtitle || ""), imageUrl: String(data.imageUrl || ""), desktopImageUrl: String(data.desktopImageUrl || ""), mobileImageUrl: String(data.mobileImageUrl || ""), ctaText: String(data.ctaText || ""), ctaUrl: String(data.ctaUrl || ""), displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 0, startAt: timestampToString(data.startAt), endAt: timestampToString(data.endAt), status: data.status === "inactive" ? "inactive" : "active", campaignId: typeof data.campaignId === "string" ? data.campaignId : null }; }

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";
    if (!["all", "active", "inactive"].includes(status)) return NextResponse.json({ success: false, error: "Invalid banner status filter." }, { status: 400 });
    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    let query = firestore.collection("promotionalBanners").orderBy("displayOrder", "asc").orderBy("createdAt", "desc");
    if (status !== "all") query = query.where("status", "==", status);
    if (cursorId) {
      const cursorSnapshot = await firestore.collection("promotionalBanners").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }
    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const page = snapshot.docs.slice(0, requestedLimit);
    const last = page[page.length - 1];
    return NextResponse.json({ success: true, banners: page.map(mapBanner), nextCursor: hasMore && last ? encodeCursor(last.id) : null });
  } catch (error) { const message = error instanceof Error ? error.message : "Unable to load banners."; return NextResponse.json({ success: false, error: message }, { status: 503 }); }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const body = await request.json() as unknown;
    const validation = validateBanner(body as Partial<Parameters<typeof validateBanner>[0]>);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct the banner fields.", fields: validation.fields }, { status: 400 });

    const app = admin.app;
    const firestore = getFirestore(app);
    if (validation.value.campaignId) {
      const campaign = await firestore.collection("promotionalCampaigns").doc(validation.value.campaignId).get();
      if (!campaign.exists) return NextResponse.json({ success: false, error: "Associated campaign not found." }, { status: 400 });
    }

    const assetIds = [validation.value.desktopImageAssetId, validation.value.mobileImageAssetId].filter((value): value is string => typeof value === "string");
    if (assetIds.length > 0) {
      const assets = await resolveMediaAssetIds(app, assetIds);
      if (assets.some((asset) => asset.resourceType !== "image")) throw new Error("Banner media selections must be images.");
      const byId = new Map(assets.map((asset) => [asset.assetId, asset.secureUrl]));
      if (validation.value.desktopImageAssetId) validation.value.desktopImageUrl = byId.get(validation.value.desktopImageAssetId) || validation.value.desktopImageUrl;
      if (validation.value.mobileImageAssetId) validation.value.mobileImageUrl = byId.get(validation.value.mobileImageAssetId) || validation.value.mobileImageUrl;
      if (validation.value.imageAssetId) validation.value.imageUrl = byId.get(validation.value.imageAssetId) || validation.value.imageUrl;
    }

    const timestamp = Timestamp.now();
    const ref = await firestore.collection("promotionalBanners").add({
      ...validation.value,
      startAt: Timestamp.fromDate(new Date(validation.value.startAt)),
      endAt: Timestamp.fromDate(new Date(validation.value.endAt)),
      statusHistory: [{ status: validation.value.status, timestamp, updatedBy: admin.uid }],
      createdAt: timestamp,
      updatedAt: timestamp,
      createdBy: admin.uid,
      updatedBy: admin.uid,
    });
    return NextResponse.json({ success: true, bannerId: ref.id, message: "Banner created." }, { status: 201 });
  } catch (error) { if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 }); return NextResponse.json({ success: false, error: "Unable to create banner." }, { status: 500 }); }
}
