import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type QueryDocumentSnapshot } from "firebase-admin/firestore";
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

function encodeCursor(id: string) { return Buffer.from(id, "utf8").toString("base64url"); }
function decodeCursor(cursor: string): string | null { try { const id = Buffer.from(cursor, "base64url").toString("utf8"); return id.length > 0 ? id : null; } catch { return null; } }
function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

function mapCampaign(document: QueryDocumentSnapshot) {
  const data = document.data();
  return {
    id: document.id,
    identifier: String(data.identifier || ""),
    name: String(data.name || ""),
    campaignType: String(data.campaignType || "banner"),
    publicHeadline: String(data.publicHeadline || ""),
    startAt: timestampToString(data.startAt),
    endAt: timestampToString(data.endAt),
    status: ["draft", "scheduled", "active", "paused", "completed"].includes(String(data.status)) ? String(data.status) : "draft",
    priority: typeof data.priority === "number" ? data.priority : 0,
  };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = searchParams.get("status") || "all";
    const campaignType = searchParams.get("type") || "all";
    if (!["all", "draft", "scheduled", "active", "paused", "completed"].includes(status)) return NextResponse.json({ success: false, error: "Invalid campaign status filter." }, { status: 400 });
    if (!["all", "banner", "discount", "seasonal", "product", "category"].includes(campaignType)) return NextResponse.json({ success: false, error: "Invalid campaign type filter." }, { status: 400 });

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(admin.app);

    if (search) {
      const matches: QueryDocumentSnapshot[] = [];
      let scanCursor: QueryDocumentSnapshot | null = null;
      if (cursorId) {
        const cursorSnapshot = await firestore.collection("promotionalCampaigns").doc(cursorId).get();
        if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
        scanCursor = cursorSnapshot as QueryDocumentSnapshot;
      }
      while (matches.length <= requestedLimit) {
        let scanQuery = firestore.collection("promotionalCampaigns").orderBy("priority", "desc").orderBy("createdAt", "desc");
        if (status !== "all") scanQuery = scanQuery.where("status", "==", status);
        if (campaignType !== "all") scanQuery = scanQuery.where("campaignType", "==", campaignType);
        if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);
        const snapshot = await scanQuery.limit(100).get();
        if (snapshot.empty) break;
        for (const document of snapshot.docs) {
          const data = document.data();
          if (String(data.name || "").toLowerCase().includes(search)) {
            matches.push(document);
            if (matches.length > requestedLimit) break;
          }
        }
        if (matches.length > requestedLimit) break;
        if (snapshot.docs.length < 100) break;
        scanCursor = snapshot.docs[snapshot.docs.length - 1];
      }
      const hasMore = matches.length > requestedLimit;
      const page = matches.slice(0, requestedLimit);
      const last = page[page.length - 1];
      return NextResponse.json({ success: true, campaigns: page.map(mapCampaign), nextCursor: hasMore && last ? encodeCursor(last.id) : null });
    }

    let query = firestore.collection("promotionalCampaigns").orderBy("priority", "desc").orderBy("createdAt", "desc");
    if (status !== "all") query = query.where("status", "==", status);
    if (campaignType !== "all") query = query.where("campaignType", "==", campaignType);
    if (cursorId) {
      const cursorSnapshot = await firestore.collection("promotionalCampaigns").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }
    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const page = snapshot.docs.slice(0, requestedLimit);
    const last = page[page.length - 1];
    return NextResponse.json({ success: true, campaigns: page.map(mapCampaign), nextCursor: hasMore && last ? encodeCursor(last.id) : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load campaigns.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const body = await request.json() as unknown;
    const validation = validateCampaign(body as Partial<Parameters<typeof validateCampaign>[0]>);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct the campaign fields.", fields: validation.fields }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const campaignValue = validation.value;
    const identifierRef = firestore.collection("campaignIdentifiers").doc(campaignValue.identifier);
    const campaignRef = firestore.collection("promotionalCampaigns").doc();

    await firestore.runTransaction(async (transaction) => {
      const identifierSnapshot = await transaction.get(identifierRef);
      if (identifierSnapshot.exists) throw new Error("DuplicateCampaignIdentifier");
      const timestamp = Timestamp.now();
      transaction.set(identifierRef, { campaignId: campaignRef.id, createdAt: timestamp, createdBy: admin.uid });
      transaction.set(campaignRef, {
        ...campaignValue,
        startAt: Timestamp.fromDate(new Date(campaignValue.startAt)),
        endAt: Timestamp.fromDate(new Date(campaignValue.endAt)),
        statusHistory: [{ status: campaignValue.status, timestamp, updatedBy: admin.uid }],
        createdAt: timestamp,
        updatedAt: timestamp,
        createdBy: admin.uid,
        updatedBy: admin.uid,
      });
    });

    return NextResponse.json({ success: true, campaignId: campaignRef.id, message: "Campaign created." }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof Error && error.message === "DuplicateCampaignIdentifier") return NextResponse.json({ success: false, error: "A campaign with this identifier already exists." }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to create campaign." }, { status: 500 });
  }
}
