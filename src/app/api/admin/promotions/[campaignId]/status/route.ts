import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

export async function PUT(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { campaignId } = await params;
    const body = await request.json() as { status?: unknown };
    const status = typeof body.status === "string" ? body.status : "";
    if (!["draft", "scheduled", "active", "paused", "completed"].includes(status)) return NextResponse.json({ success: false, error: "Invalid campaign status." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const ref = firestore.collection("promotionalCampaigns").doc(campaignId);
    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new Error("CampaignNotFound");
      const data = snapshot.data() || {};
      const current = String(data.status || "draft");
      const allowed: Record<string, string[]> = { draft: ["draft", "scheduled", "active", "paused"], scheduled: ["scheduled", "active", "paused", "completed"], active: ["active", "paused", "completed"], paused: ["paused", "active", "completed"], completed: ["completed"] };
      if (current !== status && !allowed[current]?.includes(status)) throw new Error(`InvalidCampaignTransition:${current}:${status}`);
      if (status === "active") {
        const start = typeof data.startAt?.toDate === "function" ? data.startAt.toDate().getTime() : new Date(String(data.startAt)).getTime();
        const end = typeof data.endAt?.toDate === "function" ? data.endAt.toDate().getTime() : new Date(String(data.endAt)).getTime();
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end <= Date.now()) throw new Error("InvalidActiveCampaignSchedule");
      }
      const timestamp = Timestamp.now();
      transaction.update(ref, { status, updatedAt: timestamp, updatedBy: admin.uid, ...(current !== status ? { statusHistory: FieldValue.arrayUnion({ status, timestamp, updatedBy: admin.uid }) } : {}) });
    });
    return NextResponse.json({ success: true, status, message: "Campaign status updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "CampaignNotFound") return NextResponse.json({ success: false, error: "Campaign not found." }, { status: 404 });
    if (message === "InvalidActiveCampaignSchedule") return NextResponse.json({ success: false, error: "An active campaign must have a valid future end date." }, { status: 409 });
    if (message.startsWith("InvalidCampaignTransition:")) return NextResponse.json({ success: false, error: "This campaign status transition is invalid." }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to update campaign status." }, { status: 500 });
  }
}
