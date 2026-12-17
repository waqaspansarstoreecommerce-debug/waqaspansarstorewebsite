import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? app : null;
}

function encodeCursor(documentId: string) {
  return Buffer.from(documentId, "utf8").toString("base64url");
}

function decodeCursor(cursor: string): string | null {
  try {
    const id = Buffer.from(cursor, "base64url").toString("utf8");
    return id.length > 0 ? id : null;
  } catch {
    return null;
  }
}

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

export async function GET(request: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const app = await requireAdmin(request).catch(() => null);
  if (!app) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { customerId } = await params;
    const firestore = getFirestore(app);
    const customerSnapshot = await firestore.collection("customers").doc(customerId).get();
    if (!customerSnapshot.exists) return NextResponse.json({ success: false, error: "Customer not found." }, { status: 404 });

    const { searchParams } = new URL(request.url);
    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    let query = firestore
      .collection("orders")
      .where("customerId", "==", customerId)
      .orderBy("createdAt", "desc");

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("orders").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const pageDocuments = snapshot.docs.slice(0, requestedLimit);

    const orders = pageDocuments.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        orderNumber: String(data.orderNumber || document.id),
        createdAt: timestampToString(data.createdAt),
        status: String(data.status || "pending"),
        total: typeof data.total === "number" ? data.total : null,
        currency: data.currency === "PKR" ? "PKR" : "PKR",
      };
    });

    const lastPageDocument = pageDocuments[pageDocuments.length - 1];
    return NextResponse.json({
      success: true,
      orders,
      nextCursor: hasMore && lastPageDocument ? encodeCursor(lastPageDocument.id) : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load customer orders.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
