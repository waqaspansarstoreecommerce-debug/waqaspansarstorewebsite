import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;

  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  if (decoded.admin !== true) return null;
  return app;
}

function timestampToString(value: unknown): string {
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const dateValue = value as { toDate: () => Date };
    return dateValue.toDate().toISOString();
  }
  return typeof value === "string" ? value : "";
}

function encodeCursor(documentId: string): string {
  return Buffer.from(documentId, "utf8").toString("base64url");
}

function decodeCursor(cursor: string): string | null {
  try {
    const documentId = Buffer.from(cursor, "base64url").toString("utf8");
    return documentId.length > 0 ? documentId : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const app = await requireAdmin(request).catch(() => null);
  if (!app) {
    return NextResponse.json(
      { success: false, error: "Administrator authorization required." },
      { status: 403 },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = searchParams.get("status") || "all";
    const paymentStatus = searchParams.get("paymentStatus") || "all";
    const requestedLimit = Number(searchParams.get("limit") || "25");

    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) {
      return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });
    }

    const firestore = getFirestore(app);

    // Firestore has no native substring text search across these fields. For search,
    // scan server-side in bounded cursor batches, preserve filters, and keep only
    // limit + 1 matching documents in memory.
    if (search) {
      if (search.length > 100) {
        return NextResponse.json({ success: false, error: "Search text must not exceed 100 characters." }, { status: 400 });
      }

      const matchingDocuments: QueryDocumentSnapshot[] = [];
      const batchSize = 100;
      let cursorSnapshot = null;

      if (cursorId) {
        cursorSnapshot = await firestore.collection("orders").doc(cursorId).get();
        if (!cursorSnapshot.exists) {
          return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
        }
      }

      while (matchingDocuments.length <= requestedLimit) {
        let scanQuery = firestore.collection("orders").orderBy("createdAt", "desc");
        if (cursorSnapshot) scanQuery = scanQuery.startAfter(cursorSnapshot);

        const scanSnapshot = await scanQuery.limit(batchSize).get();
        if (scanSnapshot.empty) break;

        for (const document of scanSnapshot.docs) {
          const data = document.data();
          const customer = data.customer && typeof data.customer === "object" ? data.customer : {};
          const orderStatus = String(data.status || "pending");
          const paymentStatusValue = String(data.paymentStatus || "not-configured");

          if (status !== "all" && orderStatus !== status) continue;
          if (paymentStatus !== "all" && paymentStatusValue !== paymentStatus) continue;

          const searchableValues = [
            String(data.orderNumber || document.id),
            String(data.customerName || customer.fullName || ""),
            String(data.customerEmail || customer.email || ""),
          ].map((value) => value.toLowerCase());

          if (searchableValues.some((value) => value.includes(search))) {
            matchingDocuments.push(document);
            if (matchingDocuments.length > requestedLimit) break;
          }
        }

        if (matchingDocuments.length > requestedLimit) break;
        if (scanSnapshot.docs.length < batchSize) break;

        cursorSnapshot = scanSnapshot.docs[scanSnapshot.docs.length - 1];
      }

      const hasMore = matchingDocuments.length > requestedLimit;
      const pageDocuments = matchingDocuments.slice(0, requestedLimit);
      const orders = pageDocuments.map((document) => {
        const data = document.data();
        const customer = data.customer && typeof data.customer === "object" ? data.customer : {};

        return {
          id: document.id,
          orderNumber: String(data.orderNumber || document.id),
          customerName: String(data.customerName || customer.fullName || ""),
          customerEmail: String(data.customerEmail || customer.email || ""),
          createdAt: timestampToString(data.createdAt),
          total: typeof data.total === "number" ? data.total : null,
          currency: data.currency === "PKR" ? "PKR" : "PKR",
          status: String(data.status || "pending"),
          paymentStatus: String(data.paymentStatus || "not-configured"),
          itemCount: Array.isArray(data.lines)
            ? data.lines.reduce((sum: number, line: { quantity?: unknown }) => sum + (typeof line.quantity === "number" ? line.quantity : 0), 0)
            : null,
        };
      });

      const lastMatch = pageDocuments[pageDocuments.length - 1];
      return NextResponse.json({
        success: true,
        orders,
        nextCursor: hasMore && lastMatch ? encodeCursor(lastMatch.id) : null,
        searchStrategy: "server-batched-field-scan",
      });
    }

    let query = firestore.collection("orders").orderBy("createdAt", "desc");

    if (status !== "all") query = query.where("status", "==", status);
    if (paymentStatus !== "all") query = query.where("paymentStatus", "==", paymentStatus);

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("orders").doc(cursorId).get();
      if (!cursorSnapshot.exists) {
        return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      }
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const pageDocs = hasMore ? snapshot.docs.slice(0, requestedLimit) : snapshot.docs;

    const orders = pageDocs.map((document) => {
      const data = document.data();
      const customer = data.customer && typeof data.customer === "object" ? data.customer : {};

      return {
        id: document.id,
        orderNumber: String(data.orderNumber || document.id),
        customerName: String(data.customerName || customer.fullName || ""),
        customerEmail: String(data.customerEmail || customer.email || ""),
        createdAt: timestampToString(data.createdAt),
        total: typeof data.total === "number" ? data.total : null,
        currency: data.currency === "PKR" ? "PKR" : "PKR",
        status: String(data.status || "pending"),
        paymentStatus: String(data.paymentStatus || "not-configured"),
        itemCount: Array.isArray(data.lines)
          ? data.lines.reduce((sum: number, line: { quantity?: unknown }) => sum + (typeof line.quantity === "number" ? line.quantity : 0), 0)
          : null,
      };
    });

    const lastPageDocument = pageDocs[pageDocs.length - 1];
    return NextResponse.json({
      success: true,
      orders,
      nextCursor: hasMore && lastPageDocument ? encodeCursor(lastPageDocument.id) : null,
      searchStrategy: "firestore-query",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load orders.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
