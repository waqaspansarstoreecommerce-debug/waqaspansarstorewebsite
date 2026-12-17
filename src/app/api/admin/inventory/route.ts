import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Query, type DocumentData, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

function encodeCursor(id: string) { return Buffer.from(id, "utf8").toString("base64url"); }
function decodeCursor(cursor: string): string | null { try { const id = Buffer.from(cursor, "base64url").toString("utf8"); return id.length > 0 ? id : null; } catch { return null; } }
function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

function getStockStatus(data: FirebaseFirestore.DocumentData) {
  if (data.inventoryTracked !== true) return "not-tracked";
  if (typeof data.stockQuantity !== "number" || !Number.isFinite(data.stockQuantity)) return "not-tracked";
  if (data.stockQuantity <= 0) return "out-of-stock";
  if (typeof data.lowStockThreshold === "number" && data.stockQuantity <= data.lowStockThreshold) return "low-stock";
  return "in-stock";
}

function mapInventory(document: QueryDocumentSnapshot) {
  const data = document.data();
  return {
    id: document.id,
    name: typeof data.name === "string" ? data.name : "",
    sku: typeof data.sku === "string" ? data.sku : null,
    categoryId: typeof data.categoryId === "string" ? data.categoryId : null,
    stockQuantity: typeof data.stockQuantity === "number" ? data.stockQuantity : null,
    inventoryTracked: data.inventoryTracked === true,
    lowStockThreshold: typeof data.lowStockThreshold === "number" ? data.lowStockThreshold : null,
    allowBackorders: data.allowBackorders === true,
    stockStatus: getStockStatus(data),
    inventoryLastUpdatedAt: timestampToString(data.inventoryLastUpdatedAt),
  };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const categoryId = searchParams.get("category") || "all";
    const stockStatus = searchParams.get("status") || "all";
    const sort = searchParams.get("sort") || "name";

    if (!["all", "in-stock", "low-stock", "out-of-stock", "not-tracked"].includes(stockStatus)) return NextResponse.json({ success: false, error: "Invalid stock status filter." }, { status: 400 });
    if (!["name", "quantity", "updated"].includes(sort)) return NextResponse.json({ success: false, error: "Invalid inventory sort." }, { status: 400 });

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const matches: QueryDocumentSnapshot[] = [];
    let scanCursor: QueryDocumentSnapshot | null = null;

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("products").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      scanCursor = cursorSnapshot as QueryDocumentSnapshot;
    }

    while (matches.length <= requestedLimit) {
      let query: Query<DocumentData, DocumentData> = firestore.collection("products");
      if (sort === "name") query = query.orderBy("name", "asc");
      if (sort === "quantity") query = query.orderBy("stockQuantity", "asc");
      if (sort === "updated") query = query.orderBy("inventoryLastUpdatedAt", "desc");
      if (categoryId !== "all") query = query.where("categoryId", "==", categoryId);
      if (scanCursor) query = query.startAfter(scanCursor);

      const snapshot = await query.limit(100).get();
      if (snapshot.empty) break;

      for (const document of snapshot.docs) {
        const data = document.data();
        const searchable = [typeof data.name === "string" ? data.name : "", typeof data.sku === "string" ? data.sku : "", document.id].some((value) => value.toLowerCase().includes(search));
        if (!searchable) continue;
        if (stockStatus !== "all" && getStockStatus(data) !== stockStatus) continue;
        matches.push(document);
        if (matches.length > requestedLimit) break;
      }

      if (matches.length > requestedLimit) break;
      if (snapshot.docs.length < 100) break;
      scanCursor = snapshot.docs[snapshot.docs.length - 1];
    }

    const hasMore = matches.length > requestedLimit;
    const page = matches.slice(0, requestedLimit);
    const last = page[page.length - 1];

    return NextResponse.json({ success: true, inventory: page.map(mapInventory), nextCursor: hasMore && last ? encodeCursor(last.id) : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load inventory.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}
