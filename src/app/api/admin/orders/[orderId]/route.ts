import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;

  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  if (decoded.admin !== true) return null;
  return { app, uid: decoded.uid };
}

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const dateValue = value as { toDate: () => Date };
    return dateValue.toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

export async function GET(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { orderId } = await params;
    const firestore = getFirestore(admin.app);
    const document = await firestore.collection("orders").doc(orderId).get();

    if (!document.exists) {
      return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    }

    const data = document.data() || {};
    const trackingSnapshot = await firestore.collection("orders").doc(orderId).collection("trackingEvents").get();
    const cancellationSnapshot = await firestore.collection("cancellationRequests").where("orderId", "==", orderId).limit(20).get();

    const tracking = trackingSnapshot.docs.map((trackingDocument) => {
      const event = trackingDocument.data();
      return {
        id: trackingDocument.id,
        status: String(event.status || ""),
        description: String(event.description || ""),
        timestamp: timestampToString(event.timestamp),
        updatedBy: String(event.updatedBy || ""),
      };
    }).sort((left, right) => {
      if (!left.timestamp && !right.timestamp) return left.id.localeCompare(right.id);
      if (!left.timestamp) return 1;
      if (!right.timestamp) return -1;

      const timestampComparison = left.timestamp.localeCompare(right.timestamp);
      return timestampComparison !== 0 ? timestampComparison : left.id.localeCompare(right.id);
    });

    const cancellations = cancellationSnapshot.docs.map((cancellationDocument) => {
      const request = cancellationDocument.data();
      return {
        id: cancellationDocument.id,
        status: String(request.status || "pending"),
        reason: typeof request.reason === "string" ? request.reason : null,
        requestedAt: timestampToString(request.requestedAt),
        reviewedAt: timestampToString(request.reviewedAt),
        reviewedBy: typeof request.reviewedBy === "string" ? request.reviewedBy : null,
      };
    });

    const customer = data.customer && typeof data.customer === "object" ? data.customer : {};

    return NextResponse.json({
      success: true,
      order: {
        id: document.id,
        orderNumber: String(data.orderNumber || document.id),
        customerId: String(data.customerId || ""),
        customerName: String(data.customerName || customer.fullName || ""),
        customerEmail: String(data.customerEmail || customer.email || ""),
        customerPhone: String(data.customerPhone || customer.phone || ""),
        createdAt: timestampToString(data.createdAt),
        status: String(data.status || "pending"),
        paymentStatus: String(data.paymentStatus || "not-configured"),
        paymentMethod: typeof data.paymentMethod === "string" ? data.paymentMethod : null,
        lines: Array.isArray(data.lines) ? data.lines : [],
        deliveryAddress: data.deliveryAddress && typeof data.deliveryAddress === "object" ? data.deliveryAddress : null,
        subtotal: typeof data.subtotal === "number" ? data.subtotal : null,
        discount: typeof data.discount === "number" ? data.discount : null,
        deliveryCharge: typeof data.deliveryCharge === "number" ? data.deliveryCharge : null,
        total: typeof data.total === "number" ? data.total : null,
        currency: data.currency === "PKR" ? "PKR" : "PKR",
      },
      tracking,
      cancellations,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load order.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { orderId } = await params;
    const body = await request.json() as { status?: unknown; trackingDescription?: unknown; internalNotes?: unknown };
    const nextStatus = typeof body.status === "string" ? body.status : "";
    const trackingDescription = typeof body.trackingDescription === "string" ? body.trackingDescription.trim().slice(0, 500) : "";
    const internalNotes = typeof body.internalNotes === "string" ? body.internalNotes.trim().slice(0, 2000) : "";

    const allowedStatuses = ["pending", "confirmed", "processing", "shipped", "out-for-delivery", "delivered", "cancelled"];
    if (!allowedStatuses.includes(nextStatus)) {
      return NextResponse.json({ success: false, error: "Invalid order status." }, { status: 400 });
    }

    const firestore = getFirestore(admin.app);
    const orderRef = firestore.collection("orders").doc(orderId);
    const orderSnapshot = await orderRef.get();
    if (!orderSnapshot.exists) return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });

    const currentStatus = String(orderSnapshot.data()?.status || "pending");

    const allowedTransitions: Record<string, string[]> = {
      pending: ["confirmed", "processing", "cancelled"],
      confirmed: ["processing", "shipped", "cancelled"],
      processing: ["shipped", "cancelled"],
      shipped: ["out-for-delivery", "cancelled"],
      "out-for-delivery": ["delivered", "cancelled"],
      delivered: [],
      cancelled: [],
    };

    if (!allowedTransitions[currentStatus]?.includes(nextStatus)) {
      return NextResponse.json({ success: false, error: `Cannot change order status from ${currentStatus} to ${nextStatus}.` }, { status: 409 });
    }

    const timestamp = Timestamp.now();
    await firestore.runTransaction(async (transaction) => {
      const updates: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: timestamp,
        updatedBy: admin.uid,
      };
      if (internalNotes) updates.internalNotes = internalNotes;
      const restocks: Array<{ ref: FirebaseFirestore.DocumentReference; previous: number; newQuantity: number; name: string; productId: string }> = [];
      if (nextStatus === "cancelled" && currentStatus !== "cancelled") {
        const latestOrder = await transaction.get(orderRef);
        const data = latestOrder.data() || {};
        if (data.stockRestored === true) restocks.length = 0;
        const lines = Array.isArray(data.lines) ? data.lines : [];
        for (const line of lines) {
          const lineData = line as Record<string, unknown>;
          if (lineData.backordered === true) continue;
          if (typeof lineData.productId !== "string" || typeof lineData.quantity !== "number") continue;
          const productRef = firestore.collection("products").doc(lineData.productId);
          const productSnapshot = await transaction.get(productRef);
          const product = productSnapshot.data();
          if (productSnapshot.exists && product?.inventoryTracked === true) {
            const previous = typeof product.stockQuantity === "number" ? product.stockQuantity : 0;
            restocks.push({
              ref: productRef,
              previous,
              newQuantity: previous + lineData.quantity,
              name: typeof lineData.name === "string" ? lineData.name : "Product",
              productId: lineData.productId,
            });
          }
        }
      }

      transaction.update(orderRef, updates);
      for (const restock of restocks) {
        transaction.update(restock.ref, {
          stockQuantity: restock.newQuantity,
          inventoryLastUpdatedAt: timestamp,
          updatedAt: timestamp,
          updatedBy: admin.uid,
        });
        transaction.set(firestore.collection("inventoryMovements").doc(), {
          productId: restock.productId,
          productName: restock.name,
          previousQuantity: restock.previous,
          newQuantity: restock.newQuantity,
          quantityDifference: restock.newQuantity - restock.previous,
          reason: `Stock restored for cancelled order ${orderId}`,
          type: "order-cancellation-restock",
          adminUid: admin.uid,
          timestamp,
        });
      }
      if (nextStatus === "cancelled" && currentStatus !== "cancelled" && restocks.length > 0) {
        transaction.update(orderRef, { stockRestored: true });
      }

      transaction.set(orderRef.collection("trackingEvents").doc(), {
        orderId,
        status: nextStatus,
        description: trackingDescription || `Order status changed to ${nextStatus} by an authorized administrator.`,
        timestamp,
        updatedBy: admin.uid,
      });
    });

    return NextResponse.json({ success: true, status: nextStatus, message: "Order status updated." });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Unable to update order.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
