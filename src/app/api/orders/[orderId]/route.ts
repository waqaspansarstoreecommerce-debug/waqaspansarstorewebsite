import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { orderService } from "@/services/order.service";
import { cancellationService } from "@/services/cancellation.service";

export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;

  if (!/^[A-Za-z0-9_-]{12,128}$/.test(orderId)) {
    return NextResponse.json(
      { success: false, error: "Invalid order ID." },
      { status: 400 },
    );
  }

  const authorization = _request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token) {
    return NextResponse.json({ success: false, error: "Please sign in to view this order." }, { status: 401 });
  }
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json({ success: false, error: "Order data is temporarily unavailable because server authentication is not configured." }, { status: 503 });
  }

  let app: ReturnType<typeof getFirebaseAdminApp>;
  let customerId: string;
  try {
    app = getFirebaseAdminApp();
    const decoded = await getAuth(app).verifyIdToken(token);
    customerId = decoded.uid;
  } catch {
    return NextResponse.json({ success: false, error: "Your session could not be verified. Please sign in again." }, { status: 401 });
  }

  try {
    const order = await orderService.getOwnedById(orderId, customerId);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found or unauthorized." }, { status: 404 });
    }
    const tracking = await orderService.getOwnedTrackingEvents(orderId, customerId);
    const cancellations = await cancellationService.getCustomerRequests(app, orderId, customerId);
    return NextResponse.json({ success: true, order, tracking, cancellations });
  } catch (error) {
    console.error("[customer-order] Failed to load order details.", error instanceof Error ? error.message : "Unknown failure.");
    return NextResponse.json({ success: false, error: "Unable to load this order. Please try again later." }, { status: 503 });
  }
}
