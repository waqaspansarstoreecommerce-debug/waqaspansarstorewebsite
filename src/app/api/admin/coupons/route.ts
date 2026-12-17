import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getFirebaseAdminApp, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { normalizeCouponCode, validateCoupon } from "@/validations/coupon";

async function requireAdmin(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token || !isFirebaseAdminConfigured()) return null;
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded.admin === true ? { app, uid: decoded.uid } : null;
}

function encodeCursor(documentId: string) { return Buffer.from(documentId, "utf8").toString("base64url"); }
function decodeCursor(cursor: string): string | null { try { const id = Buffer.from(cursor, "base64url").toString("utf8"); return id.length > 0 ? id : null; } catch { return null; } }
function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

function effectiveStatus(data: FirebaseFirestore.DocumentData, now = Date.now()) {
  if (data.status === "inactive" || data.status === "draft") return data.status;
  const expiry = typeof data.expiryDate?.toDate === "function" ? data.expiryDate.toDate().getTime() : new Date(String(data.expiryDate)).getTime();
  return Number.isFinite(expiry) && now >= expiry ? "expired" : data.status === "active" ? "active" : "inactive";
}

function mapCoupon(document: QueryDocumentSnapshot) {
  const data = document.data();
  return {
    id: document.id,
    code: String(data.code || data.codeNormalized || ""),
    codeNormalized: String(data.codeNormalized || normalizeCouponCode(String(data.code || ""))),
    discountType: data.discountType === "fixed" ? "fixed" : "percentage",
    discountValue: typeof data.discountValue === "number" ? data.discountValue : 0,
    minimumOrderAmount: typeof data.minimumOrderAmount === "number" ? data.minimumOrderAmount : 0,
    maximumDiscountAmount: typeof data.maximumDiscountAmount === "number" ? data.maximumDiscountAmount : null,
    startDate: timestampToString(data.startDate),
    expiryDate: timestampToString(data.expiryDate),
    usageLimit: typeof data.usageLimit === "number" ? data.usageLimit : null,
    perCustomerUsageLimit: typeof data.perCustomerUsageLimit === "number" ? data.perCustomerUsageLimit : null,
    status: effectiveStatus(data),
    applicableProductIds: Array.isArray(data.applicableProductIds) ? data.applicableProductIds : [],
    applicableCategoryIds: Array.isArray(data.applicableCategoryIds) ? data.applicableCategoryIds : [],
    redeemedCount: typeof data.redeemedCount === "number" ? data.redeemedCount : 0,
    createdAt: timestampToString(data.createdAt),
    updatedAt: timestampToString(data.updatedAt),
  };
}

export async function GET(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { searchParams } = new URL(request.url);
    const search = normalizeCouponCode(searchParams.get("search") || "");
    const status = searchParams.get("status") || "all";
    const discountType = searchParams.get("discountType") || "all";
    if (!["all", "draft", "active", "inactive", "expired"].includes(status)) return NextResponse.json({ success: false, error: "Invalid coupon status filter." }, { status: 400 });
    if (!["all", "percentage", "fixed"].includes(discountType)) return NextResponse.json({ success: false, error: "Invalid discount type filter." }, { status: 400 });

    const requestedLimit = Number(searchParams.get("limit") || "25");
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) return NextResponse.json({ success: false, error: "Limit must be an integer between 1 and 100." }, { status: 400 });

    const cursor = searchParams.get("cursor") || "";
    const cursorId = cursor ? decodeCursor(cursor) : null;
    if (cursor && !cursorId) return NextResponse.json({ success: false, error: "Invalid pagination cursor." }, { status: 400 });

    const firestore = getFirestore(admin.app);
    if (status === "expired") {
      const matches: QueryDocumentSnapshot[] = [];
      let scanCursor: QueryDocumentSnapshot | null = null;
      if (cursorId) {
        const cursorSnapshot = await firestore.collection("coupons").doc(cursorId).get();
        if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
        scanCursor = cursorSnapshot as QueryDocumentSnapshot;
      }

      while (matches.length <= requestedLimit) {
        let scanQuery = firestore.collection("coupons").orderBy("createdAt", "desc");
        if (discountType !== "all") scanQuery = scanQuery.where("discountType", "==", discountType);
        if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);
        const scanSnapshot = await scanQuery.limit(100).get();
        if (scanSnapshot.empty) break;
        for (const document of scanSnapshot.docs) {
          if (effectiveStatus(document.data()) === "expired") {
            matches.push(document);
            if (matches.length > requestedLimit) break;
          }
        }
        if (matches.length > requestedLimit) break;
        if (scanSnapshot.docs.length < 100) break;
        scanCursor = scanSnapshot.docs[scanSnapshot.docs.length - 1];
      }

      const hasMore = matches.length > requestedLimit;
      const pageDocuments = matches.slice(0, requestedLimit);
      const lastMatch = pageDocuments[pageDocuments.length - 1];
      return NextResponse.json({ success: true, coupons: pageDocuments.map(mapCoupon), nextCursor: hasMore && lastMatch ? encodeCursor(lastMatch.id) : null });
    }

    let query = firestore.collection("coupons").orderBy("createdAt", "desc");
    if (status !== "all") {
      if (status === "expired") {
        query = firestore.collection("coupons").orderBy("createdAt", "desc");
      } else {
        query = query.where("status", "==", status);
      }
    }
    if (discountType !== "all") query = query.where("discountType", "==", discountType);

    if (cursorId) {
      const cursorSnapshot = await firestore.collection("coupons").doc(cursorId).get();
      if (!cursorSnapshot.exists) return NextResponse.json({ success: false, error: "Pagination cursor is no longer valid." }, { status: 400 });
      query = query.startAfter(cursorSnapshot);
    }

    const snapshot = await query.limit(requestedLimit + 1).get();
    let pageDocuments = snapshot.docs;

    if (search) {
      const matches: QueryDocumentSnapshot[] = [];
      let scanCursor: QueryDocumentSnapshot | null = cursorId ? await firestore.collection("coupons").doc(cursorId).get() as QueryDocumentSnapshot : null;
      while (matches.length <= requestedLimit) {
        let scanQuery = firestore.collection("coupons").orderBy("createdAt", "desc");
        if (discountType !== "all") scanQuery = scanQuery.where("discountType", "==", discountType);
        if (scanCursor) scanQuery = scanQuery.startAfter(scanCursor);
        const scanSnapshot = await scanQuery.limit(100).get();
        if (scanSnapshot.empty) break;
        for (const document of scanSnapshot.docs) {
          const data = document.data();
          const normalized = String(data.codeNormalized || normalizeCouponCode(String(data.code || "")));
          if (!normalized.includes(search)) continue;
          const effective = effectiveStatus(data);
          if (status !== "all" && effective !== status) continue;
          matches.push(document);
          if (matches.length > requestedLimit) break;
        }
        if (matches.length > requestedLimit) break;
        if (scanSnapshot.docs.length < 100) break;
        scanCursor = scanSnapshot.docs[scanSnapshot.docs.length - 1];
      }
      pageDocuments = matches.slice(0, requestedLimit) as QueryDocumentSnapshot[];
      const lastMatch = pageDocuments[pageDocuments.length - 1];
      return NextResponse.json({ success: true, coupons: pageDocuments.map(mapCoupon), nextCursor: matches.length > requestedLimit && lastMatch ? encodeCursor(lastMatch.id) : null });
    }

    const hasMore = pageDocuments.length > requestedLimit;
    if (status === "expired") {
      pageDocuments = pageDocuments.filter((document) => effectiveStatus(document.data()) === "expired");
      pageDocuments = pageDocuments.slice(0, requestedLimit);
    } else {
      pageDocuments = pageDocuments.slice(0, requestedLimit);
    }
    const lastPageDocument = pageDocuments[pageDocuments.length - 1];
    return NextResponse.json({ success: true, coupons: pageDocuments.map(mapCoupon), nextCursor: hasMore && lastPageDocument ? encodeCursor(lastPageDocument.id) : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load coupons.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const body = await request.json() as Partial<Parameters<typeof validateCoupon>[0]>;
    const validation = validateCoupon(body);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct the coupon fields.", fields: validation.fields }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const normalized = normalizeCouponCode(validation.value.code);
    const timestamp = Timestamp.now();
    const couponRef = firestore.collection("coupons").doc(normalized);
    const codeRef = firestore.collection("couponCodes").doc(normalized);

    const couponValue = validation.value;
    await firestore.runTransaction(async (transaction) => {
      const [couponSnapshot, codeSnapshot] = await Promise.all([
        transaction.get(couponRef),
        transaction.get(codeRef),
      ]);
      if (couponSnapshot.exists || codeSnapshot.exists) throw new Error("DuplicateCouponCode");

      transaction.set(codeRef, { couponId: normalized, createdAt: timestamp, createdBy: admin.uid });
      transaction.set(couponRef, {
        ...couponValue,
        code: normalized,
        codeNormalized: normalized,
        redeemedCount: 0,
        createdAt: timestamp,
        updatedAt: timestamp,
        createdBy: admin.uid,
        updatedBy: admin.uid,
        startDate: Timestamp.fromDate(new Date(couponValue.startDate)),
        expiryDate: Timestamp.fromDate(new Date(couponValue.expiryDate)),
      });
      transaction.set(firestore.collection("couponUsageCounters").doc(normalized), { globalCount: 0, customerCounts: {}, updatedAt: timestamp });
    });
    return NextResponse.json({ success: true, couponId: normalized, message: "Coupon created." }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    if (error instanceof Error && error.message === "DuplicateCouponCode") return NextResponse.json({ success: false, error: "A coupon with this code already exists." }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to create coupon." }, { status: 500 });
  }
}
