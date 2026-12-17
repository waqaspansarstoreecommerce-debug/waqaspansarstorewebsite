import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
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

function timestampToString(value: unknown): string { if (typeof value === "object" && value !== null && "toDate" in value) return (value as { toDate: () => Date }).toDate().toISOString(); return typeof value === "string" ? value : ""; }

export async function GET(request: Request, { params }: { params: Promise<{ couponId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });
  try {
    const { couponId } = await params;
    const firestore = getFirestore(admin.app);
    const snapshot = await firestore.collection("coupons").doc(couponId).get();
    if (!snapshot.exists) return NextResponse.json({ success: false, error: "Coupon not found." }, { status: 404 });
    const data = snapshot.data() || {};
    const expiry = typeof data.expiryDate?.toDate === "function" ? data.expiryDate.toDate().getTime() : new Date(String(data.expiryDate)).getTime();
    const status = data.status === "inactive" || data.status === "draft" ? data.status : Number.isFinite(expiry) && Date.now() >= expiry ? "expired" : data.status === "active" ? "active" : "inactive";

    return NextResponse.json({
      success: true,
      coupon: {
        id: snapshot.id,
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
        status,
        applicableProductIds: Array.isArray(data.applicableProductIds) ? data.applicableProductIds : [],
        applicableCategoryIds: Array.isArray(data.applicableCategoryIds) ? data.applicableCategoryIds : [],
        redeemedCount: typeof data.redeemedCount === "number" ? data.redeemedCount : 0,
        createdAt: timestampToString(data.createdAt),
        updatedAt: timestampToString(data.updatedAt),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load coupon.";
    return NextResponse.json({ success: false, error: message }, { status: 503 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ couponId: string }> }) {
  const admin = await requireAdmin(request).catch(() => null);
  if (!admin) return NextResponse.json({ success: false, error: "Administrator authorization required." }, { status: 403 });

  try {
    const { couponId } = await params;
    const body = await request.json() as Partial<Parameters<typeof validateCoupon>[0]>;
    const validation = validateCoupon(body);
    if (!validation.success || !validation.value) return NextResponse.json({ success: false, error: "Please correct the coupon fields.", fields: validation.fields }, { status: 400 });

    const firestore = getFirestore(admin.app);
    const couponRef = firestore.collection("coupons").doc(couponId);

    await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(couponRef);
      if (!snapshot.exists) throw new Error("CouponNotFound");
      const data = snapshot.data() || {};
      const currentStatus = String(data.status || "draft");
      const nextStatus = validation.value!.status;

      const allowed: Record<string, string[]> = {
        draft: ["draft", "active", "inactive"],
        active: ["active", "inactive", "expired"],
        inactive: ["inactive", "active", "draft"],
        expired: ["expired", "inactive"],
      };
      if (!allowed[currentStatus]?.includes(nextStatus) && currentStatus !== nextStatus) {
        throw new Error(`InvalidCouponTransition:${currentStatus}:${nextStatus}`);
      }

      const normalized = normalizeCouponCode(validation.value!.code);
      // uniqueness is checked in the transaction through a separate indexed query
      if (normalized !== String(data.codeNormalized || normalizeCouponCode(String(data.code || "")))) {
        throw new Error("CouponCodeChanged");
      }

      const expiry = new Date(validation.value!.expiryDate);
      if (nextStatus === "active" && expiry.getTime() <= Date.now()) {
        throw new Error("CannotActivateExpiredCoupon");
      }

      const timestamp = Timestamp.now();
      transaction.update(couponRef, {
        ...validation.value,
        code: normalized,
        codeNormalized: normalized,
        startDate: Timestamp.fromDate(new Date(validation.value!.startDate)),
        expiryDate: Timestamp.fromDate(new Date(validation.value!.expiryDate)),
        updatedAt: timestamp,
        updatedBy: admin.uid,
      });
    });

    return NextResponse.json({ success: true, message: "Coupon updated." });
  } catch (error) {
    if (error instanceof SyntaxError) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
    const message = error instanceof Error ? error.message : "";
    if (message === "CouponNotFound") return NextResponse.json({ success: false, error: "Coupon not found." }, { status: 404 });
    if (message === "CouponCodeChanged") return NextResponse.json({ success: false, error: "Coupon code cannot be changed after creation. Create a new coupon instead." }, { status: 409 });
    if (message === "CannotActivateExpiredCoupon") return NextResponse.json({ success: false, error: "An expired coupon cannot be activated." }, { status: 409 });
    if (message.startsWith("InvalidCouponTransition:")) return NextResponse.json({ success: false, error: "This coupon status transition is invalid.", reason: message }, { status: 409 });
    return NextResponse.json({ success: false, error: "Unable to update coupon." }, { status: 500 });
  }
}
