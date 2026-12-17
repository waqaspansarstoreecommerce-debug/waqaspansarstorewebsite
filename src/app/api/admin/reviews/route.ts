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

export async function GET(request: Request) {
  const app = await requireAdmin(request).catch(() => null);
  if (!app) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const status = searchParams.get("status") || "all";
    const ratingValue = searchParams.get("rating") || "all";

    if (!["all", "pending", "approved", "rejected"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid moderation status filter." }, { status: 400 });
    }

    const rating = ratingValue === "all" ? null : Number(ratingValue);
    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      return NextResponse.json({ success: false, error: "Rating must be an integer from 1 to 5." }, { status: 400 });
    }

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(app);

    async function resolveProductNames(documents: QueryDocumentSnapshot[]) {
      const ids = Array.from(new Set(documents.map((document) => String(document.data().productId || "")).filter(Boolean))).slice(0, 100);
      if (ids.length === 0) return new Map<string, string>();
      const snapshots = await firestore.getAll(...ids.map((id) => firestore.collection("products").doc(id)));
      return new Map(snapshots.filter((snapshot) => snapshot.exists).map((snapshot) => {
        const name = typeof snapshot.data()?.name === "string" ? snapshot.data()?.name : null;
        return [snapshot.id, name || snapshot.id] as [string, string];
      }));
    }

    function mapReview(document: QueryDocumentSnapshot, productNames: Map<string, string>) {
      const data = document.data();
      const productName = productNames.get(String(data.productId || "")) || null;
      return {
        id: document.id,
        productId: String(data.productId || ""),
        productName,
        userId: String(data.userId || ""),
        customerName: typeof data.displayName === "string" ? data.displayName : null,
        rating: typeof data.rating === "number" ? data.rating : null,
        title: typeof data.title === "string" ? data.title : "",
        comment: typeof data.comment === "string" ? data.comment : "",
        createdAt: timestampToString(data.createdAt),
        updatedAt: timestampToString(data.updatedAt),
        status: ["pending", "approved", "rejected"].includes(String(data.status)) ? String(data.status) : "pending",
        isVerifiedPurchase: typeof data.isVerifiedPurchase === "boolean" ? data.isVerifiedPurchase : null,
      };
    }

    if (search) {
      if (search.length > 100) return NextResponse.json({ success: false, error: "Search text must not exceed 100 characters." }, { status: 400 });

      const matchingDocuments: QueryDocumentSnapshot[] = [];
      let scanCursor: QueryDocumentSnapshot | null = null;

      if (cursorId) {
        const cursorSnapshot = await firestore.collection("productReviews").doc(cursorId).get();
        if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
        scanCursor = cursorSnapshot as QueryDocumentSnapshot;
      }

      while (matchingDocuments.length <= requestedLimit) {
        let scanQuery = firestore.collection("productReviews").orderBy("createdAt", "desc");
        if (status !== "all") scanQuery = scanQuery.where("status", "==", status);
        if (rating !== null) scanQuery = scanQuery.where("rating", "==", rating);
        if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);

        const scanSnapshot = await scanQuery.limit(100).get();
        if (scanSnapshot.empty) break;

        const productNames = await resolveProductNames(scanSnapshot.docs);
        for (const document of scanSnapshot.docs) {
          const review = mapReview(document, productNames);
          const searchableValues = [
            review.productName || "",
            review.customerName || "",
            review.title,
            review.comment,
          ].map((value) => value.toLowerCase());

          if (searchableValues.some((value) => value.includes(search))) {
            matchingDocuments.push(document);
            if (matchingDocuments.length > requestedLimit) break;
          }
        }

        if (matchingDocuments.length > requestedLimit) break;
        if (scanSnapshot.docs.length < 100) break;
        scanCursor = scanSnapshot.docs[scanSnapshot.docs.length - 1];
      }

      const hasMore = matchingDocuments.length > requestedLimit;
      const pageDocuments = matchingDocuments.slice(0, requestedLimit);
      const lastMatch = pageDocuments[pageDocuments.length - 1];

      const productNames = await resolveProductNames(pageDocuments);
      return NextResponse.json({
        success: true,
        reviews: pageDocuments.map((document) => mapReview(document, productNames)),
        nextCursor: hasMore && lastMatch ? encodeCursor(lastMatch.id) : null,
        searchStrategy: "server-batched-field-scan",
      });
    }

    let query = firestore.collection("productReviews").orderBy("createdAt", "desc");
    if (status !== "all") query = query.where("status", "==", status);
    if (rating !== null) query = query.where("rating", "==", rating);

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("productReviews").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const pageDocuments = snapshot.docs.slice(0, requestedLimit);
    const lastPageDocument = pageDocuments[pageDocuments.length - 1];

    const productNames = await resolveProductNames(pageDocuments);
    return NextResponse.json({
      success: true,
      reviews: pageDocuments.map((document) => mapReview(document, productNames)),
      nextCursor: hasMore && lastPageDocument ? encodeCursor(lastPageDocument.id) : null,
      searchStrategy: "firestore-query",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load reviews.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
