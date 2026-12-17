import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { cancellationService, CancellationServiceError } from "@/services/cancellation.service";

function decodeCursor(cursor: string): string | null {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    return /^[A-Za-z0-9_-]{1,128}$/.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!idToken) {
    return NextResponse.json({ success: false, error: "Administrator authentication is required." }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: "Cancellation management is not configured." }, { status: 503 });
  }

  let app: ReturnType<typeof getFirebaseAdminApp>;
  try {
    app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);
    if (decoded.admin !== true) {
      return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ success: false, error: "Administrator session could not be verified." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const statusValue = searchParams.get("status") || "all";
  if (!["all", "pending", "approved", "rejected"].includes(statusValue)) {
    return NextResponse.json({ success: false, error: "Invalid cancellation status filter." }, { status: 400 });
  }
  const search = (searchParams.get("search") || "").trim();
  if (search.length > 100) {
    return NextResponse.json({ success: false, error: "Search text must not exceed 100 characters." }, { status: 400 });
  }
  const limit = Number(searchParams.get("limit") || "25");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
  }
  const cursor = searchParams.get("cursor");
  const cursorId = cursor ? decodeCursor(cursor) : null;
  if (cursor && !cursorId) {
    return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });
  }

  try {
    const result = await cancellationService.listAdminRequests(getFirestore(app), {
      status: statusValue as "all" | "pending" | "approved" | "rejected",
      search,
      limit,
      cursorId,
    });
    return NextResponse.json({
      success: true,
      requests: result.requests,
      nextCursor: result.nextCursor ? Buffer.from(result.nextCursor, "utf8").toString("base64url") : null,
    });
  } catch (error) {
    if (error instanceof CancellationServiceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error("[admin-cancellations] Failed to list requests.", error instanceof Error ? error.message : "Unknown failure.");
    return NextResponse.json({ success: false, error: "Unable to load cancellation requests." }, { status: 503 });
  }
}
