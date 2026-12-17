import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { cancellationService, CancellationServiceError } from "@/services/cancellation.service";
import { validateCancellationRequest } from "@/validations/cancellation";

export async function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

  if (!idToken) {
    return NextResponse.json(
      { success: false, error: "Please sign in to request order cancellation." },
      { status: 401 },
    );
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { success: false, error: "Cancellation requests are temporarily unavailable because server authentication is not configured." },
      { status: 503 },
    );
  }

  let app: ReturnType<typeof getFirebaseAdminApp>;
  let customerId: string;
  try {
    app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(idToken);
    customerId = decoded.uid;
  } catch {
    return NextResponse.json({ success: false, error: "Your session could not be verified. Please sign in again." }, { status: 401 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }

  const { orderId } = await params;
  const validation = validateCancellationRequest(
    orderId,
    typeof parsedBody === "object" && parsedBody !== null && "reason" in parsedBody && typeof parsedBody.reason === "string"
      ? parsedBody.reason
      : undefined,
  );
  if (!validation.success || !validation.value) {
    return NextResponse.json(
      { success: false, error: "Please correct the cancellation request.", fields: validation.fields },
      { status: 400 },
    );
  }

  try {
    const result = await cancellationService.createRequest(
      app,
      validation.value.orderId,
      customerId,
      validation.value.reason,
    );
    return NextResponse.json(
      {
        success: true,
        ...result,
        reason: validation.value.reason,
        message: "Cancellation request submitted and awaiting admin review.",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof CancellationServiceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error("[customer-cancellation] Failed to create cancellation request.", error instanceof Error ? error.message : "Unknown failure.");
    return NextResponse.json(
      { success: false, error: "Unable to save the cancellation request. Please try again later." },
      { status: 503 },
    );
  }
}
