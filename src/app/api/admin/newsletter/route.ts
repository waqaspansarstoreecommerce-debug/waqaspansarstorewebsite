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
    if (!["all", "subscribed", "unsubscribed"].includes(status)) {
      return NextResponse.json({ success: false, error: "Invalid subscription status filter." }, { status: 400 });
    }

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(app);

    function mapSubscriber(document: QueryDocumentSnapshot) {
      const data = document.data();
      const consent = data.consent && typeof data.consent === "object" ? data.consent as Record<string, unknown> : null;
      return {
        id: document.id,
        email: typeof data.email === "string" ? data.email : "",
        subscribedAt: timestampToString(data.subscribedAt),
        status: data.status === "unsubscribed" ? "unsubscribed" : "subscribed",
        consent: consent ? {
          accepted: typeof consent.accepted === "boolean" ? consent.accepted : null,
          text: typeof consent.text === "string" ? consent.text : null,
          acceptedAt: timestampToString(consent.acceptedAt),
        } : null,
      };
    }

    if (search) {
      if (search.length > 254) return NextResponse.json({ success: false, error: "Search text must not exceed 254 characters." }, { status: 400 });

      const matches: QueryDocumentSnapshot[] = [];
      let scanCursor: QueryDocumentSnapshot | null = null;

      if (cursorId) {
        const cursorSnapshot = await firestore.collection("newsletterSubscribers").doc(cursorId).get();
        if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
        scanCursor = cursorSnapshot as QueryDocumentSnapshot;
      }

      while (matches.length <= requestedLimit) {
        let scanQuery = firestore.collection("newsletterSubscribers").orderBy("subscribedAt", "desc");
        if (status !== "all") scanQuery = scanQuery.where("status", "==", status);
        if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);

        const snapshot = await scanQuery.limit(100).get();
        if (snapshot.empty) break;

        for (const document of snapshot.docs) {
          const data = document.data();
          const email = typeof data.email === "string" ? data.email : "";
          if (email.toLowerCase().includes(search)) {
            matches.push(document);
            if (matches.length > requestedLimit) break;
          }
        }

        if (matches.length > requestedLimit) break;
        if (snapshot.docs.length < 100) break;
        scanCursor = snapshot.docs[snapshot.docs.length - 1];
      }

      const hasMore = matches.length > requestedLimit;
      const pageDocuments = matches.slice(0, requestedLimit);
      const lastMatch = pageDocuments[pageDocuments.length - 1];

      return NextResponse.json({
        success: true,
        subscribers: pageDocuments.map(mapSubscriber),
        nextCursor: hasMore && lastMatch ? encodeCursor(lastMatch.id) : null,
      });
    }

    let query = firestore.collection("newsletterSubscribers").orderBy("subscribedAt", "desc");
    if (status !== "all") query = query.where("status", "==", status);

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("newsletterSubscribers").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const pageDocuments = snapshot.docs.slice(0, requestedLimit);
    const lastPageDocument = pageDocuments[pageDocuments.length - 1];

    return NextResponse.json({
      success: true,
      subscribers: pageDocuments.map(mapSubscriber),
      nextCursor: hasMore && lastPageDocument ? encodeCursor(lastPageDocument.id) : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load newsletter subscribers.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
