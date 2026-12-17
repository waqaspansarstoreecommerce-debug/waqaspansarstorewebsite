import type { CouponDiscountType } from "@/types/coupon";

export function calculateCouponDiscount(
  coupon: { discountType: CouponDiscountType; discountValue: number; maximumDiscountAmount: number | null },
  eligibleSubtotal: number,
): number {
  if (!Number.isFinite(eligibleSubtotal) || eligibleSubtotal <= 0) return 0;
  if (!Number.isFinite(coupon.discountValue) || coupon.discountValue <= 0) return 0;

  const rawDiscount = coupon.discountType === "percentage"
    ? eligibleSubtotal * (coupon.discountValue / 100)
    : coupon.discountValue;
  const maximumDiscount = coupon.discountType === "percentage" &&
    typeof coupon.maximumDiscountAmount === "number" &&
    Number.isFinite(coupon.maximumDiscountAmount)
    ? Math.max(0, coupon.maximumDiscountAmount)
    : eligibleSubtotal;

  return Math.min(rawDiscount, maximumDiscount, eligibleSubtotal);
}
