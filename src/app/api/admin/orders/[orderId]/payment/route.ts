import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  createCodPaymentCollectionAuditEvent,
  getCodCollectionRejection,
  type CodCollectionRejection,
} from "@/validations/cod-payment";

const collectionErrors: Record<CodCollectionRejection, { status: number; error: string }> = {
  "cash-not-confirmed": { status: 400, error: "Cash receipt must be explicitly confirmed." },
  "invalid-payment-method": { status: 400, error: "Only COD orders can use cash collection." },
  "cancelled-order": { status: 409, error: "Cancelled orders cannot be marked paid." },
  "order-not-delivered": { status: 409, error: "COD cash can only be recorded for delivered orders." },
  "invalid-payment-status": { status: 409, error: "Only pending COD payments can be collected." },
  "already-paid": { status: 409, error: "COD payment has already been recorded." },
};

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

export async function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { orderId } = await params;
    const parsedBody: unknown = await request.json();
    if (typeof parsedBody !== "object" || parsedBody === null || Array.isArray(parsedBody)) {
      return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    }
    const body = parsedBody as { received?: unknown; note?: unknown };

    const firestore = getFirestore(admin.app);
    const orderRef = firestore.collection("orders").doc(orderId);
    const timestamp = Timestamp.now();

    await firestore.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) throw new Error("OrderNotFound");
      const order = orderSnapshot.data() || {};
      const collectionRef = firestore.collection("codCollections").doc(orderId);
      const collectionSnapshot = await transaction.get(collectionRef);
      const rejection = getCodCollectionRejection(order, body.received, collectionSnapshot.exists);
      if (rejection) throw new Error(rejection);

      const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
      const amount = typeof order.total === "number" && Number.isFinite(order.total) ? order.total : 0;
      const auditEvent = createCodPaymentCollectionAuditEvent({
        orderId,
        adminId: admin.uid,
        timestamp,
        amount,
      });
      transaction.update(orderRef, {
        paymentStatus: "paid",
        codCollectedAt: timestamp,
        codCollectedBy: admin.uid,
        codCollectionNote: note || null,
        updatedAt: timestamp,
        updatedBy: admin.uid,
      });
      transaction.set(collectionRef, {
        orderId,
        customerId: String(order.customerId || ""),
        amount,
        currency: "PKR",
        paymentMethod: "cod",
        received: true,
        collectedAt: timestamp,
        collectedBy: admin.uid,
        adminId: admin.uid,
        note: note || null,
      });
      transaction.set(orderRef.collection("paymentEvents").doc(), { ...auditEvent, updatedBy: admin.uid });
      transaction.set(orderRef.collection("trackingEvents").doc(), {
        orderId,
        status: String(order.status || "pending"),
        description: "COD cash receipt verified and recorded by an authorized administrator.",
        timestamp,
        updatedBy: admin.uid,
        type: "cod-payment-collected",
      });
    });

    return NextResponse.json({ success: true, paymentStatus: "paid", message: "COD payment recorded as received." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "OrderNotFound") return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    if (Object.prototype.hasOwnProperty.call(collectionErrors, message)) {
      const result = collectionErrors[message as CodCollectionRejection];
      return NextResponse.json({ success: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({ success: false, error: "Unable to record COD payment." }, { status: 500 });
  }
}
