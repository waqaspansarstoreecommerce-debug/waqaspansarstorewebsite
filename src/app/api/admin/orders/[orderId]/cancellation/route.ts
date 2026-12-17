import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { cancellationService, CancellationServiceError } from "@/services/cancellation.service";

export async function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!idToken) {
    return NextResponse.json({ success: false, error: "Admin authentication is required." }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: "Admin cancellation processing is not configured." }, { status: 503 });
  }

  let app: ReturnType<typeof getFirebaseAdminApp>;
  let adminId: string;
  try {
    app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);
    if (decoded.admin !== true) {
      return NextResponse.json({ success: false, error: "Unauthorized admin operation." }, { status: 403 });
    }
    adminId = decoded.uid;
  } catch {
    return NextResponse.json({ success: false, error: "Admin session could not be verified." }, { status: 401 });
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

  const { orderId } = await params;
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(orderId)) {
    return NextResponse.json({ success: false, error: "Invalid order ID." }, { status: 400 });
  }

  try {
    const firestore = getFirestore(app);
    const result = await cancellationService.reviewPendingRequestForOrder(
      firestore,
      orderId,
      adminId,
      body.action,
      body.action === "reject" ? reason : undefined,
    );
    return NextResponse.json({
      success: true,
      status: result.status,
      message: `Cancellation request ${result.status}.`,
    });
  } catch (error) {
    if (error instanceof CancellationServiceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error("[admin-cancellation] Failed to process order cancellation.", error instanceof Error ? error.message : "Unknown failure.");
    return NextResponse.json({ success: false, error: "Unable to process the cancellation request." }, { status: 503 });
  }
}
