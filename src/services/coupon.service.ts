import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdminApp } from "@/lib/firebase/admin";
import { getStoreSettings } from "@/services/store-settings.service";
import { calculateDeliveryCharge, calculatePayableTotal } from "@/validations/checkout-pricing";
import { calculateCouponDiscount } from "@/validations/coupon-pricing";
import { normalizeCouponCode } from "@/validations/coupon";

export class CouponError extends Error {
  constructor(public codeName: string, message: string, public status = 400) {
    super(message);
  }
}

interface EligibleLine {
  productId: string;
  categoryId: string;
  quantity: number;
  unitPrice: number;
}

export const couponService = Object.freeze({
  preview: async (code: string, lines: EligibleLine[], customerId?: string) => {
    const normalized = normalizeCouponCode(code);
    if (!normalized) throw new CouponError("invalid-code", "Enter a coupon code.");

    const firestore = getFirestore(getFirebaseAdminApp());
    const snapshot = await firestore.collection("coupons").where("codeNormalized", "==", normalized).limit(1).get();
    if (snapshot.empty) throw new CouponError("coupon-not-found", "Coupon code is not valid.", 404);

    const document = snapshot.docs[0];
    const coupon = document.data();
    const now = Date.now();
    const start = typeof coupon.startDate?.toDate === "function" ? coupon.startDate.toDate().getTime() : new Date(String(coupon.startDate)).getTime();
    const expiry = typeof coupon.expiryDate?.toDate === "function" ? coupon.expiryDate.toDate().getTime() : new Date(String(coupon.expiryDate)).getTime();

    if (typeof coupon.usageLimit === "number") {
      const counterSnapshot = await firestore.collection("couponUsageCounters").doc(document.id).get();
      const counter = counterSnapshot.exists ? counterSnapshot.data() || {} : {};
      const globalCount = typeof counter.globalCount === "number" ? counter.globalCount : typeof coupon.redeemedCount === "number" ? coupon.redeemedCount : 0;
      if (globalCount >= coupon.usageLimit) throw new CouponError("usage-limit", "This coupon has reached its usage limit.", 409);

      if (customerId && typeof coupon.perCustomerUsageLimit === "number") {
        const customerCounts = counter.customerCounts && typeof counter.customerCounts === "object"
          ? counter.customerCounts as Record<string, number>
          : {};
        if (Number(customerCounts[customerId] || 0) >= coupon.perCustomerUsageLimit) {
          throw new CouponError("customer-usage-limit", "You have reached this coupon's usage limit.", 409);
        }
      }
    } else if (customerId && typeof coupon.perCustomerUsageLimit === "number") {
      const counterSnapshot = await firestore.collection("couponUsageCounters").doc(document.id).get();
      const counter = counterSnapshot.exists ? counterSnapshot.data() || {} : {};
      const customerCounts = counter.customerCounts && typeof counter.customerCounts === "object"
        ? counter.customerCounts as Record<string, number>
        : {};
      if (Number(customerCounts[customerId] || 0) >= coupon.perCustomerUsageLimit) {
        throw new CouponError("customer-usage-limit", "You have reached this coupon's usage limit.", 409);
      }
    }

    if (coupon.status !== "active") throw new CouponError("coupon-inactive", "This coupon is not active.", 409);
    if (Number.isFinite(start) && now < start) throw new CouponError("coupon-not-started", "This coupon is not active yet.", 409);
    if (Number.isFinite(expiry) && now >= expiry) throw new CouponError("coupon-expired", "This coupon has expired.", 409);

    const productIds = Array.isArray(coupon.applicableProductIds) ? coupon.applicableProductIds as string[] : [];
    const categoryIds = Array.isArray(coupon.applicableCategoryIds) ? coupon.applicableCategoryIds as string[] : [];
    const hasEligibility = productIds.length > 0 || categoryIds.length > 0;

    const eligibleLines = lines.filter((line) => {
      if (!hasEligibility) return true;
      return productIds.includes(line.productId) || categoryIds.includes(line.categoryId);
    });

    const lineSubtotal = (line: EligibleLine) => Math.round(line.unitPrice * line.quantity * 100) / 100;
    const subtotal = Math.round(lines.reduce((sum, line) => sum + lineSubtotal(line), 0) * 100) / 100;
    const eligibleSubtotal = Math.round(eligibleLines.reduce((sum, line) => sum + lineSubtotal(line), 0) * 100) / 100;
    const minimum = typeof coupon.minimumOrderAmount === "number" ? coupon.minimumOrderAmount : 0;

    if (eligibleSubtotal < minimum) {
      throw new CouponError("minimum-not-met", `Minimum eligible order amount is PKR ${minimum.toLocaleString("en-PK")}.`, 409);
    }

    const discountAmount = Math.round(calculateCouponDiscount({
      discountType: coupon.discountType === "fixed" ? "fixed" : "percentage",
      discountValue: typeof coupon.discountValue === "number" ? coupon.discountValue : 0,
      maximumDiscountAmount: typeof coupon.maximumDiscountAmount === "number" ? coupon.maximumDiscountAmount : null,
    }, eligibleSubtotal) * 100) / 100;

    if (discountAmount <= 0) throw new CouponError("no-eligible-discount", "This coupon has no eligible items.", 409);

    const settings = await getStoreSettings();
    const deliveryCharge = calculateDeliveryCharge(
      subtotal - discountAmount,
      settings.preferences.deliveryCharge,
      settings.preferences.freeShippingMinimum,
    );

    return {
      couponId: document.id,
      code: normalized,
      discountType: coupon.discountType === "fixed" ? "fixed" as const : "percentage" as const,
      discountAmount,
      eligibleSubtotal,
      subtotal,
      deliveryCharge,
      payableAmount: calculatePayableTotal(subtotal, discountAmount, deliveryCharge),
    };
  },

  redeem: async (couponId: string, customerId: string, orderId: string, discountAmount: number) => {
    const firestore = getFirestore(getFirebaseAdminApp());
    const couponRef = firestore.collection("coupons").doc(couponId);
    const counterRef = firestore.collection("couponUsageCounters").doc(couponId);

    await firestore.runTransaction(async (transaction) => {
      const [couponSnapshot, counterSnapshot, redemptionSnapshot] = await Promise.all([
        transaction.get(couponRef),
        transaction.get(counterRef),
        transaction.get(firestore.collection("couponRedemptions").doc(orderId)),
      ]);

      if (!couponSnapshot.exists) throw new CouponError("coupon-not-found", "Coupon not found.", 404);
      if (redemptionSnapshot.exists) throw new CouponError("already-redeemed", "This order already has a coupon redemption.", 409);

      const coupon = couponSnapshot.data() || {};
      const counter = counterSnapshot.data() || {};
      const globalCount = typeof counter.globalCount === "number" ? counter.globalCount : typeof coupon.redeemedCount === "number" ? coupon.redeemedCount : 0;
      const customerCount = typeof counter.customerCounts === "object" && counter.customerCounts
        ? Number((counter.customerCounts as Record<string, number>)[customerId] || 0)
        : 0;

      if (typeof coupon.usageLimit === "number" && globalCount >= coupon.usageLimit) {
        throw new CouponError("usage-limit", "This coupon has reached its usage limit.", 409);
      }
      if (typeof coupon.perCustomerUsageLimit === "number" && customerCount >= coupon.perCustomerUsageLimit) {
        throw new CouponError("customer-usage-limit", "You have reached this coupon's usage limit.", 409);
      }

      const timestamp = Timestamp.now();
      transaction.set(firestore.collection("couponRedemptions").doc(orderId), {
        couponId,
        code: String(coupon.codeNormalized || coupon.code || ""),
        customerId,
        orderId,
        discountAmount,
        timestamp,
      });

      const existingCustomerCounts = counter.customerCounts && typeof counter.customerCounts === "object"
        ? { ...(counter.customerCounts as Record<string, number>) }
        : {};
      existingCustomerCounts[customerId] = customerCount + 1;

      transaction.set(counterRef, {
        globalCount: globalCount + 1,
        customerCounts: existingCustomerCounts,
        updatedAt: timestamp,
      }, { merge: true });

      transaction.update(couponRef, {
        redeemedCount: globalCount + 1,
        updatedAt: timestamp,
      });
    });
  },
});
