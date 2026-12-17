import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { validateCampaign } from "@/validations/promotion-management";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

export async function GET(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { campaignId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("promotionalCampaigns").doc(campaignId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Campaign not found." }, { status: 404 });
    const data = snapshot.data() || {};
    const history = Array.isArray(data.statusHistory) ? data.statusHistory.map((entry: unknown) => { const item = entry && typeof entry === "object" ? entry as Record<string, unknown> : {}; return { status: typeof item.status === "string" ? item.status : null, timestamp: timestampToString(item.timestamp), updatedBy: typeof item.updatedBy === "string" ? item.updatedBy : null }; }) : [];

    return NextResponse.json({ success: true, campaign: {
      id: snapshot.id,
      identifier: String(data.identifier || ""), name: String(data.name || ""), internalDescription: String(data.internalDescription || ""), publicHeadline: String(data.publicHeadline || ""), publicDescription: String(data.publicDescription || ""), campaignType: String(data.campaignType || "banner"), startAt: timestampToString(data.startAt), endAt: timestampToString(data.endAt), status: String(data.status || "draft"), targetProductIds: Array.isArray(data.targetProductIds) ? data.targetProductIds : [], targetCategoryIds: Array.isArray(data.targetCategoryIds) ? data.targetCategoryIds : [], priority: typeof data.priority === "number" ? data.priority : 0, destinationUrl: typeof data.destinationUrl === "string" ? data.destinationUrl : "", couponId: typeof data.couponId === "string" ? data.couponId : null, createdAt: timestampToString(data.createdAt), updatedAt: timestampToString(data.updatedAt),
    }, statusHistory: history });
  } catch (error) { const message = error instanceof Error ? error.message : "Unable to load campaign."; return NextResponse.json({ success: false, error: message }, { status: 503 }); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { campaignId } = await params;
    const body = await request.json() as unknown;
    const validation = validateCampaign(body as Partial<Parameters<typeof validateCampaign>[0]>);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct the campaign fields.", fields: validation.fields }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const campaignRef = firestore.collection("promotionalCampaigns").doc(campaignId);
    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(campaignRef);
      if (!snapshot.exists) throw new Error("CampaignNotFound");
      const data = snapshot.data() || {};
      if (String(data.identifier || "") !== validation.value!.identifier) throw new Error("CampaignIdentifierChanged");

      const currentStatus = String(data.status || "draft");
      const nextStatus = validation.value!.status;
      const allowed: Record<string, string[]> = { draft: ["draft", "scheduled", "active", "paused"], scheduled: ["scheduled", "active", "paused", "completed"], active: ["active", "paused", "completed"], paused: ["paused", "active", "completed"], completed: ["completed"] };
      if (currentStatus !== nextStatus && !allowed[currentStatus]?.includes(nextStatus)) throw new Error(`InvalidCampaignTransition:${currentStatus}:${nextStatus}`);

      const timestamp = Timestamp.now();
      transaction.update(campaignRef, {
        ...validation.value,
        startAt: Timestamp.fromDate(new Date(validation.value!.startAt)),
        endAt: Timestamp.fromDate(new Date(validation.value!.endAt)),
        updatedAt: timestamp,
        updatedBy: admin.uid,
        ...(currentStatus !== nextStatus ? { statusHistory: FieldValue.arrayUnion({ status: nextStatus, timestamp, updatedBy: admin.uid }) } : {}),
      });
    });
    return NextResponse.json({ success: true, message: "Campaign updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "CampaignNotFound") return NextResponse.json({ success: false, error: "Campaign not found." }, { status: 404 });
    if (message === "CampaignIdentifierChanged") return NextResponse.json({ success: false, error: "Campaign identifier cannot be changed after creation." }, { status: 409 });
    if (message.startsWith("InvalidCampaignTransition:")) return NextResponse.json({ success: false, error: "This campaign status transition is invalid." }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to update campaign." }, { status: 500 });
  }
}
