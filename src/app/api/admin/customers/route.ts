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
    const allowedStatuses = ["all", "active", "disabled", "missing-auth-record"];
    if (!allowedStatuses.includes(status)) return NextResponse.json({ success: false, error: "Invalid customer status filter." }, { status: 400 });

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
      return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });
    }

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(app);
    const auth = getAuth(app);

    async function mapCustomer(document: QueryDocumentSnapshot) {
      const data = document.data();
      let accountStatus = "missing-auth-record";
      try {
        const user = await auth.getUser(document.id);
        accountStatus = user.disabled ? "disabled" : "active";
      } catch (error) {
        const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
        if (!code.includes("not-found") && !code.includes("user-not-found")) throw error;
      }

      return {
        id: document.id,
        uid: typeof data.uid === "string" ? data.uid : document.id,
        fullName: typeof data.fullName === "string" ? data.fullName : "",
        email: typeof data.email === "string" ? data.email : "",
        phone: typeof data.phone === "string" ? data.phone : null,
        createdAt: timestampToString(data.createdAt),
        updatedAt: timestampToString(data.updatedAt),
        role: typeof data.role === "string" ? data.role : null,
        accountStatus,
      };
    }

    if (search || status !== "all") {
      if (search.length > 100) return NextResponse.json({ success: false, error: "Search text must not exceed 100 characters." }, { status: 400 });

      const matchingDocuments: QueryDocumentSnapshot[] = [];
      let scanCursor: QueryDocumentSnapshot | null = null;

      if (cursorId) {
        const cursorSnapshot = await firestore.collection("customers").doc(cursorId).get();
        if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
        scanCursor = cursorSnapshot as QueryDocumentSnapshot;
      }

      while (matchingDocuments.length <= requestedLimit) {
        let scanQuery = firestore.collection("customers").orderBy("createdAt", "desc");
        if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);
        const scanSnapshot = await scanQuery.limit(100).get();
        if (scanSnapshot.empty) break;

        for (const document of scanSnapshot.docs) {
          const data = document.data();
          const searchable = [
            typeof data.fullName === "string" ? data.fullName : "",
            typeof data.email === "string" ? data.email : "",
            typeof data.phone === "string" ? data.phone : "",
          ].some((value) => value.toLowerCase().includes(search));

          if (search && !searchable) continue;

          const mapped = await mapCustomer(document);
          if (status !== "all" && mapped.accountStatus !== status) continue;

          matchingDocuments.push(document);
          if (matchingDocuments.length > requestedLimit) break;
        }

        if (matchingDocuments.length > requestedLimit) break;
        if (scanSnapshot.docs.length < 100) break;
        scanCursor = scanSnapshot.docs[scanSnapshot.docs.length - 1];
      }

      const hasMore = matchingDocuments.length > requestedLimit;
      const pageDocuments = matchingDocuments.slice(0, requestedLimit);
      const customers = await Promise.all(pageDocuments.map(mapCustomer));
      const lastMatch = pageDocuments[pageDocuments.length - 1];

      return NextResponse.json({
        success: true,
        customers,
        nextCursor: hasMore && lastMatch ? encodeCursor(lastMatch.id) : null,
        searchStrategy: "server-batched-field-scan",
      });
    }

    let query = firestore.collection("customers").orderBy("createdAt", "desc");
    if (cursorId) {
      const cursorSnapshot = await firestore.collection("customers").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    const hasMore = snapshot.docs.length > requestedLimit;
    const pageDocuments = snapshot.docs.slice(0, requestedLimit);
    const customers = await Promise.all(pageDocuments.map(mapCustomer));
    const lastPageDocument = pageDocuments[pageDocuments.length - 1];

    return NextResponse.json({
      success: true,
      customers,
      nextCursor: hasMore && lastPageDocument ? encodeCursor(lastPageDocument.id) : null,
      searchStrategy: "firestore-query",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load customers.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
