import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { cancellationService, CancellationServiceError } from "@/services/cancellation.service";

async function authorizeAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!idToken) return { response: NextResponse.json({ success: false, error: "Administrator authentication is required." }, { status: 401 }) };
  if (!isFirebaseAdminConfigured()) {
    return { response: NextResponse.json({ success: false, error: "Cancellation management is not configured." }, { status: 503 }) };
  }

  try {
    const app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);
    if (decoded.admin !== true) {
      return { response: NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 }) };
    }
    return { app, adminId: decoded.uid };
  } catch {
    return { response: NextResponse.json({ success: false, error: "Administrator session could not be verified." }, { status: 401 }) };
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ requestId: string }> }) {
  const authorized = await authorizeAdmin(request);
  if ("response" in authorized) return authorized.response;

  const { requestId } = await params;
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(requestId)) {
    return NextResponse.json({ success: false, error: "Invalid cancellation request ID." }, { status: 400 });
  }

  try {
    const result = await cancellationService.getAdminRequest(getFirestore(authorized.app), requestId);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof CancellationServiceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error("[admin-cancellations] Failed to load request details.", error instanceof Error ? error.message : "Unknown failure.");
    return NextResponse.json({ success: false, error: "Unable to load cancellation request details." }, { status: 503 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ requestId: string }> }) {
  const authorized = await authorizeAdmin(request);
  if ("response" in authorized) return authorized.response;

  const { requestId } = await params;
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(requestId)) {
    return NextResponse.json({ success: false, error: "Invalid cancellation request ID." }, { status: 400 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }
  const body = typeof parsedBody === "object" && parsedBody !== null
    ? parsedBody as { action?: unknown; reason?: unknown }
    : {};
  if (body.action !== "approve" && body.action !== "reject") {
    return NextResponse.json({ success: false, error: "Action must be approve or reject." }, { status: 400 });
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (body.action === "reject" && (reason.length < 3 || reason.length > 500)) {
    return NextResponse.json({ success: false, error: "A rejection reason between 3 and 500 characters is required." }, { status: 400 });
  }

  try {
    const result = await cancellationService.reviewRequest(
      getFirestore(authorized.app),
      requestId,
      authorized.adminId,
      body.action,
      body.action === "reject" ? reason : undefined,
    );
    return NextResponse.json({ success: true, ...result, message: `Cancellation request ${result.status}.` });
  } catch (error) {
    if (error instanceof CancellationServiceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error("[admin-cancellations] Failed to review request.", error instanceof Error ? error.message : "Unknown failure.");
    return NextResponse.json({ success: false, error: "Unable to process the cancellation request." }, { status: 503 });
  }
}
